import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import JudgmentControls from "./JudgmentControls.jsx";

describe("JudgmentControls", () => {
  it("calls onJudgment once for a single S keypress", () => {
    const onJudgment = vi.fn();
    render(<JudgmentControls active={true} onJudgment={onJudgment} onTimeout={vi.fn()} />);

    fireEvent.keyDown(window, { key: "s" });

    expect(onJudgment).toHaveBeenCalledTimes(1);
    expect(onJudgment).toHaveBeenCalledWith("STRIKE");
  });

  it("ignores repeated keydown events from a held key", () => {
    const onJudgment = vi.fn();
    render(<JudgmentControls active={true} onJudgment={onJudgment} onTimeout={vi.fn()} />);

    fireEvent.keyDown(window, { key: "s" });
    fireEvent.keyDown(window, { key: "s", repeat: true });
    fireEvent.keyDown(window, { key: "s", repeat: true });

    expect(onJudgment).toHaveBeenCalledTimes(1);
  });

  it("clicking a button still calls onJudgment", () => {
    const onJudgment = vi.fn();
    render(<JudgmentControls active={true} onJudgment={onJudgment} onTimeout={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /볼/ }));

    expect(onJudgment).toHaveBeenCalledWith("BALL");
  });
});
