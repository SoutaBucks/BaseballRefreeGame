import { useCallback, useEffect, useRef, useState } from "react";

export function useCountdown(durationSec, { onExpire } = {}) {
  const [remainingSec, setRemainingSec] = useState(durationSec);
  const intervalRef = useRef(null);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    stop();
    setRemainingSec(durationSec);
    intervalRef.current = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          stop();
          onExpire?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [durationSec, onExpire, stop]);

  useEffect(() => stop, [stop]);

  return { remainingSec, start, stop };
}
