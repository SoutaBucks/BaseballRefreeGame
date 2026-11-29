import * as THREE from "three";
import { createSajikStadium } from "./stadium.js";

const MOUND_TO_PLATE_M = 18.44;
const UMPIRE_EYE_HEIGHT_M = 1.0;
// 포수 바로 뒤, 홈플레이트에서 살짝 떨어진 심판 위치(m)
const UMPIRE_DISTANCE_BEHIND_PLATE_M = 1.3;
const BATTER_BOX_OFFSET_M = 0.9;
const BATTER_Z_M = -0.3;
const X_AXIS = new THREE.Vector3(1, 0, 0);
const BAT_HEAD_AXIS = new THREE.Vector3(0, -1, 0); // 배트 원기둥의 굵은 쪽
const BASEPATH_M = 27.4; // 베이스 간 거리(90피트)
const BAT_LENGTH_M = 0.9;
// 손 위치(m, 타자 기준). 준비 자세는 뒤쪽 어깨 높이(카메라 쪽), 스윙하면 홈플레이트 앞면보다 앞(투수 쪽)으로 끌고 나온다.
// inset: 타자에서 홈플레이트 쪽으로 들어온 거리, back: +가 포수 쪽.
const HANDS_REST = { inset: 0.2, height: 1.3, back: 0.2 };
const HANDS_SWUNG = { inset: 0.5, height: 0.95, back: -0.35 };
// 체크스윙 판정: 배트 헤드가 홈플레이트 앞면과 평행한 기준선을 넘었는가.
// 이 진행도에서 배트가 기준선과 평행해지도록 맞춘다(백엔드 PitchSimulator.SWUNG_EXTENT_THRESHOLD와 같은 값).
const CHECK_SWING_LINE_PROGRESS = 0.5;
// 손이 먼저 나가고 배트 헤드는 뒤처진다 — 체크스윙에서 손은 이미 앞인데 헤드가 기준선 앞에서 멈춘 모습이 된다.
const HANDS_LEAD_AT_PROGRESS = CHECK_SWING_LINE_PROGRESS;
// 배트 헤드의 수평 방향: 0이면 포수 쪽으로 세운 준비 자세, π/2면 기준선과 평행(홈플레이트를 가로지름).
const BAT_SWING_SWEEP_RAD = (Math.PI / 2) / CHECK_SWING_LINE_PROGRESS;
const BAT_REST_ELEVATION_RAD = 1.0; // 준비 자세에서 배트를 세운 각도
const BAT_LEVEL_ELEVATION_RAD = 0.05; // 스윙하며 거의 수평으로 눕는다
const BAT_LEVELED_AT_PROGRESS = 0.3;
const BATTER_LEAN_RAD = 0.35; // 스윙하며 상체를 홈플레이트 쪽으로 숙인다
const BALL_VISIBLE_DISTANCE_M = 8;
const BAT_SWING_DURATION_MS = 300;
const BAT_FOLLOW_THROUGH_MS = 500;
// 체크스윙은 배트를 내밀었다가 멈추는 순간 바로 거둬들인다.
const CHECK_SWING_PEAK_MS = 150;
const CHECK_SWING_RETURN_MS = 300;
const FAR_BASE_SIZE_M = 1.0; // 멀리 있는 1~3루는 실제 크기(0.38m)면 점처럼 보여 키운다
const BASE_LINE_WIDTH_M = 0.25;
const FIELDER_RETURN_DELAY_MS = 1500;
// 타구 추적 시 중계 카메라: 백스톱 앞 높은 곳에서 공과 쫓아가는 야수를 한 화면에 담는다.
const FOLLOW_CAMERA_POSITION = new THREE.Vector3(0, 7, 3);
const FOLLOW_CAMERA_LERP = 0.05;
const FOLLOW_FOV_LERP = 0.1;
const MIN_FOLLOW_FOV_DEG = 28; // 낮은 타구는 살짝 확대
const MAX_FOLLOW_FOV_DEG = 85; // 높이 뜬 타구는 줌 아웃
const FOLLOW_FOV_MARGIN_DEG = 12;
const DEFAULT_FOV_DEG = 60;
const CAMERA_FAR_M = 600;

