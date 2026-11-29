import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import VarReplay from "./VarReplay.jsx";

const ZONE = { leftX: -23.59, rightX: 23.59, bottomY: 50, topY: 100 };

describe("VarReplay", () => {
  it("disables VAR request button when varRemaining is 0", () => {
    render(<VarReplay varRemaining={0} trajectory={[]} strikeZone={ZONE} onRequestVar={vi.fn()} onFinalJudgment={vi.fn()} />);
    expect(screen.getByRole("button", { name: /VAR 요청/ })).toBeDisabled();
  });

  it("enables VAR request button when varRemaining > 0 and calls handler on click", () => {
    const onRequestVar = vi.fn();
    render(<VarReplay varRemaining={2} trajectory={[]} strikeZone={ZONE} onRequestVar={onRequestVar} onFinalJudgment={vi.fn()} />);
    const button = screen.getByRole("button", { name: /VAR 요청/ });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onRequestVar).toHaveBeenCalledTimes(1);
  });

  it("shows remaining VAR count", () => {
    render(<VarReplay varRemaining={2} trajectory={[]} strikeZone={ZONE} onRequestVar={vi.fn()} onFinalJudgment={vi.fn()} />);
    expect(screen.getByText(/남은 VAR: 2/)).toBeInTheDocument();
  });
});
