import { useCallback, useEffect, useRef, useState } from "react";
import Scoreboard from "./components/Scoreboard.jsx";
import RunnersDisplay from "./components/RunnersDisplay.jsx";
import CountDisplay from "./components/CountDisplay.jsx";
import PitchView from "./components/PitchView.jsx";
import JudgmentControls from "./components/JudgmentControls.jsx";
import VarReplay from "./components/VarReplay.jsx";
import { startGame, throwPitch, submitJudgment, useVar } from "./api/gameApi.js";
import { buildHitPlay } from "./three/hitPlay.js";

const NEXT_PITCH_DELAY_MS = 2000;
const MIN_READY_DELAY_MS = 1000;
const MAX_READY_DELAY_MS = 3000;
const MAX_TIMEOUT_WARNINGS = 3; // 판정 시간 초과 경고가 이만큼 쌓이면 게임 오버

const PITCH_TYPE_LABEL = {
  FOUR_SEAM: "포심 패스트볼",
  TWO_SEAM: "투심 패스트볼",
  CIRCLE_CHANGEUP: "서클 체인지업",
  CURVE: "커브",
  SLIDER: "슬라이더",
  FORKBALL: "포크볼",
};

export default function App() {
  const [gameState, setGameState] = useState(null);
  const [currentPitch, setCurrentPitch] = useState(null);
  const [hitPlay, setHitPlay] = useState(null);
  const [playCall, setPlayCall] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle | ready | flying | judging | hitFlying | result
  const [varActive, setVarActive] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [batThrowTrigger, setBatThrowTrigger] = useState(0);
  const [batterSide, setBatterSide] = useState(1); // 1: 화면 오른쪽, -1: 왼쪽
  const [wrongCallTruth, setWrongCallTruth] = useState(null);
  const [swingRequest, setSwingRequest] = useState(null);
  const [strikeout, setStrikeout] = useState(false);
  const [timeoutWarnings, setTimeoutWarnings] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [paused, setPaused] = useState(false);
  const timeoutGameOver = timeoutWarnings >= MAX_TIMEOUT_WARNINGS;
  const submittingRef = useRef(false);
  // 타석이 끝나면(카운트 0-0으로 리셋) 다음 투구 준비 때 새 타자를 좌/우 랜덤으로 세운다.
  const newBatterPendingRef = useRef(true);

  const loadGame = useCallback(() => {
    setLoadError(false);
    startGame().then(setGameState).catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    loadGame();
  }, [loadGame]);

  const launchPitch = useCallback(async () => {
    setPhase("flying");
    try {
      const response = await throwPitch();
      setCurrentPitch(response);
      // 타구는 공이 날아간 뒤에 점수/주자를 반영해야 결과를 미리 보여주지 않는다.
      if (!response.inPlay) {
        setGameState(response.state);
      }
    } catch {
      setPhase("result");
    }
  }, []);

  // 투구 전 투수가 공을 던지기까지 1~3초 랜덤하게 기다리게 해서 타이밍을 예측하기 어렵게 한다.
  const prepareNextPitch = useCallback(() => {
    if (newBatterPendingRef.current) {
      newBatterPendingRef.current = false;
      setBatterSide(Math.random() < 0.5 ? -1 : 1);
    }
    setCurrentPitch(null);
    setWrongCallTruth(null);
    setSwingRequest(null);
    setStrikeout(false);
    setTimedOut(false);
    setPlayCall(null);
    setPhase("ready");
  }, []);

  // 일시정지하면 대기 타이머를 취소하고, 계속하면 다시 1~3초를 잰다.
  useEffect(() => {
    if (phase !== "ready" || paused) return;
    const delayMs = MIN_READY_DELAY_MS + Math.random() * (MAX_READY_DELAY_MS - MIN_READY_DELAY_MS);
    const timer = setTimeout(launchPitch, delayMs);
    return () => clearTimeout(timer);
  }, [phase, paused, launchPitch]);

  function handleFlightEnd() {
    if (!currentPitch) return;
    if (currentPitch.inPlay) {
      // gameState는 타구가 끝날 때까지 갱신을 미루므로 아직 타구 직전 주자/타자 상태다.
      setHitPlay(
        buildHitPlay({
          outcome: currentPitch.outcome,
          thrownOutAtBase: currentPitch.thrownOutAtBase,
          forceOutBases: currentPitch.forceOutBases,
          bases: gameState,
          batterHomeToFirstSec: gameState.batterHomeToFirstSec,
        })
      );
      setPhase("hitFlying");
    } else {
      if (currentPitch.swingExtent > 0) {
        setSwingRequest({ extent: currentPitch.swingExtent });
      }
      setPhase("judging");
    }
  }

  function markNewBatterIfAtBatEnded(state) {
    if (state.balls === 0 && state.strikes === 0) {
      newBatterPendingRef.current = true;
    }
  }

  function handleHitFlightEnd() {
    setGameState(currentPitch.state);
    markNewBatterIfAtBatEnded(currentPitch.state);
    setPhase("result");
  }

  // 야수가 공을 잡거나 송구가 베이스에 닿는 순간 FLY OUT / OUT / SAFE를 띄운다.
  // 일시정지와 맞물리도록 타이머 대신 재생 시간을 기준으로 한다.
  function handlePlayTick(elapsedSec) {
    if (phase === "hitFlying" && hitPlay?.call && elapsedSec >= hitPlay.call.atSec) {
      setPlayCall(hitPlay.call.text);
    }
  }

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.key === "p" || event.key === "P") && !event.repeat) setPaused((p) => !p);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // 판정이 끝나면 2초간 스트라이크 존을 보여준 뒤 다음 투구 준비를 자동으로 시작한다.
  useEffect(() => {
    if (phase !== "result" || paused || !gameState || gameState.gameOver || timeoutGameOver) return;
    const timer = setTimeout(prepareNextPitch, NEXT_PITCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase, paused, gameState, timeoutGameOver, prepareNextPitch]);

  function handleJudgmentTimeout() {
    setTimeoutWarnings((n) => n + 1);
    setTimedOut(true);
    setPhase("result");
  }

  async function handleJudgment(judgment) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      const updatedState = await submitJudgment(judgment);
      const isStrikeout = judgment === "STRIKE" && gameState.strikes === 2;
      setGameState(updatedState);
      markNewBatterIfAtBatEnded(updatedState);
      setStrikeout(isStrikeout);
      if (currentPitch && judgment !== currentPitch.groundTruth) {
        setBatThrowTrigger((n) => n + 1);
        setWrongCallTruth(currentPitch.groundTruth);
      }
    } finally {
      submittingRef.current = false;
      setVarActive(false);
      setPhase("result");
    }
  }

  async function handleRequestVar() {
    setVarActive(true);
    try {
      const updatedState = await useVar();
      setGameState(updatedState);
    } catch {
      // VAR 횟수 차감에 실패해도 리플레이 자체는 계속 진행 — 판정은 여전히 가능해야 한다
    }
  }

  if (loadError) {
    return (
      <div>
        게임을 불러오지 못했습니다.
        <button onClick={loadGame}>다시 시도</button>
      </div>
    );
  }

  if (!gameState) {
    return <div>게임 로딩 중...</div>;
  }

  // 투구 직후 타자가 바뀌어도 그 투구의 존을 계속 보여주기 위해, 던진 공이 있으면 그 공의 존을 쓴다.
  const zoneSource = currentPitch ?? gameState;
  const strikeZone = {
    leftX: zoneSource.zoneLeftX,
    rightX: zoneSource.zoneRightX,
    bottomY: zoneSource.zoneBottomY,
    topY: zoneSource.zoneTopY,
  };

  return (
    <div className="app">
      <div className="main-view">
        <div className="hud">
          <Scoreboard
            inning={gameState.inning}
            topOfInning={gameState.topOfInning}
            homeScore={gameState.homeScore}
            awayScore={gameState.awayScore}
          />
          <RunnersDisplay first={gameState.first} second={gameState.second} third={gameState.third} />
          <CountDisplay balls={gameState.balls} strikes={gameState.strikes} outs={gameState.outs} />
        </div>

        <PitchView
          trajectory={phase === "hitFlying" ? hitPlay.points : currentPitch?.trajectory}
          playing={phase === "flying" || phase === "hitFlying"}
          onFlightEnd={phase === "hitFlying" ? handleHitFlightEnd : handleFlightEnd}
          showZone={phase === "idle" || phase === "ready" || phase === "result"}
          strikeZone={strikeZone}
          batThrowTrigger={batThrowTrigger}
          batterSide={batterSide}
          runnerOnFirst={gameState.first}
          runnerOnSecond={gameState.second}
          runnerOnThird={gameState.third}
          followBall={phase === "hitFlying"}
          topOfInning={gameState.topOfInning}
          swingRequest={swingRequest}
          hitPlay={hitPlay}
          paused={paused}
          onTick={handlePlayTick}
        />
        {playCall && <div className={`homerun-banner play-call play-call-${playCall === "SAFE" ? "safe" : "out"}`}>{playCall}</div>}
        {strikeout && <div className="homerun-banner strikeout-banner">K</div>}
        {wrongCallTruth && (
          <div className="wrong-call-banner">
            {/* 체크스윙은 존 밖 공이라 실제 스트라이크 = 스윙했다는 뜻 */}
            {currentPitch?.swingExtent > 0
              ? wrongCallTruth === "STRIKE" ? "스윙을 했습니다" : "스윙을 하지 않았습니다"
              : `판정이 잘못되었습니다! (실제: ${wrongCallTruth === "STRIKE" ? "스트라이크" : "볼"})`}
          </div>
        )}
        {timedOut && (
          <div className="wrong-call-banner">
            {timeoutGameOver
              ? "GAME OVER"
              : `경고 ${timeoutWarnings}/${MAX_TIMEOUT_WARNINGS} — 3초 안에 판정하세요!`}
          </div>
        )}
        {phase === "judging" && currentPitch && !currentPitch.inPlay && (
          <div className={`var-overlay ${batterSide === 1 ? "var-overlay-left" : "var-overlay-right"}`}>
            <VarReplay
              varRemaining={gameState.varRemaining}
              trajectory={currentPitch.trajectory}
              strikeZone={strikeZone}
              checkSwing={currentPitch.swingExtent > 0}
              onRequestVar={handleRequestVar}
              onFinalJudgment={handleJudgment}
            />
          </div>
        )}
        {currentPitch && (phase === "flying" || phase === "judging" || phase === "hitFlying" || phase === "result") && (
          <div className="pitch-info">
            <div className="pitch-info-type">{PITCH_TYPE_LABEL[currentPitch.pitchType] ?? currentPitch.pitchType}</div>
            <div className="pitch-info-speed">{Math.round(currentPitch.speedKmh)}km/h</div>
          </div>
        )}
        {currentPitch?.outcome === "HOMERUN" && (phase === "hitFlying" || phase === "result") && (
          <div className="homerun-banner">HOMERUN!</div>
        )}
        {currentPitch?.outcome === "FOUL" && (phase === "hitFlying" || phase === "result") && (
          <div className="homerun-banner foul-banner">FOUL</div>
        )}

        {phase !== "idle" && !gameState.gameOver && (
          <button className="pause-button" onClick={() => setPaused((p) => !p)}>
            {paused ? "▶ 계속 (P)" : "⏸ 정지 (P)"}
          </button>
        )}
        {paused && <div className="homerun-banner pause-banner">PAUSED</div>}

        {phase === "idle" && (
          <div className="start-overlay">
            <button className="start-button" onClick={prepareNextPitch}>
              게임 시작
            </button>
          </div>
        )}

        {/* 판정 버튼은 VAR 버튼처럼 타자 반대편에 띄운다 — 타자와 존을 가리지 않게 */}
        <div className={`judgment-overlay ${batterSide === 1 ? "var-overlay-left" : "var-overlay-right"}`}>
          <JudgmentControls
            active={phase === "judging" && !varActive && !paused}
            onJudgment={handleJudgment}
            onTimeout={handleJudgmentTimeout}
          />
        </div>

        {gameState.gameOver && <div className="homerun-banner">경기 종료</div>}
      </div>
    </div>
  );
}
