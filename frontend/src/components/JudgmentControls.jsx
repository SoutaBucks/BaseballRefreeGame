import { useEffect } from "react";
import { useCountdown } from "../hooks/useCountdown.js";

export default function JudgmentControls({ active, onJudgment, onTimeout }) {
  const { remainingSec, start, stop } = useCountdown(3, { onExpire: onTimeout });

  useEffect(() => {
    if (active) {
      start();
    } else {
      stop();
    }
  }, [active, start, stop]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (!active || event.repeat) return;
      if (event.key === "s" || event.key === "S") {
        onJudgment("STRIKE");
      } else if (event.key === "b" || event.key === "B") {
        onJudgment("BALL");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, onJudgment]);

  if (!active) return null;

  return (
    <div className="judgment-controls">
      <div>남은 시간: {remainingSec}초</div>
      <button onClick={() => onJudgment("STRIKE")}>스트라이크 (S)</button>
      <button onClick={() => onJudgment("BALL")}>볼 (B)</button>
    </div>
  );
}