const DEFAULT_ZONE_LEFT_X_CM = -23.59;
const DEFAULT_ZONE_RIGHT_X_CM = 23.59;
const DEFAULT_ZONE_BOTTOM_Y_CM = 50;
const DEFAULT_ZONE_TOP_Y_CM = 100;

// 사람 모형 치수(배율 1 기준, m)
const FIGURE_BELT_Y_M = 0.85;
const FIGURE_SHOULDER_Y_M = 1.45;
const FIGURE_ZONE_TOP_Y_M = (FIGURE_SHOULDER_Y_M + FIGURE_BELT_Y_M) / 2;
const ARM_LENGTH_M = 0.6;
const ARM_SEGMENT_M = ARM_LENGTH_M / 2; // 위팔 = 아래팔
const ELBOW_POLE = new THREE.Vector3(0, -1, 0); // 팔을 굽힐 때 팔꿈치가 향하는 방향
const ARM_HANGING_DIRECTION = new THREE.Vector3(0, -1, 0);
const DEFAULT_FIGURE_SCALE = figureScaleForZoneTop(DEFAULT_ZONE_TOP_Y_CM);
const BATTER_TWIST_RAD = Math.PI / 3; // 풀스윙 때 상체가 투수 쪽으로 돌아가는 각도

// 1루/3루는 홈-마운드 축 기준 45도 지점, 2루는 그 축 위 2배 지점(간이 모델)
const FIRST_BASE = { x: BASEPATH_M * 0.7071, z: -BASEPATH_M * 0.7071 };
const THIRD_BASE = { x: -BASEPATH_M * 0.7071, z: -BASEPATH_M * 0.7071 };
const SECOND_BASE = { x: 0, z: -BASEPATH_M * 1.4142 };

const INFIELDERS = [
  // 포수는 심판(카메라) 바로 앞 0.6m 거리라서 화면을 가릴 정도로 거대하게 보여 제외했다.
  { color: 0xcccccc, x: FIRST_BASE.x - 2, z: FIRST_BASE.z + 2 }, // 1루수
  { color: 0xcccccc, x: (FIRST_BASE.x + SECOND_BASE.x) / 2, z: (FIRST_BASE.z + SECOND_BASE.z) / 2 - 2 }, // 2루수
  { color: 0xcccccc, x: (THIRD_BASE.x + SECOND_BASE.x) / 2, z: (THIRD_BASE.z + SECOND_BASE.z) / 2 - 2 }, // 유격수
  { color: 0xcccccc, x: THIRD_BASE.x + 2, z: THIRD_BASE.z + 2 }, // 3루수
];

const OUTFIELDERS = [
  { color: 0xbbbbbb, x: -22, z: -50 }, // 좌익수
  { color: 0xbbbbbb, x: 0, z: -60 }, // 중견수
  { color: 0xbbbbbb, x: 22, z: -50 }, // 우익수
];

