import * as THREE from "three";

// 사직야구장 규격(m): 좌우 펜스 95.8, 중앙 118, 외야 펜스 높이 6(일명 '사직 성담')
const FOUL_LINE_FENCE_M = 95.8;
const CENTER_FENCE_M = 118;
const FENCE_HEIGHT_M = 6;
const FENCE_SEGMENTS = 36;
const FOUL_LINE_ANGLE_RAD = Math.PI / 4;

const WALL_COLOR = 0x1b3a2a;
const WALL_PAD_TOP_COLOR = 0xffc107;
const SEAT_COLORS = [0x0d2c6b, 0x1a3f8f, 0xc62828]; // 롯데 자이언츠 네이비/블루/레드 좌석 띠
const CONCRETE_COLOR = 0x9e9e9e;
const ROOF_COLOR = 0xf5f5f5;

// angleRad: 홈플레이트 기준 방향(0=중견수, +는 1루 쪽). 파울라인에서 95.8m, 중앙에서 118m가 되도록 보간한다.
export function fenceDistanceM(angleRad) {
  const clampedAngle = Math.max(-FOUL_LINE_ANGLE_RAD, Math.min(FOUL_LINE_ANGLE_RAD, angleRad));
  return FOUL_LINE_FENCE_M + (CENTER_FENCE_M - FOUL_LINE_FENCE_M) * Math.cos(clampedAngle * 2);
}

function pointAt(angleRad, distanceM) {
  return { x: distanceM * Math.sin(angleRad), z: -distanceM * Math.cos(angleRad) };
}

function box(width, height, depth, color, x, y, z, rotationY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotationY;
  return mesh;
}

// 외야 펜스를 따라 짧은 상자를 이어 붙여 곡선 벽을 만든다. offsetM만큼 바깥, 높이/두께를 받아 관중석 단에도 재사용한다.
function addArcRing(group, { offsetM, height, depth, color, baseY = 0 }) {
  for (let i = 0; i < FENCE_SEGMENTS; i++) {
    const a0 = -FOUL_LINE_ANGLE_RAD + (2 * FOUL_LINE_ANGLE_RAD * i) / FENCE_SEGMENTS;
    const a1 = -FOUL_LINE_ANGLE_RAD + (2 * FOUL_LINE_ANGLE_RAD * (i + 1)) / FENCE_SEGMENTS;
    const p0 = pointAt(a0, fenceDistanceM(a0) + offsetM);
    const p1 = pointAt(a1, fenceDistanceM(a1) + offsetM);
    const length = Math.hypot(p1.x - p0.x, p1.z - p0.z) + 0.3;
    const rotationY = -Math.atan2(p1.z - p0.z, p1.x - p0.x);
    group.add(box(length, height, depth, color, (p0.x + p1.x) / 2, baseY + height / 2, (p0.z + p1.z) / 2, rotationY));
  }
}

// 파울라인 바깥쪽(내야 관중석)에 계단식 관중석을 세운다. side: 1=1루, -1=3루
function addInfieldStands(group, side) {
  const lineDir = { x: side * Math.sin(FOUL_LINE_ANGLE_RAD), z: -Math.cos(FOUL_LINE_ANGLE_RAD) };
  const outward = { x: side * Math.cos(FOUL_LINE_ANGLE_RAD), z: Math.sin(FOUL_LINE_ANGLE_RAD) };
  const rotationY = -side * FOUL_LINE_ANGLE_RAD;
  const standLengthM = 85;
  const alongM = 50;
  for (let tier = 0; tier < 4; tier++) {
    const offsetM = 22 + tier * 7;
    const height = 3 + tier * 5;
    const x = lineDir.x * alongM + outward.x * offsetM;
    const z = lineDir.z * alongM + outward.z * offsetM;
    group.add(box(7, height, standLengthM, SEAT_COLORS[tier % SEAT_COLORS.length], x, height / 2, z, rotationY));
  }
  // 사직 내야석 지붕(흰 차양)
  const roofOffsetM = 22 + 3 * 7;
  const roof = box(14, 0.4, standLengthM, ROOF_COLOR, lineDir.x * alongM + outward.x * roofOffsetM, 24, lineDir.z * alongM + outward.z * roofOffsetM, rotationY);
  roof.rotation.z = side * 0.15;
  group.add(roof);
}

function createScoreboard() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffd54f";
  ctx.font = "bold 72px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SAJIK", canvas.width / 2, 90);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px sans-serif";
  ctx.fillText("BUSAN BALLPARK", canvas.width / 2, 150);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 13.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) })
  );
  board.position.set(0, 26, -CENTER_FENCE_M - 30);
  return board;
}

function addLightTowers(group) {
  const towerAngles = [-0.95, -0.45, 0.45, 0.95];
  for (const angle of towerAngles) {
    const p = pointAt(angle, 135);
    group.add(box(1.2, 45, 1.2, CONCRETE_COLOR, p.x, 22.5, p.z));
    group.add(box(9, 4, 1, 0xfffde7, p.x, 46, p.z, -angle));
  }
}

export function createSajikStadium() {
  const group = new THREE.Group();

  // 관중석 아래와 경기장 밖 바닥 — 지평선이 보이지 않게 넓게 깐다.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: CONCRETE_COLOR }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  group.add(ground);

  addArcRing(group, { offsetM: 0, height: FENCE_HEIGHT_M, depth: 0.6, color: WALL_COLOR });
  addArcRing(group, { offsetM: 0, height: 0.3, depth: 0.7, color: WALL_PAD_TOP_COLOR, baseY: FENCE_HEIGHT_M });
  for (let tier = 0; tier < 4; tier++) {
    addArcRing(group, {
      offsetM: 4 + tier * 7,
      height: FENCE_HEIGHT_M + 2 + tier * 5,
      depth: 7,
      color: SEAT_COLORS[tier % SEAT_COLORS.length],
    });
  }

  for (const side of [-1, 1]) {
    const pole = pointAt(side * FOUL_LINE_ANGLE_RAD, FOUL_LINE_FENCE_M);
    group.add(box(0.5, 28, 0.5, 0xffeb3b, pole.x, 14, pole.z));
    addInfieldStands(group, side);
  }

  group.add(createScoreboard());
  addLightTowers(group);
  return group;
}
