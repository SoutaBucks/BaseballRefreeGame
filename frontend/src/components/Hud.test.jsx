import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Scoreboard from "./Scoreboard.jsx";
import RunnersDisplay from "./RunnersDisplay.jsx";
import CountDisplay from "./CountDisplay.jsx";

describe("HUD components", () => {
  it("Scoreboard shows team totals and the inning/half indicator", () => {
    render(<Scoreboard inning={3} topOfInning={true} homeScore={2} awayScore={1} />);
    expect(screen.getByTestId("away-total")).toHaveTextContent("1");
    expect(screen.getByTestId("home-total")).toHaveTextContent("2");
    expect(screen.getByTestId("inning-indicator")).toHaveTextContent("3");
    expect(screen.getByTestId("inning-indicator")).toHaveTextContent("▲");
  });

  it("Scoreboard shows the bottom-half arrow when topOfInning is false", () => {
    render(<Scoreboard inning={5} topOfInning={false} homeScore={0} awayScore={0} />);
    expect(screen.getByTestId("inning-indicator")).toHaveTextContent("▼");
  });

  it("RunnersDisplay reflects occupied bases", () => {
    render(<RunnersDisplay first={true} second={false} third={true} />);
    expect(screen.getByTestId("base-first")).toHaveAttribute("data-occupied", "true");
    expect(screen.getByTestId("base-second")).toHaveAttribute("data-occupied", "false");
    expect(screen.getByTestId("base-third")).toHaveAttribute("data-occupied", "true");
  });

  it("CountDisplay fills the correct number of ball/strike/out dots", () => {
    render(<CountDisplay balls={2} strikes={1} outs={2} />);
    const ballDots = screen.getByTestId("ball-dots").querySelectorAll('[data-filled="true"]');
    const strikeDots = screen.getByTestId("strike-dots").querySelectorAll('[data-filled="true"]');
    const outDots = screen.getByTestId("out-dots").querySelectorAll('[data-filled="true"]');
    expect(ballDots).toHaveLength(2);
    expect(strikeDots).toHaveLength(1);
    expect(outDots).toHaveLength(2);
  });
});