export function createPitchScene(container, strikeZone) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  const camera = new THREE.PerspectiveCamera(DEFAULT_FOV_DEG, container.clientWidth / container.clientHeight, 0.1, CAMERA_FAR_M);
  camera.position.set(0, UMPIRE_EYE_HEIGHT_M, UMPIRE_DISTANCE_BEHIND_PLATE_M);
  camera.lookAt(0, UMPIRE_EYE_HEIGHT_M, -MOUND_TO_PLATE_M);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  scene.add(createSajikStadium());
  scene.add(createOutfieldGrass());
  scene.add(createInfieldDirt());
  scene.add(createFoulLine(FIRST_BASE.x, FIRST_BASE.z));
  scene.add(createFoulLine(THIRD_BASE.x, THIRD_BASE.z));
  scene.add(createBase(0, -0.1));
  scene.add(createBaseLine(FIRST_BASE, SECOND_BASE));
  scene.add(createBaseLine(SECOND_BASE, THIRD_BASE));
  scene.add(createBase(FIRST_BASE.x, FIRST_BASE.z, FAR_BASE_SIZE_M));
  scene.add(createBase(SECOND_BASE.x, SECOND_BASE.z, FAR_BASE_SIZE_M));
  scene.add(createBase(THIRD_BASE.x, THIRD_BASE.z, FAR_BASE_SIZE_M));
  scene.add(createBackstop());

  const pitcher = createFigure(0xffffff, 0, -MOUND_TO_PLATE_M);
  scene.add(pitcher);
  const batter = createFigure(0x1976d2, BATTER_BOX_OFFSET_M, BATTER_Z_M);
  fitBatterToZone(strikeZone);
  scene.add(batter);
  // 주자는 공격팀(타자와 같은 색)으로, 베이스 바로 옆에 세운다.
  const runners = [FIRST_BASE, SECOND_BASE, THIRD_BASE].map((base) => {
    const runner = createFigure(0x1976d2, base.x, base.z + 1);
    runner.visible = false;
    scene.add(runner);
    return runner;
  });
  const fielders = [...INFIELDERS, ...OUTFIELDERS].map((f) => {
    const mesh = createFigure(f.color, f.x, f.z);
    scene.add(mesh);
    return { mesh, homeX: f.x, homeZ: f.z };
  });

  const ballGeometry = new THREE.SphereGeometry(0.0365, 16, 16);
  const ballMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
  scene.add(ballMesh);

  let zoneHelper = createZoneHelper(strikeZone);
  scene.add(zoneHelper);

  let batterSideSign = 1;
  const batMesh = createBat();
  scene.add(batMesh);
  poseBatter(0);

  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(0, 10, 5);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffffff, 0.4));

  let followingBall = false;

  function setBallPositionCm(x, y, z) {
    ballMesh.position.set(x / 100, y / 100, -z / 100);
    if (followingBall) {
      updateFollowCamera();
      // 멀리 날아간 공은 실제 크기면 점처럼 사라지므로, 거리에 비례해 키워서 보이게 한다.
      const distanceM = camera.position.distanceTo(ballMesh.position);
      const zoomRatio = camera.fov / DEFAULT_FOV_DEG;
      ballMesh.scale.setScalar(Math.max(1, (distanceM / BALL_VISIBLE_DISTANCE_M) * zoomRatio));
    }
  }

  // 공과 쫓아가는 야수 사이를 바라보고, 둘이 벌어진 각도만큼 화각을 넓힌다.
  // 공이 높이 뜨면 각도가 커져 줌 아웃, 땅볼/라이너처럼 야수 근처로 가면 확대된다.
  function updateFollowCamera() {
    camera.position.lerp(FOLLOW_CAMERA_POSITION, FOLLOW_CAMERA_LERP);
    const ballPosition = ballMesh.position;
    const fielderPosition = chaser ? chaser.fielder.mesh.position : ballPosition;
    const focus = ballPosition.clone().add(fielderPosition).multiplyScalar(0.5);
    camera.lookAt(focus);
    const toBall = ballPosition.clone().sub(camera.position);
    const toFielder = fielderPosition.clone().sub(camera.position);
    const spanDeg = THREE.MathUtils.radToDeg(toBall.angleTo(toFielder));
    const targetFov = THREE.MathUtils.clamp(spanDeg + FOLLOW_FOV_MARGIN_DEG, MIN_FOLLOW_FOV_DEG, MAX_FOLLOW_FOV_DEG);
    camera.fov += (targetFov - camera.fov) * FOLLOW_FOV_LERP;
    camera.updateProjectionMatrix();
  }

  function resetCamera() {
    camera.position.set(0, UMPIRE_EYE_HEIGHT_M, UMPIRE_DISTANCE_BEHIND_PLATE_M);
    camera.fov = DEFAULT_FOV_DEG;
    camera.updateProjectionMatrix();
    camera.lookAt(0, UMPIRE_EYE_HEIGHT_M, -MOUND_TO_PLATE_M);
  }

  // 타구 순간 주자/타자가 다음 베이스로 달린다. runs: [{ from, to }] (0=홈, 1~3루, 4=홈인)
  const BASE_PATH = [{ x: 0, z: 0 }, FIRST_BASE, SECOND_BASE, THIRD_BASE, { x: 0, z: 0 }];
  let baseRunners = [];
  let runnerOccupancy = [false, false, false];

  function startBaseRunning(runs, offenseColor) {
    stopBaseRunning();
    for (const run of runs) {
      if (run.from >= 1 && run.from <= 3) {
        runners[run.from - 1].visible = false;
      }
      const mesh = createFigure(offenseColor, 0, 0);
      // 타자는 스윙을 마친 뒤에 타석을 떠나 달리기 시작한다.
      mesh.visible = run.from !== 0;
      scene.add(mesh);
      baseRunners.push({ mesh, ...run });
    }
    const batterRun = baseRunners.find((runner) => runner.from === 0);
    if (batterRun) {
      setTimeout(() => {
        if (disposed || !baseRunners.includes(batterRun)) return;
        batterRun.mesh.visible = true;
        batter.visible = false;
        batMesh.visible = false;
      }, BAT_SWING_DURATION_MS + BAT_FOLLOW_THROUGH_MS);
    }
    setBaseRunningTime(0);
  }

  function basePathPosition(baseProgress) {
    const segment = Math.min(Math.floor(baseProgress), BASE_PATH.length - 2);
    const segmentFrac = baseProgress - segment;
    const a = BASE_PATH[segment];
    const b = BASE_PATH[segment + 1];
    return { x: a.x + (b.x - a.x) * segmentFrac, z: a.z + (b.z - a.z) * segmentFrac };
  }

  function setBaseRunningTime(elapsedSec) {
    for (const runner of baseRunners) {
      const basesCovered = Math.min(runner.to - runner.from, elapsedSec / runner.secondsPerBase);
      const baseProgress = runner.from + basesCovered;
      const position = basePathPosition(baseProgress);
      runner.mesh.position.x = position.x;
      runner.mesh.position.z = position.z;
    }
  }

  function stopBaseRunning() {
    for (const runner of baseRunners) {
      scene.remove(runner.mesh);
      disposeFigure(runner.mesh);
    }
    baseRunners = [];
    batter.visible = true;
    batMesh.visible = true;
    // 최종 주자 배치는 App이 내려주는 상태(setRunners)를 따른다.
    setRunners(...runnerOccupancy);
  }

  let chaser = null;
  let disposed = false;

  // play: hitPlay.js의 플레이. 공을 잡는 지점에서 가장 가까운 야수가 그곳으로 달려간다.
  function setFollowBall(enabled, play) {
    followingBall = enabled;
    if (enabled) {
      swingBat(1, BAT_FOLLOW_THROUGH_MS);
      if (play) {
        const target = { x: play.catchPoint.x / 100, z: -play.catchPoint.z / 100 };
        const nearest = fielders.reduce((best, f) => (distanceToTarget(f, target) < distanceToTarget(best, target) ? f : best));
        chaser = { fielder: nearest, target, catchSec: play.catchSec };
      }
    } else {
      resetCamera();
      ballMesh.scale.setScalar(1);
      stopBaseRunning();
      if (chaser) {
        // 결과를 잠깐 보여준 뒤 야수를 원위치로 돌려놓는다.
        const returning = chaser.fielder;
        chaser = null;
        setTimeout(() => {
          if (disposed) return;
          returning.mesh.position.x = returning.homeX;
          returning.mesh.position.z = returning.homeZ;
          render();
        }, FIELDER_RETURN_DELAY_MS);
      }
    }
  }

  function distanceToTarget(fielder, target) {
    return Math.hypot(fielder.homeX - target.x, fielder.homeZ - target.z);
  }

  // elapsedSec: 타구 후 경과 시간. 야수는 공을 잡는 시점에 맞춰 잡는 지점에 도착하고, 주자는 각자 주력대로 달린다.
  function setPlayTime(elapsedSec) {
    setBaseRunningTime(elapsedSec);
    if (!chaser) return;
    const { fielder, target, catchSec } = chaser;
    const progress = Math.min(elapsedSec / catchSec, 1);
    fielder.mesh.position.x = fielder.homeX + (target.x - fielder.homeX) * progress;
    fielder.mesh.position.z = fielder.homeZ + (target.z - fielder.homeZ) * progress;
  }

  // 배트를 휘두른다. 손이 홈플레이트 앞쪽으로 끌려 나오고, 세워져 있던 배트 헤드가 누우면서 포수 쪽에서 홈플레이트를 가로질러 돈다.
  // extent: 0~1, 1이 완전한 스윙(끝까지 돌린 뒤 holdMs 유지). 체크스윙(<1)은 extent까지 내밀었다가 곧바로 원위치로 거둬들인다.
  function swingBat(extent = 1, holdMs = BAT_FOLLOW_THROUGH_MS) {
    const startTime = performance.now();
    const isCheckSwing = extent < 1;
    const totalMs = isCheckSwing
      ? BAT_SWING_DURATION_MS + CHECK_SWING_PEAK_MS + CHECK_SWING_RETURN_MS
      : BAT_SWING_DURATION_MS + holdMs;
    function tick() {
      if (disposed) return;
      const elapsed = performance.now() - startTime;
      poseBatter(swingProgressAt(elapsed, extent, isCheckSwing));
      render();
      if (elapsed < totalMs) {
        requestAnimationFrame(tick);
      } else {
        poseBatter(0);
        render();
      }
    }
    requestAnimationFrame(tick);
  }

  function swingProgressAt(elapsedMs, extent, isCheckSwing) {
    const outFrac = Math.min(elapsedMs / BAT_SWING_DURATION_MS, 1);
    if (!isCheckSwing) return outFrac * extent;
    const returnStartMs = BAT_SWING_DURATION_MS + CHECK_SWING_PEAK_MS;
    const returnFrac = Math.min(Math.max((elapsedMs - returnStartMs) / CHECK_SWING_RETURN_MS, 0), 1);
    return outFrac * extent * (1 - returnFrac);
  }

  // swingProgress: 0(준비 자세)~1(풀스윙). 상체를 투수 쪽으로 비틀고, 두 팔(팔꿈치 포함)로 배트 손잡이를 잡는다.
  function poseBatter(swingProgress) {
    batter.userData.upperBody.rotation.set(batterLeanRad(swingProgress), batterTwistRad(swingProgress), 0, "YXZ");
    const hands = handsPosition(swingProgress);
    reachArmsTo(batter, hands);
    const batDirection = batDirectionAt(swingProgress);
    batMesh.position.copy(hands).addScaledVector(batDirection, BAT_LENGTH_M / 2);
    batMesh.quaternion.setFromUnitVectors(BAT_HEAD_AXIS, batDirection);
  }

  function batterTwistRad(swingProgress) {
    return -batterSideSign * swingProgress * BATTER_TWIST_RAD;
  }

  // 배트 손잡이를 쥔 손의 월드 위치: 준비 자세에서 스윙 자세로 직선 이동
  function handsPosition(swingProgress) {
    const restHands = handsWorldPosition(HANDS_REST);
    const handsFrac = Math.min(swingProgress / HANDS_LEAD_AT_PROGRESS, 1);
    return restHands.lerp(handsWorldPosition(HANDS_SWUNG), handsFrac);
  }

  // 모형의 앞(+z)이 홈플레이트를 향하므로 x축 회전이 앞으로 숙이는 동작이다.
  function batterLeanRad(swingProgress) {
    return Math.min(swingProgress / HANDS_LEAD_AT_PROGRESS, 1) * BATTER_LEAN_RAD;
  }

  function handsWorldPosition({ inset, height, back }) {
    return new THREE.Vector3(batter.position.x - batterSideSign * inset, height, BATTER_Z_M + back);
  }

  // 손에서 배트 헤드로 향하는 단위 벡터
  function batDirectionAt(swingProgress) {
    const sweepRad = swingProgress * BAT_SWING_SWEEP_RAD;
    const levelFrac = Math.min(swingProgress / BAT_LEVELED_AT_PROGRESS, 1);
    const elevationRad = THREE.MathUtils.lerp(BAT_REST_ELEVATION_RAD, BAT_LEVEL_ELEVATION_RAD, levelFrac);
    const horizontalLength = Math.cos(elevationRad);
    return new THREE.Vector3(
      -batterSideSign * Math.sin(sweepRad) * horizontalLength,
      Math.sin(elevationRad),
      Math.cos(sweepRad) * horizontalLength
    );
  }

  function fitBatterToZone(zone) {
    batter.scale.setScalar(figureScaleForZoneTop(zone?.topY ?? DEFAULT_ZONE_TOP_Y_CM));
  }

  function setBatterSide(side) {
    batterSideSign = side;
    batter.rotation.y = -side * (Math.PI / 2); // 홈플레이트 쪽을 바라보게
    batter.position.x = side * BATTER_BOX_OFFSET_M;
    poseBatter(0);
  }

  function setRunners(onFirst, onSecond, onThird) {
    runnerOccupancy = [onFirst, onSecond, onThird];
    if (baseRunners.length > 0) return; // 달리는 중에는 정지 주자를 다시 보이지 않게 둔다
    [onFirst, onSecond, onThird].forEach((occupied, i) => {
      runners[i].visible = occupied;
    });
  }

  function setZoneVisible(visible) {
    zoneHelper.visible = visible;
  }

  // 타자가 바뀌면 존 크기가 달라지므로, 장면 생성 때 만든 존을 새 값으로 다시 만든다.
  function setStrikeZone(zone) {
    const wasVisible = zoneHelper.visible;
    scene.remove(zoneHelper);
    zoneHelper.geometry.dispose();
    zoneHelper = createZoneHelper(zone);
    zoneHelper.visible = wasVisible;
    scene.add(zoneHelper);
    fitBatterToZone(zone);
    poseBatter(0);
  }

  // 공격팀 유니폼은 타자/주자, 수비팀 유니폼은 투수/야수에게 입힌다.
  function setTeamColors(offenseColor, defenseColor) {
    [batter, ...runners].forEach((figure) => figure.material.color.set(offenseColor));
    [pitcher, ...fielders.map((f) => f.mesh)].forEach((figure) => figure.material.color.set(defenseColor));
  }

  function render() {
    renderer.render(scene, camera);
  }

  function dispose() {
    disposed = true;
    renderer.dispose();
    container.removeChild(renderer.domElement);
  }

  // 오심 항의 리액션: 배트를 하늘로 던지고 회전시킨 뒤 원위치로 되돌린다.
  function throwBatUp() {
    const startTime = performance.now();
    const durationMs = 1200;
    const restY = batMesh.position.y;
    const restQuaternion = batMesh.quaternion.clone();
    const spin = new THREE.Quaternion();
    function tick() {
      const frac = Math.min((performance.now() - startTime) / durationMs, 1);
      batMesh.position.y = restY + Math.sin(frac * Math.PI) * 2.5;
      batMesh.quaternion.copy(restQuaternion).multiply(spin.setFromAxisAngle(X_AXIS, frac * Math.PI * 4));
      render();
      if (frac < 1) {
        requestAnimationFrame(tick);
      } else {
        poseBatter(0);
        render();
      }
    }
    requestAnimationFrame(tick);
  }

  return {
    scene,
    camera,
    renderer,
    ballMesh,
    setBallPositionCm,
    setZoneVisible,
    setFollowBall,
    setPlayTime,
    startBaseRunning,
    setStrikeZone,
    setTeamColors,
    swingBat,
    setBatterSide,
    setRunners,
    throwBatUp,
    render,
    dispose,
  };
}

