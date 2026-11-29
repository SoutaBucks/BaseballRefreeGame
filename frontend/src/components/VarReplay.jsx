import { useState } from "react";
import AbsChallengeView from "./AbsChallengeView.jsx";
import { useCountdown } from "../hooks/useCountdown.js";

export default function VarReplay({ varRemaining, trajectory, strikeZone, checkSwing = false, onRequestVar, onFinalJudgment }) {
  const [replaying, setReplaying] = useState(false);
  const { remainingSec, start, stop } = useCountdown(10, {
    onExpire: () => setReplaying(false),
  });

  function handleRequestVar() {
    onRequestVar();
    setReplaying(true);
    start();
  }

  function handleFinalJudgment(judgment) {
    stop();
    setReplaying(false);
    onFinalJudgment(judgment);
  }

  return (
    <div className="var-replay">
      <div>남은 VAR: {varRemaining}</div>
      <button onClick={handleRequestVar} disabled={varRemaining <= 0 || replaying || checkSwing}>
        VAR 요청
      </button>
      {checkSwing && <div>체크스윙은 VAR 대상이 아닙니다</div>}
      {replaying && (
        <div className="abs-challenge">
          <AbsChallengeView trajectory={trajectory} strikeZone={strikeZone} />
          <div className="abs-controls">
            <div>남은 시간: {remainingSec}초</div>
            <button onClick={() => handleFinalJudgment("STRIKE")}>스트라이크</button>
            <button onClick={() => handleFinalJudgment("BALL")}>볼</button>
          </div>
        </div>
      )}
    </div>
  );
}
