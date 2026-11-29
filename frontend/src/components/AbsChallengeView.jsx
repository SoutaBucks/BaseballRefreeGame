import { useEffect, useState } from "react";

const BALL_RADIUS_CM = 3.65;
const ZONE_DEPTH_CM = 43.18; // 홈플레이트 앞뒤 길이
const SLOW_MOTION_SPEED = 0.25;
const LOOP_PAUSE_MS = 1200;

// MLB ABS 챌린지 화면처럼 정면(포수 시점)과 측면에서 공의 궤적과 존을 2D로 보여준다.
export default function AbsChallengeView({ trajectory, strikeZone }) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const flightEndSec = trajectory.length > 0 ? trajectory[trajectory.length - 1].t : 0;

  useEffect(() => {
    if (flightEndSec <= 0) return;
    let frameId;
    let startTime = performance.now();
    function tick() {
      const sinceStartMs = performance.now() - startTime;
      const flightMs = (flightEndSec / SLOW_MOTION_SPEED) * 1000;
      if (sinceStartMs >= flightMs + LOOP_PAUSE_MS) {
        startTime = performance.now();
      }
      setElapsedSec(Math.min((sinceStartMs / 1000) * SLOW_MOTION_SPEED, flightEndSec));
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [flightEndSec]);

  const visible = trajectory.filter((p) => p.t <= elapsedSec);
  const ball = visible[visible.length - 1];
  const arrived = flightEndSec > 0 && elapsedSec >= flightEndSec;

  return (
    <div className="abs-view">
      <FrontView visible={visible} ball={ball} zone={strikeZone} arrived={arrived} />
      <SideView visible={visible} ball={ball} zone={strikeZone} arrived={arrived} />
    </div>
  );
}

const FRONT_VIEW_HALF_WIDTH_CM = 45;
const FRONT_VIEW_MARGIN_Y_CM = 40;
const FRONT_TAIL_CM = 250; // 정면에서는 홈플레이트 앞 이 거리 안의 궤적만 꼬리로 그린다(출발점부터 그리면 존 통과 위치를 알아보기 어렵다)

// 포수 시점에서 존을 크게 확대해, 공이 존의 어느 위치를 지났는지(또는 벗어났는지)를 보여준다.
function FrontView({ visible, ball, zone, arrived }) {
  const minX = -FRONT_VIEW_HALF_WIDTH_CM;
  const minY = zone.bottomY - FRONT_VIEW_MARGIN_Y_CM;
  const maxY = zone.topY + FRONT_VIEW_MARGIN_Y_CM;
  const toY = (y) => maxY - y + minY;
  const trail = visible.filter((p) => p.z <= FRONT_TAIL_CM).map((p) => `${p.x},${toY(p.y)}`).join(" ");
  const showBall = ball && ball.z <= FRONT_TAIL_CM;

  return (
    <div className="abs-panel">
      <div className="abs-title">정면 (포수 시점)</div>
      <svg viewBox={`${minX} ${minY} ${FRONT_VIEW_HALF_WIDTH_CM * 2} ${maxY - minY}`} className="abs-svg">
        <rect
          x={zone.leftX}
          y={toY(zone.topY)}
          width={zone.rightX - zone.leftX}
          height={zone.topY - zone.bottomY}
          className="abs-zone"
        />
        <ZoneGrid zone={zone} toY={toY} />
        <polyline points={trail} className="abs-trail" />
        {showBall && (
          <circle cx={ball.x} cy={toY(ball.y)} r={BALL_RADIUS_CM} className={arrived ? "abs-ball abs-ball-final" : "abs-ball"} />
        )}
        {arrived && ball && (
          <>
            <line x1={ball.x - 8} x2={ball.x + 8} y1={toY(ball.y)} y2={toY(ball.y)} className="abs-cross" />
            <line x1={ball.x} x2={ball.x} y1={toY(ball.y) - 8} y2={toY(ball.y) + 8} className="abs-cross" />
          </>
        )}
      </svg>
    </div>
  );
}

function ZoneGrid({ zone, toY }) {
  const width = zone.rightX - zone.leftX;
  const height = zone.topY - zone.bottomY;
  const lines = [1, 2].flatMap((i) => [
    <line key={`v${i}`} x1={zone.leftX + (width * i) / 3} x2={zone.leftX + (width * i) / 3} y1={toY(zone.topY)} y2={toY(zone.bottomY)} className="abs-grid" />,
    <line key={`h${i}`} x1={zone.leftX} x2={zone.rightX} y1={toY(zone.topY - (height * i) / 3)} y2={toY(zone.topY - (height * i) / 3)} className="abs-grid" />,
  ]);
  return <>{lines}</>;
}

const SIDE_MIN_WINDOW_CM = 180; // 공이 존에 도착했을 때 화면 폭(최대 확대)
const SIDE_MAX_WINDOW_CM = 2200; // 투구 직후 화면 폭(투수~포수 전체)
const SIDE_WINDOW_PER_BALL_DISTANCE = 1.2;
const SIDE_BEHIND_ZONE_MARGIN_CM = 25;
const SIDE_HEIGHT_RATIO = 0.7;

// 측면 화면은 카메라가 공을 따라가듯, 공이 존에 다가갈수록 보이는 구간을 좁혀 존을 확대한다.
function SideView({ visible, ball, zone, arrived }) {
  const ballDistanceCm = ball ? ball.z : SIDE_MAX_WINDOW_CM;
  const windowCm = Math.min(
    SIDE_MAX_WINDOW_CM,
    Math.max(SIDE_MIN_WINDOW_CM, ballDistanceCm * SIDE_WINDOW_PER_BALL_DISTANCE + SIDE_MIN_WINDOW_CM)
  );
  const windowHeightCm = windowCm * SIDE_HEIGHT_RATIO;
  const zoneMidY = (zone.topY + zone.bottomY) / 2;
  // 공과 존이 함께 보이도록 둘의 중간 높이를 화면 중심으로 둔다.
  const centerY = ball ? (zoneMidY + ball.y) / 2 : zoneMidY;

  // 화면 좌표: x = -z (왼쪽이 투수, 오른쪽이 홈플레이트), y = -높이
  const rightEdgeX = ZONE_DEPTH_CM + SIDE_BEHIND_ZONE_MARGIN_CM;
  const leftEdgeX = rightEdgeX - windowCm;
  const topEdgeY = -centerY - windowHeightCm / 2;
  const trail = visible.map((p) => `${-p.z},${-p.y}`).join(" ");
  const ballRadius = Math.max(BALL_RADIUS_CM, windowCm * 0.006);

  return (
    <div className="abs-panel">
      <div className="abs-title">측면</div>
      <svg viewBox={`${leftEdgeX} ${topEdgeY} ${windowCm} ${windowHeightCm}`} className="abs-svg abs-side">
        <rect x={0} y={-zone.topY} width={ZONE_DEPTH_CM} height={zone.topY - zone.bottomY} className="abs-zone" vectorEffect="non-scaling-stroke" />
        <line x1={leftEdgeX} x2={rightEdgeX} y1={0} y2={0} className="abs-grid" vectorEffect="non-scaling-stroke" />
        <polyline points={trail} className="abs-trail" vectorEffect="non-scaling-stroke" />
        {ball && (
          <circle cx={-ball.z} cy={-ball.y} r={ballRadius} className={arrived ? "abs-ball abs-ball-final" : "abs-ball"} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
    </div>
  );
}