function createOutfieldGrass() {
  const fieldGeometry = new THREE.PlaneGeometry(140, 140);
  const fieldMaterial = new THREE.MeshStandardMaterial({ color: 0x2e7d32 });
  const field = new THREE.Mesh(fieldGeometry, fieldMaterial);
  field.rotation.x = -Math.PI / 2;
  field.position.z = -50;
  return field;
}

function createInfieldDirt() {
  const dirtGeometry = new THREE.PlaneGeometry(BASEPATH_M * 1.6, BASEPATH_M * 1.6);
  const dirtMaterial = new THREE.MeshStandardMaterial({ color: 0xa1715a });
  const dirt = new THREE.Mesh(dirtGeometry, dirtMaterial);
  dirt.rotation.x = -Math.PI / 2;
  dirt.rotation.z = Math.PI / 4;
  dirt.position.set(0, 0.01, SECOND_BASE.z / 2);
  return dirt;
}

function createFoulLine(baseX, baseZ) {
  const length = Math.hypot(baseX, baseZ) * 2.2;
  const lineGeometry = new THREE.PlaneGeometry(0.1, length);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const line = new THREE.Mesh(lineGeometry, lineMaterial);
  line.rotation.x = -Math.PI / 2;
  const angle = Math.atan2(baseX, -baseZ);
  line.rotation.z = -angle;
  line.position.set((baseX / Math.hypot(baseX, baseZ)) * (length / 2), 0.02, (baseZ / Math.hypot(baseX, baseZ)) * (length / 2));
  return line;
}

