import { buildHitTrajectory } from "./trajectory.js";

// 좌표는 타구 궤적과 같은 cm 단위(x: 좌우, z: 홈에서 앞쪽 거리). 0=홈, 1~3루, 4=홈(득점)
const BASEPATH_CM = 2740;
const DIAGONAL = Math.SQRT1_2;
const BASE_POSITIONS_CM = [
  { x: 0, z: 0 },
  { x: BASEPATH_CM * DIAGONAL, z: BASEPATH_CM * DIAGONAL },
  { x: 0, z: BASEPATH_CM * 2 * DIAGONAL },
  { x: -BASEPATH_CM * DIAGONAL, z: BASEPATH_CM * DIAGONAL },
  { x: 0, z: 0 },
];
const HOME_PLATE_BASE = 4;
const BASES_ADVANCED = { SINGLE: 1, DOUBLE: 2, TRIPLE: 3, HOMERUN: 4 };

const AVERAGE_HOME_TO_FIRST_SEC = 4.35; // 타자 외 주자들의 주력
const THROW_HEIGHT_CM = 180;
const THROW_ARC_CM = 150;
const THROW_SAMPLE_STEPS = 12;
const THROW_SPEED_KMH = 100; // 야수 송구는 투구(140km/h대)보다 한참 느리고 거리도 길어 평균 구속을 낮게 잡는다
const THROW_TRANSFER_SEC = 0.6; // 공을 잡고 글러브에서 빼 던지기까지 걸리는 시간
const FASTEST_SEC_PER_BASE = 3.8; // 세이프 연출 때 주자를 이보다 빠르게 달리게 하지는 않는다
const CM_PER_M = 100;
const SEC_PER_HOUR = 3600;
const M_PER_KM = 1000;
const BALL_BEATS_RUNNER_SEC = 0.3; // 아웃일 때 공이 주자보다 먼저 도착하는 여유
const RUNNER_BEATS_BALL_SEC = 0.4; // 세이프일 때 주자가 공보다 먼저 도착하는 여유
const CALL_HOLD_SEC = 0.8; // 판정 문구를 띄운 뒤 장면을 유지하는 시간

/**
 * 서버가 정한 타구 결과를 시간축이 있는 플레이로 만든다.
 * - points: 공 경로(타구 비행 + 송구), t는 초
 * - catchSec / catchPoint: 야수가 공을 잡는 시점과 위치
 * - runs: 달리는 주자들 [{ from, to, secondsPerBase }]
 * - call: 화면에 띄울 판정 문구 { text, atSec } (없으면 null)
 * - durationSec: 플레이 전체 길이
 */
export function buildHitPlay({ outcome, thrownOutAtBase = 0, forceOutBases = [], bases, batterHomeToFirstSec = AVERAGE_HOME_TO_FIRST_SEC }) {
  // 1루에서 잡히는 단타는 내야 땅볼로 보여준다.
  const trajectoryKind = thrownOutAtBase === 1 ? "GROUND_OUT" : outcome;
  const { points: hitPoints, caughtInAir } = buildHitTrajectory(trajectoryKind);
  const catchPoint = hitPoints[hitPoints.length - 1];
  const catchSec = catchPoint.t;

  if (outcome === "FOUL") {
    return { points: hitPoints, catchSec, catchPoint, runs: [], call: null, durationSec: catchSec };
  }

  if (outcome === "HOMERUN") {
    // 홈런은 공이 관중석에 떨어질 때 타자가 홈을 밟도록 베이스를 돈다.
    const secondsPerBase = catchSec / HOME_PLATE_BASE;
    const runs = runnersAdvancing(bases, HOME_PLATE_BASE, secondsPerBase);
    runs.unshift({ from: 0, to: HOME_PLATE_BASE, secondsPerBase });
    const durationSec = catchSec + CALL_HOLD_SEC;
    return { points: withHold(hitPoints, durationSec), catchSec, catchPoint, runs, call: null, durationSec };
  }

  if (outcome === "OUT" && caughtInAir) {
    const runs = [{ from: 0, to: 1, secondsPerBase: batterHomeToFirstSec }];
    const durationSec = catchSec + CALL_HOLD_SEC;
    return { points: withHold(hitPoints, durationSec), catchSec, catchPoint, runs, call: { text: "FLY OUT", atSec: catchSec }, durationSec };
  }

  // throws: 야수의 송구 순서. 각 송구는 그 베이스로 달리는 주자(runnerFrom)와 경주한다.
  // 땅볼 아웃은 서버가 고른 베이스(forceOutBases) 순서로 던지고, 선행 주자만 잡았으면 1루 송구는 늦어 세이프(병살 실패)다.
  // 안타는 목표 베이스로 송구(느린 타자는 서버 판정대로 잡힌다).
  let throws;
  let freeRuns;
  if (outcome === "GROUND_OUT") {
    const throwBases = forceOutBases.includes(1) ? forceOutBases : [...forceOutBases, 1];
    throws = throwBases.map((base) => ({ base, runnerFrom: base - 1, out: forceOutBases.includes(base) }));
    const forcedRunnerBases = forcedRunnersOf(bases).filter((base) => !throwBases.includes(base + 1));
    freeRuns = forcedRunnerBases.map((base) => ({ from: base, to: base + 1, secondsPerBase: AVERAGE_HOME_TO_FIRST_SEC }));
  } else {
    throws = [{ base: BASES_ADVANCED[outcome], runnerFrom: 0, out: thrownOutAtBase > 0 }];
    freeRuns = runnersAdvancing(bases, BASES_ADVANCED[outcome], AVERAGE_HOME_TO_FIRST_SEC);
  }

  const points = [...hitPoints];
  const runs = [];
  let throwFrom = catchPoint;
  let ballInHandSec = catchSec;
  const playEnds = [];
  for (const { base, runnerFrom, out } of throws) {
    const targetBasePosition = BASE_POSITIONS_CM[base];
    const throwFlightSec = throwFlightSeconds(throwFrom, targetBasePosition);
    const immediateBallArrivalSec = ballInHandSec + THROW_TRANSFER_SEC + throwFlightSec;
    const basesToRun = base - runnerFrom;
    const runnerSecPerBase = runnerFrom === 0 ? batterHomeToFirstSec : AVERAGE_HOME_TO_FIRST_SEC;
    const { runnerArrivalSec, ballArrivalSec } = raceToBase({
      out,
      immediateBallArrivalSec,
      naturalRunnerArrivalSec: basesToRun * runnerSecPerBase,
      fastestRunnerArrivalSec: basesToRun * FASTEST_SEC_PER_BASE,
    });
    const throwStartSec = ballArrivalSec - throwFlightSec;
    if (throwStartSec > points.at(-1).t) {
      points.push({ ...throwFrom, t: throwStartSec });
    }
    points.push(...buildThrow(throwFrom, targetBasePosition, throwStartSec, ballArrivalSec));
    runs.push({ from: runnerFrom, to: base, secondsPerBase: runnerArrivalSec / basesToRun });
    playEnds.push({ out, atSec: Math.max(ballArrivalSec, runnerArrivalSec) });
    throwFrom = { ...targetBasePosition, y: THROW_HEIGHT_CM };
    ballInHandSec = ballArrivalSec;
  }
  runs.push(...freeRuns);

  const outsMade = playEnds.filter((end) => end.out);
  const callText = outsMade.length >= 2 ? "DOUBLE PLAY" : outsMade.length === 1 ? "OUT" : "SAFE";
  // 아웃이 있으면 마지막 아웃 순간, 없으면 마지막 세이프 순간에 판정을 띄운다.
  const callSec = (outsMade.length > 0 ? outsMade : playEnds).at(-1).atSec;
  const lastPlayEndSec = playEnds.at(-1).atSec;
  const runnersDoneSec = Math.max(...runs.map((run) => (run.to - run.from) * run.secondsPerBase));
  const durationSec = Math.max(lastPlayEndSec, runnersDoneSec) + CALL_HOLD_SEC;

  return {
    points: withHold(points, durationSec),
    catchSec,
    catchPoint,
    runs,
    call: { text: callText, atSec: callSec },
    durationSec,
  };
}

