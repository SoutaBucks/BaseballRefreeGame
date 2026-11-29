import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCountdown } from "./useCountdown.js";

describe("useCountdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts down from the given duration and calls onExpire", () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useCountdown(3, { onExpire }));

    act(() => result.current.start());
    expect(result.current.remainingSec).toBe(3);

    act(() => vi.advanceTimersByTime(3000));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("stop() prevents onExpire from firing", () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useCountdown(3, { onExpire }));

    act(() => result.current.start());
    act(() => result.current.stop());
    act(() => vi.advanceTimersByTime(3000));

    expect(onExpire).not.toHaveBeenCalled();
  });
});
