import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { createFigure, reachArmsTo } from "./scene.js";

function handWorldPosition(elbow) {
  elbow.updateWorldMatrix(true, false);
  return new THREE.Vector3(0, -0.3, 0).applyMatrix4(elbow.matrixWorld);
}

describe("reachArmsTo", () => {
  it.each([
    ["가까운 손(팔꿈치 굽힘)", new THREE.Vector3(0.6, 1.3, -0.1)],
    ["먼 손(팔을 펴고 늘림)", new THREE.Vector3(0.2, 1.0, -1.2)],
  ])("%s: 두 손이 목표 지점에 닿는다", (_, target) => {
    const figure = createFigure(0xffffff, 0.9, -0.3);
    figure.rotation.y = -Math.PI / 2;
    reachArmsTo(figure, target);
    for (const { elbow } of figure.userData.arms) {
      expect(handWorldPosition(elbow).distanceTo(target)).toBeLessThan(0.01);
    }
  });
});