// 베이스 사이를 잇는 흰 선(내야 다이아몬드의 변)
function createBaseLine(from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(BASE_LINE_WIDTH_M, Math.hypot(dx, dz)),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = -Math.atan2(dx, -dz);
  line.position.set((from.x + to.x) / 2, 0.02, (from.z + to.z) / 2);
  return line;
}

function createBase(x, z, sizeM = 0.4) {
  const geometry = new THREE.BoxGeometry(sizeM, 0.05, sizeM);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const base = new THREE.Mesh(geometry, material);
  base.position.set(x, 0.03, z);
  return base;
}

function createBackstop() {
  const geometry = new THREE.PlaneGeometry(14, 5);
  const material = new THREE.MeshStandardMaterial({ color: 0x424242, side: THREE.DoubleSide });
  const backstop = new THREE.Mesh(geometry, material);
  backstop.position.set(0, 2.5, 3.5);
  return backstop;
}

// 스트라이크 존 윗선(어깨와 벨트의 중간)이 모형의 같은 높이에 오도록 키를 맞추는 배율
function figureScaleForZoneTop(zoneTopCm) {
  const zoneTopM = zoneTopCm / 100;
  return zoneTopM / FIGURE_ZONE_TOP_Y_M;
}

// 머리·몸통·팔·다리로 된 간단한 사람 모형(배율 1 = 1.8m). 원점은 발바닥, 앞은 +z.
// 유니폼 색을 바꾸는 코드가 figure.material.color를 쓰므로 몸 전체가 공유하는 유니폼 재질을 그룹에 달아 둔다.
// userData.upperBody(허리 기준으로 비트는 상체)와 userData.arms(어깨 기준으로 회전하는 팔)는 타자 스윙 자세에 쓴다.
export function createFigure(color, x, z, heightScale = DEFAULT_FIGURE_SCALE) {
  const material = new THREE.MeshStandardMaterial({ color });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: 0xe0b48a });
  const figure = new THREE.Group();
  figure.material = material;

  const upperBody = new THREE.Group();
  upperBody.position.y = FIGURE_BELT_Y_M;
  figure.add(upperBody);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.35, 4, 8), material);
  torso.position.y = 0.33;
  torso.scale.z = 0.6; // 몸통은 앞뒤로 납작하게
  upperBody.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skinMaterial);
  head.position.y = 0.8;
  upperBody.add(head);

  const arms = [-1, 1].map((side) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, FIGURE_BELT_Y_M, 8), material);
    leg.position.set(side * 0.09, FIGURE_BELT_Y_M / 2, 0);
    figure.add(leg);

    // 팔은 어깨 피벗(위팔)과 그 아래 팔꿈치 피벗(아래팔+손)을 돌려서 움직인다 — 원기둥이 피벗 아래(-y)로 늘어져 있다.
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.2, FIGURE_SHOULDER_Y_M - FIGURE_BELT_Y_M, 0);
    shoulder.rotation.z = side * 0.12;
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, ARM_SEGMENT_M, 8), material);
    upperArm.position.y = -ARM_SEGMENT_M / 2;
    shoulder.add(upperArm);
    const elbow = new THREE.Group();
    elbow.position.y = -ARM_SEGMENT_M;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, ARM_SEGMENT_M, 8), material);
    forearm.position.y = -ARM_SEGMENT_M / 2;
    elbow.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), skinMaterial);
    hand.position.y = -ARM_SEGMENT_M;
    elbow.add(hand);
    shoulder.add(elbow);
    upperBody.add(shoulder);
    return { shoulder, elbow };
  });
  figure.userData = { upperBody, arms };

  figure.scale.setScalar(heightScale);
  figure.position.set(x, 0, z);
  return figure;
}

