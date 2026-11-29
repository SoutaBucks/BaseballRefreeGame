import { useEffect, useRef } from "react";
import { createPitchScene } from "../three/scene.js";
import { interpolatePosition } from "../three/trajectory.js";
import { TEAM_COLORS } from "../teamColors.js";

const CHECK_SWING_HOLD_MS = 1800;

export default function PitchView({
  trajectory,
  playing,
  speedMultiplier = 1,
  onFlightEnd,
  strikeZone,
  showZone = true,
  batThrowTrigger = 0,
  batterSide = 1,
  runnerOnFirst = false,
  runnerOnSecond = false,
  runnerOnThird = false,
  followBall = false,
  topOfInning = true,
  swingRequest = null,
  hitPlay = null,
  paused = false,
  onTick,
}) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  // onFlightEnd is typically a fresh closure every render; reading it via ref
  // keeps the flight effect below from re-running (and re-firing the callback)
  // on every unrelated App re-render.
  const onFlightEndRef = useRef(onFlightEnd);
  onFlightEndRef.current = onFlightEnd;
  const followBallRef = useRef(followBall);
  followBallRef.current = followBall;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  useEffect(() => {
    if (!containerRef.current) return;
    sceneRef.current = createPitchScene(containerRef.current, strikeZone);
    sceneRef.current.setZoneVisible(showZone);
    sceneRef.current.render();
    return () => sceneRef.current?.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setZoneVisible(showZone);
    if (!playing) {
      sceneRef.current.render();
    }
  }, [showZone, playing]);

  useEffect(() => {
    if (!playing || !trajectory || trajectory.length === 0 || !sceneRef.current) return;
    const scene = sceneRef.current;
    let elapsedMs = 0;
    let lastFrameMs = performance.now();
    const flightEndSec = trajectory[trajectory.length - 1].t;
    let frameId;

    function tick() {
      const nowMs = performance.now();
      if (!pausedRef.current) elapsedMs += nowMs - lastFrameMs;
      lastFrameMs = nowMs;
      const elapsedSec = (elapsedMs / 1000) * speedMultiplier;
      onTickRef.current?.(elapsedSec);
      const point = interpolatePosition(trajectory, elapsedSec);
      scene.setBallPositionCm(point.x, point.y, point.z);
      if (followBallRef.current) {
        scene.setPlayTime(elapsedSec);
      }
      scene.render();
      if (elapsedSec >= flightEndSec) {
        onFlightEndRef.current?.();
        return;
      }
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [playing, trajectory, speedMultiplier]);

  const zoneLeftX = strikeZone?.leftX;
  const zoneRightX = strikeZone?.rightX;
  const zoneBottomY = strikeZone?.bottomY;
  const zoneTopY = strikeZone?.topY;
  useEffect(() => {
    if (!sceneRef.current || !strikeZone) return;
    sceneRef.current.setStrikeZone(strikeZone);
    sceneRef.current.render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneLeftX, zoneRightX, zoneBottomY, zoneTopY]);

  useEffect(() => {
    if (!sceneRef.current) return;
    const offenseColor = topOfInning ? TEAM_COLORS.away : TEAM_COLORS.home;
    const defenseColor = topOfInning ? TEAM_COLORS.home : TEAM_COLORS.away;
    sceneRef.current.setTeamColors(offenseColor, defenseColor);
    sceneRef.current.render();
  }, [topOfInning]);

  useEffect(() => {
    if (!sceneRef.current || !swingRequest) return;
    sceneRef.current.swingBat(swingRequest.extent, CHECK_SWING_HOLD_MS);
  }, [swingRequest]);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setBatterSide(batterSide);
    sceneRef.current.setRunners(runnerOnFirst, runnerOnSecond, runnerOnThird);
    sceneRef.current.render();
  }, [batterSide, runnerOnFirst, runnerOnSecond, runnerOnThird]);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setFollowBall(followBall, hitPlay);
    if (followBall && hitPlay) {
      const offenseColor = topOfInning ? TEAM_COLORS.away : TEAM_COLORS.home;
      sceneRef.current.startBaseRunning(hitPlay.runs, offenseColor);
    }
    sceneRef.current.render();
  }, [followBall]);

  useEffect(() => {
    if (!sceneRef.current || !batThrowTrigger) return;
    sceneRef.current.throwBatUp();
  }, [batThrowTrigger]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
