import { describe, it, expect } from "vitest";
import { interpolatePosition, buildHitTrajectory } from "./trajectory.js";
import { buildHitPlay } from "./hitPlay.js";
import { fenceDistanceM } from "./stadium.js";

describe("interpolatePosition", () => {
  const trajectory = [
    { t: 0, x: 0, y: 180, z: 1844 },
    { t: 0.2, x: 10, y: 140, z: 900 },
    { t: 0.4, x: 20, y: 90, z: 0 },
  ];

  it("returns exact point when elapsed matches a sample", () => {
    expect(interpolatePosition(trajectory, 0.2)).toEqual({ x: 10, y: 140, z: 900 });
  });

  it("linearly interpolates between two samples", () => {
    const result = interpolatePosition(trajectory, 0.1);
    expect(result.x).toBeCloseTo(5, 5);
    expect(result.y).toBeCloseTo(160, 5);
    expect(result.z).toBeCloseTo(1372, 5);
  });

  it("clamps to the last point when elapsed exceeds flight time", () => {
    expect(interpolatePosition(trajectory, 10)).toEqual({ x: 20, y: 90, z: 0 });
  });
});


describe("buildHitTrajectory", () => {
  const OUTCOMES = ["SINGLE", "DOUBLE", "TRIPLE", "HOMERUN", "OUT", "FOUL"];

  it("always produces finite points that never go below the ground and have increasing time", () => {
    for (const outcome of OUTCOMES) {
      for (let i = 0; i < 100; i++) {
        const points = buildHitTrajectory(outcome).points;
        points.forEach((p, idx) => {
          expect([p.t, p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
          expect(p.y).toBeGreaterThanOrEqual(3.65);
          if (idx > 0) expect(p.t).toBeGreaterThan(points[idx - 1].t);
        });
      }
    }
  });

  it("sends fouls outside the 45-degree foul lines and other hits inside them", () => {
    for (let i = 0; i < 100; i++) {
      const foul = buildHitTrajectory("FOUL").points.at(-1);
      expect(Math.abs(foul.x)).toBeGreaterThan(foul.z);
      const fair = buildHitTrajectory("SINGLE").points.at(-1);
      expect(Math.abs(fair.x)).toBeLessThan(fair.z);
    }
  });

  it("ground outs stay low while air outs vary up to high flies", () => {
    const peakOf = (outcome) => Math.max(...buildHitTrajectory(outcome).points.map((p) => p.y));
    const groundPeaks = Array.from({ length: 200 }, () => peakOf("GROUND_OUT"));
    const airPeaks = Array.from({ length: 200 }, () => peakOf("OUT"));
    expect(Math.max(...groundPeaks)).toBeLessThan(200);
    expect(Math.max(...airPeaks)).toBeGreaterThan(1500);
  });
});

describe("buildHitTrajectory vs Sajik fence", () => {
  const landingRadialM = (p) => Math.hypot(p.x, p.z) / 100;
  const fenceAtM = (p) => fenceDistanceM(Math.atan2(p.x, p.z));

  it("lands non-homerun fair hits in front of the fence and homeruns beyond it", () => {
    for (let i = 0; i < 200; i++) {
      for (const outcome of ["SINGLE", "DOUBLE", "TRIPLE", "OUT"]) {
        const landing = buildHitTrajectory(outcome).points.at(-1);
        expect(landingRadialM(landing)).toBeLessThan(fenceAtM(landing));
      }
      const homer = buildHitTrajectory("HOMERUN").points.at(-1);
      expect(landingRadialM(homer)).toBeGreaterThan(fenceAtM(homer));
    }
  });

  it("homeruns are higher than the 6m wall when they cross the fence", () => {
    for (let i = 0; i < 200; i++) {
      const points = buildHitTrajectory("HOMERUN").points;
      const crossing = points.find((p) => Math.hypot(p.x, p.z) / 100 >= fenceDistanceM(Math.atan2(p.x, p.z)));
      expect(crossing.y).toBeGreaterThan(600);
    }
  });
});

describe("buildHitPlay", () => {
  const EMPTY = { first: false, second: false, third: false };
  const at = (points, sec) => points.reduce((best, p) => (Math.abs(p.t - sec) < Math.abs(best.t - sec) ? p : best));

  it("calls FLY OUT at the moment a fly ball is caught at glove height", () => {
    for (let i = 0; i < 300; i++) {
      const play = buildHitPlay({ outcome: "OUT", bases: EMPTY, batterHomeToFirstSec: 4.3 });
      if (play.call.text !== "FLY OUT") continue;
      expect(play.call.atSec).toBeCloseTo(play.catchSec, 5);
      expect(play.catchPoint.y).toBeGreaterThan(100);
      return;
    }
    throw new Error("no fly out generated");
  });

  it("throws a ground-ball out to first and the ball beats the batter", () => {
    const play = buildHitPlay({ outcome: "GROUND_OUT", forceOutBases: [1], bases: EMPTY, batterHomeToFirstSec: 4.3 });
    expect(play.call.text).toBe("OUT");
    const batter = play.runs.find((r) => r.from === 0);
    const batterArrivalSec = batter.to * batter.secondsPerBase;
    const ballAtFirst = play.points.find((p) => Math.hypot(p.x - 1937, p.z - 1937) < 5 && p.t > play.catchSec);
    expect(ballAtFirst.t).toBeLessThan(batterArrivalSec);
  });

  it("a ground-ball double play: runner on first runs, ball goes to second then first and beats both", () => {
    const play = buildHitPlay({ outcome: "GROUND_OUT", forceOutBases: [2, 1], bases: { first: true, second: false, third: false }, batterHomeToFirstSec: 4.6 });
    expect(play.call.text).toBe("DOUBLE PLAY");
    const runner = play.runs.find((r) => r.from === 1);
    const batter = play.runs.find((r) => r.from === 0);
    expect(runner.to).toBe(2);
    const ballAtSecond = play.points.find((p) => Math.hypot(p.x, p.z - 3875) < 5 && p.t > play.catchSec);
    const ballAtFirst = play.points.find((p) => Math.hypot(p.x - 1937, p.z - 1937) < 5 && p.t > ballAtSecond.t);
    expect(ballAtSecond.t).toBeLessThan(runner.secondsPerBase);
    expect(ballAtFirst.t).toBeLessThan(batter.secondsPerBase);
  });

  it("a fielder's choice: lead runner out at second, relay to first is late", () => {
    const play = buildHitPlay({ outcome: "GROUND_OUT", forceOutBases: [2], bases: { first: true, second: false, third: true }, batterHomeToFirstSec: 4.0 });
    expect(play.call.text).toBe("OUT");
    const batter = play.runs.find((r) => r.from === 0);
    const ballAtFirst = play.points.find((p) => Math.hypot(p.x - 1937, p.z - 1937) < 5 && p.t > play.catchSec);
    expect(ballAtFirst.t).toBeGreaterThan(batter.secondsPerBase);
    // 3루 주자는 포스가 아니므로 뛰지 않는다.
    expect(play.runs.find((r) => r.from === 3)).toBeUndefined();
  });

  it("a safe single: fielder throws to first but the runner gets there first", () => {
    const play = buildHitPlay({ outcome: "SINGLE", thrownOutAtBase: 0, bases: EMPTY, batterHomeToFirstSec: 4.0 });
    expect(play.call.text).toBe("SAFE");
    const batterArrivalSec = play.runs[0].to * play.runs[0].secondsPerBase;
    const last = at(play.points, play.call.atSec);
    expect(Math.hypot(last.x - 1937, last.z - 1937)).toBeLessThan(5);
    expect(play.call.atSec).toBeGreaterThan(batterArrivalSec);
  });

  it("a slow batter thrown out at second on a double: ball beats him, other runners still advance", () => {
    const play = buildHitPlay({ outcome: "DOUBLE", thrownOutAtBase: 2, bases: { first: true, second: false, third: false }, batterHomeToFirstSec: 4.8 });
    expect(play.call.text).toBe("OUT");
    const batter = play.runs.find((r) => r.from === 0);
    expect(batter.to).toBe(2);
    expect(play.runs.find((r) => r.from === 1).to).toBe(3);
    const ballAtSecond = play.points.find((p) => Math.hypot(p.x, p.z - 3875) < 5 && p.t > play.catchSec);
    expect(ballAtSecond.t).toBeLessThan(batter.to * batter.secondsPerBase);
  });

  it("everything stays finite and time keeps increasing", () => {
    for (const outcome of ["SINGLE", "DOUBLE", "TRIPLE", "HOMERUN", "OUT", "GROUND_OUT", "FOUL"]) {
      for (let i = 0; i < 50; i++) {
        const play = buildHitPlay({ outcome, thrownOutAtBase: 0, forceOutBases: [4, 1], bases: { first: true, second: true, third: true }, batterHomeToFirstSec: 4.4 });
        play.points.forEach((p, idx) => {
          expect([p.t, p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
          if (idx > 0) expect(p.t).toBeGreaterThan(play.points[idx - 1].t);
        });
        expect(play.points.at(-1).t).toBeCloseTo(play.durationSec, 5);
      }
    }
  });
});