// 두 팔을 어깨에서 target(월드 좌표, 배트 손잡이)까지 뻗게 한다. 손이 가까우면 팔꿈치를 굽힌다(2관절 IK).
export function reachArmsTo(figure, target) {
  figure.updateMatrixWorld(true);
  const { upperBody, arms } = figure.userData;
  const localTarget = upperBody.worldToLocal(target.clone());
  for (const { shoulder, elbow } of arms) {
    const toTarget = localTarget.clone().sub(shoulder.position);
    const reachM = toTarget.length();
    const shoulderToHand = toTarget.clone().normalize();
    if (reachM >= ARM_LENGTH_M) {
      // 손이 팔 길이보다 멀면 곧게 펴고 늘린다.
      shoulder.scale.y = reachM / ARM_LENGTH_M;
      shoulder.quaternion.setFromUnitVectors(ARM_HANGING_DIRECTION, shoulderToHand);
      elbow.quaternion.identity();
      continue;
    }
    shoulder.scale.y = 1;
    const upperArmDirection = upperArmDirectionFor(shoulderToHand, reachM);
    shoulder.quaternion.setFromUnitVectors(ARM_HANGING_DIRECTION, upperArmDirection);
    const elbowPosition = upperArmDirection.clone().multiplyScalar(ARM_SEGMENT_M);
    const forearmDirection = toTarget.sub(elbowPosition).normalize();
    const forearmInShoulderSpace = forearmDirection.applyQuaternion(shoulder.quaternion.clone().invert());
    elbow.quaternion.setFromUnitVectors(ARM_HANGING_DIRECTION, forearmInShoulderSpace);
  }
}

