import { fenceDistanceM } from "./stadium.js";

const BALL_CENTER_ON_GROUND_CM = 3.65;
const CATCH_HEIGHT_CM = 150; // 뜬공을 잡는 글러브 높이
const WARNING_TRACK_CM = 400; // 펜스 앞 이 거리 안쪽에 떨어지게 한다
const HOMERUN_CLEARANCE_CM = [1500, 3000]; // 펜스 너머 관중석까지 날아가는 거리
const HIT_SAMPLE_STEPS = 48;

const range = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// 타구 종류별 비행 형태. launchY: 배트에서 떠나는 높이, peak: 포물선 최고점,
// landFrac: 첫 착지 시점(비행 진행률), bounceHeight/bounces: 착지 후 튀는 높이와 횟수.
const SHAPES = {
  grounder: () => ({ launchY: 40, peak: 0, landFrac: 0.08, bounceHeight: range(50, 100), bounces: pick([3, 4, 5]), durationSec: range(1.8, 2.6) }),
  lineDrive: () => ({ launchY: 90, peak: range(150, 350), landFrac: 1, bounceHeight: 0, bounces: 1, durationSec: range(1.2, 1.8) }),
  oneBounce: () => ({ launchY: 90, peak: range(150, 300), landFrac: 0.5, bounceHeight: range(100, 200), bounces: pick([1, 2]), durationSec: range(1.8, 2.6) }),
  bloop: () => ({ launchY: 100, peak: range(900, 1300), landFrac: 1, bounceHeight: 0, bounces: 1, durationSec: range(2.2, 2.8) }),
  flyBall: () => ({ launchY: 100, peak: range(1500, 2800), landFrac: 1, bounceHeight: 0, bounces: 1, durationSec: range(3.2, 4.5) }),
  homerunFly: () => ({ launchY: 100, peak: range(2800, 3800), landFrac: 1, bounceHeight: 0, bounces: 1, durationSec: range(4, 5) }),
  popUp: () => ({ launchY: 100, peak: range(2500, 3500), landFrac: 1, bounceHeight: 0, bounces: 1, durationSec: range(3, 4) }),
};

// [타구 형태, 최소 거리(cm), 최대 거리(cm)] — 결과(outcome)에 어울리는 타구만 고른다.
const OUTCOME_HITS = {
  SINGLE: [["grounder", 2800, 4500], ["lineDrive", 4500, 6500], ["oneBounce", 4000, 6000], ["bloop", 3500, 4500]],
  DOUBLE: [["lineDrive", 7000, 9500], ["oneBounce", 8000, 10000], ["flyBall", 8500, 10000]],
  TRIPLE: [["lineDrive", 9500, 11000], ["flyBall", 10000, 11500]],
  HOMERUN: [["homerunFly", 11500, 14000]],
  // 땅볼 아웃은 서버가 GROUND_OUT으로 따로 정하므로 OUT은 공중에서 잡히는 타구만 쓴다.
  OUT: [["flyBall", 6000, 9000], ["popUp", 1200, 2500], ["lineDrive", 4500, 6000]],
  GROUND_OUT: [["grounder", 1500, 3000]],
  FOUL: [["grounder", 1500, 3000], ["flyBall", 3000, 5000], ["popUp", 1000, 2500], ["lineDrive", 2500, 4000]],
};

// 페어 타구는 1·3루 선(45도) 안쪽, 파울은 선 바깥쪽으로 가도록 좌우 편차 비율을 정한다.
const FAIR_LATERAL_RATIO = [0.05, 0.55];
const FOUL_LATERAL_RATIO = [1.3, 2.5];

// 홈런은 펜스를 넘어 관중석까지, 그 외 페어 타구는 펜스 앞에 떨어지도록 착지 거리 배율을 구한다.
function fenceAdjustedScale(outcome, lateralCm, distanceCm) {
  const radialCm = Math.hypot(lateralCm, distanceCm);
  const fenceCm = fenceDistanceM(Math.atan2(lateralCm, distanceCm)) * 100;
  const targetRadialCm =
    outcome === "HOMERUN"
      ? Math.max(radialCm, fenceCm + range(...HOMERUN_CLEARANCE_CM))
      : Math.min(radialCm, fenceCm - WARNING_TRACK_CM);
  return targetRadialCm / radialCm;
}

function heightAt(frac, shape) {
  if (shape.landFrac >= 1 || frac < shape.landFrac) {
    const flightFrac = frac / shape.landFrac;
    return shape.launchY * (1 - flightFrac) + shape.peak * 4 * flightFrac * (1 - flightFrac);
  }
  const bounceFrac = (frac - shape.landFrac) / (1 - shape.landFrac);
  return shape.bounceHeight * (1 - bounceFrac) * Math.abs(Math.sin(Math.PI * shape.bounces * bounceFrac));
}

// 타구 궤적 데이터가 서버에 없으므로, 결과(outcome)에 맞는 타구를 클라이언트에서 만들어 보여준다.
// caughtInAir: 아웃 중 땅볼이 아닌 타구(뜬공/라이너) — 야수가 공중에서 잡으므로 글러브 높이에서 끝난다.
export function buildHitTrajectory(outcome) {
  const [shapeName, minDistanceCm, maxDistanceCm] = pick(OUTCOME_HITS[outcome] ?? OUTCOME_HITS.OUT);
  const shape = SHAPES[shapeName]();
  const rawDistanceCm = range(minDistanceCm, maxDistanceCm);
  const lateralRatio = outcome === "FOUL" ? range(...FOUL_LATERAL_RATIO) : range(...FAIR_LATERAL_RATIO);
  const rawLateralCm = (Math.random() < 0.5 ? -1 : 1) * lateralRatio * rawDistanceCm;
  const fenceScale = outcome === "FOUL" ? 1 : fenceAdjustedScale(outcome, rawLateralCm, rawDistanceCm);
  const distanceCm = rawDistanceCm * fenceScale;
  const lateralCm = rawLateralCm * fenceScale;
  const rolls = shape.landFrac < 0.2;
  const caughtInAir = outcome === "OUT";

  const points = [];
  for (let i = 0; i <= HIT_SAMPLE_STEPS; i++) {
    const frac = i / HIT_SAMPLE_STEPS;
    // 굴러가는 공은 점점 느려진다.
    const travelFrac = rolls ? 1 - (1 - frac) ** 1.4 : frac;
    points.push({
      t: frac * shape.durationSec,
      x: travelFrac * lateralCm,
      y: Math.max(heightAt(frac, shape), caughtInAir ? CATCH_HEIGHT_CM * frac : BALL_CENTER_ON_GROUND_CM),
      z: travelFrac * distanceCm,
    });
  }
  return { points, caughtInAir };
}

export function interpolatePosition(trajectory, elapsedSec) {
  if (elapsedSec <= trajectory[0].t) {
    return { x: trajectory[0].x, y: trajectory[0].y, z: trajectory[0].z };
  }
  const last = trajectory[trajectory.length - 1];
  if (elapsedSec >= last.t) {
    return { x: last.x, y: last.y, z: last.z };
  }
  for (let i = 0; i < trajectory.length - 1; i++) {
    const a = trajectory[i];
    const b = trajectory[i + 1];
    if (elapsedSec >= a.t && elapsedSec <= b.t) {
      const ratio = (elapsedSec - a.t) / (b.t - a.t);
      return {
        x: a.x + (b.x - a.x) * ratio,
        y: a.y + (b.y - a.y) * ratio,
        z: a.z + (b.z - a.z) * ratio,
      };
    }
  }
  return { x: last.x, y: last.y, z: last.z };
}