// 야수는 잡자마자 고정 구속으로 던지고, 주자 속도로 아웃(공이 먼저)/세이프(주자가 먼저)를 맞춘다.
// 세이프인데 가장 빠른 주자로도 공을 못 이기는 경우에만 야수가 공을 쥐고 있다가 던진다.
function raceToBase({ out, immediateBallArrivalSec, naturalRunnerArrivalSec, fastestRunnerArrivalSec }) {
  const runnerArrivalSec = out
    ? Math.max(naturalRunnerArrivalSec, immediateBallArrivalSec + BALL_BEATS_RUNNER_SEC)
    : Math.min(naturalRunnerArrivalSec, Math.max(fastestRunnerArrivalSec, immediateBallArrivalSec - RUNNER_BEATS_BALL_SEC));
  const ballArrivalSec = out
    ? immediateBallArrivalSec
    : Math.max(runnerArrivalSec + RUNNER_BEATS_BALL_SEC, immediateBallArrivalSec);
  return { runnerArrivalSec, ballArrivalSec };
}

// 1루부터 연속으로 찬 주자들: 타자가 1루로 뛰면 밀려서 반드시 다음 베이스로 가야 한다.
function forcedRunnersOf(bases) {
  const forced = [];
  for (const [i, occupied] of [bases.first, bases.second, bases.third].entries()) {
    if (!occupied) break;
    forced.push(i + 1);
  }
  return forced;
}

function runnersAdvancing(bases, advance, secondsPerBase) {
  const runs = [];
  [bases.first, bases.second, bases.third].forEach((occupied, i) => {
    const base = i + 1;
    if (occupied) runs.push({ from: base, to: Math.min(base + advance, HOME_PLATE_BASE), secondsPerBase });
  });
  return runs;
}

function kmhToCmPerSec(kmh) {
  return (kmh * M_PER_KM * CM_PER_M) / SEC_PER_HOUR;
}

function throwFlightSeconds(from, toBase) {
  const distanceCm = Math.hypot(toBase.x - from.x, toBase.z - from.z);
  return distanceCm / kmhToCmPerSec(THROW_SPEED_KMH);
}

// 야수 위치에서 베이스까지 살짝 포물선을 그리는 송구
function buildThrow(from, toBase, startSec, endSec) {
  const points = [];
  for (let i = 1; i <= THROW_SAMPLE_STEPS; i++) {
    const frac = i / THROW_SAMPLE_STEPS;
    const startHeightCm = Math.max(from.y, THROW_HEIGHT_CM);
    points.push({
      t: startSec + (endSec - startSec) * frac,
      x: from.x + (toBase.x - from.x) * frac,
      y: startHeightCm + (THROW_HEIGHT_CM - startHeightCm) * frac + THROW_ARC_CM * 4 * frac * (1 - frac),
      z: from.z + (toBase.z - from.z) * frac,
    });
  }
  return points;
}

// 공이 도착한 뒤에도 주자가 달리고 판정 문구가 보이도록 마지막 위치에서 durationSec까지 멈춰 둔다.
function withHold(points, durationSec) {
  const last = points[points.length - 1];
  if (last.t >= durationSec) return points;
  return [...points, { ...last, t: durationSec }];
}