// 위팔=아래팔인 이등변삼각형: 어깨→손 방향을 팔꿈치 쪽(ELBOW_POLE)으로 acos(거리/팔길이)만큼 돌린 방향
function upperArmDirectionFor(shoulderToHand, reachM) {
  const elbowAngleRad = Math.acos(reachM / ARM_LENGTH_M);
  const bendAxis = new THREE.Vector3().crossVectors(shoulderToHand, ELBOW_POLE);
  if (bendAxis.lengthSq() < 1e-6) bendAxis.set(1, 0, 0);
  return shoulderToHand.clone().applyAxisAngle(bendAxis.normalize(), elbowAngleRad);
}

function disposeFigure(figure) {
  figure.traverse((part) => {
    if (part.isMesh) {
      part.geometry.dispose();
      part.material.dispose();
    }
  });
}

function createBat() {
  // 갈색 흙 배경에 묻히지 않도록 밝은 원목색 + 약한 자체 발광, 실제보다 조금 굵게 그린다.
  const geometry = new THREE.CylinderGeometry(0.03, 0.05, BAT_LENGTH_M, 12);
  const material = new THREE.MeshStandardMaterial({ color: 0xf2c879, emissive: 0x4a3410 });
  return new THREE.Mesh(geometry, material);
}

function createZoneHelper(strikeZone) {
  const leftX = strikeZone?.leftX ?? DEFAULT_ZONE_LEFT_X_CM;
  const rightX = strikeZone?.rightX ?? DEFAULT_ZONE_RIGHT_X_CM;
  const bottomY = strikeZone?.bottomY ?? DEFAULT_ZONE_BOTTOM_Y_CM;
  const topY = strikeZone?.topY ?? DEFAULT_ZONE_TOP_Y_CM;

  const widthM = (rightX - leftX) / 100;
  const heightM = (topY - bottomY) / 100;
  const centerYM = (topY + bottomY) / 2 / 100;

  const zoneGeometry = new THREE.PlaneGeometry(widthM, heightM);
  // PlaneGeometry는 삼각형 2개로 이뤄져 wireframe:true를 쓰면 대각선("/")이 함께 그려진다.
  // EdgesGeometry는 평면상 공유 엣지(대각선)를 제외하고 테두리만 남긴다.
  const edges = new THREE.EdgesGeometry(zoneGeometry);
  const zoneMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
  const zoneHelper = new THREE.LineSegments(edges, zoneMaterial);
  // 스트라이크존은 홈플레이트(z=0) 위치에 그린다 — 공이 통과하는 지점과 일치해야 한다.
  zoneHelper.position.set(0, centerYM, 0);
  return zoneHelper;
}
