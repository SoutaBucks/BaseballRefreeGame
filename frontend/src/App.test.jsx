import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "./App.jsx";
import * as gameApi from "./api/gameApi.js";

vi.mock("./components/PitchView.jsx", () => ({
  default: ({ onFlightEnd, trajectory }) => {
    // Real PitchView only fires onFlightEnd once per new trajectory (via a ref,
    // not the onFlightEnd identity) — mirror that so this mock doesn't mask
    // the exact bug it's meant to catch (a stale-callback re-fire on re-render).
    useEffect(() => {
      onFlightEnd?.();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [trajectory]);
    return null;
  },
}));

const BASE_STATE = {
  inning: 1,
  topOfInning: true,
  homeScore: 0,
  awayScore: 0,
  outs: 0,
  balls: 0,
  strikes: 0,
  first: false,
  second: false,
  third: false,
  varRemaining: 3,
  gameOver: false,
  zoneLeftX: -23.59,
  zoneRightX: 23.59,
  zoneBottomY: 50,
  zoneTopY: 100,
};

describe("App", () => {
  // 투구 전 1~3초 랜덤 대기가 생겼으므로, 테스트에서는 Math.random을 고정해 최소 지연(1초)으로 맞춘다.
  beforeEach(() => {
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("submits a judgment only once even if the judge button is clicked twice rapidly", async () => {
    vi.spyOn(gameApi, "startGame").mockResolvedValue(BASE_STATE);
    vi.spyOn(gameApi, "throwPitch").mockResolvedValue({
      trajectory: [{ t: 0, x: 0, y: 90, z: 0 }],
      inPlay: false,
      outcome: null,
      state: BASE_STATE,
    });
    let resolveJudgment;
    vi.spyOn(gameApi, "submitJudgment").mockImplementation(
      () => new Promise((resolve) => { resolveJudgment = resolve; })
    );

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /게임 시작/ }));
    const strikeButton = await screen.findByRole("button", { name: /스트라이크/ }, { timeout: 3000 });

    fireEvent.click(strikeButton);
    fireEvent.click(strikeButton);

    resolveJudgment({ ...BASE_STATE, strikes: 1 });
    await waitFor(() => expect(gameApi.submitJudgment).toHaveBeenCalledTimes(1));
  }, 10000);

  it("automatically requests the next pitch after a judgment is submitted", async () => {
    vi.spyOn(gameApi, "startGame").mockResolvedValue(BASE_STATE);
    vi.spyOn(gameApi, "throwPitch").mockResolvedValue({
      trajectory: [{ t: 0, x: 0, y: 90, z: 0 }],
      inPlay: false,
      outcome: null,
      state: BASE_STATE,
    });
    vi.spyOn(gameApi, "submitJudgment").mockResolvedValue({ ...BASE_STATE, strikes: 1 });

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /게임 시작/ }));
    const strikeButton = await screen.findByRole("button", { name: /스트라이크/ }, { timeout: 3000 });
    fireEvent.click(strikeButton);

    await waitFor(() => expect(gameApi.throwPitch).toHaveBeenCalledTimes(2), { timeout: 6000 });
  }, 10000);

  it("shows a wrong-call banner when the judgment differs from the ground truth", async () => {
    vi.spyOn(gameApi, "startGame").mockResolvedValue(BASE_STATE);
    vi.spyOn(gameApi, "throwPitch").mockResolvedValue({
      trajectory: [{ t: 0, x: 0, y: 90, z: 0 }],
      inPlay: false,
      outcome: null,
      groundTruth: "BALL",
      state: BASE_STATE,
    });
    vi.spyOn(gameApi, "submitJudgment").mockResolvedValue({ ...BASE_STATE, strikes: 1 });

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /게임 시작/ }));
    fireEvent.click(await screen.findByRole("button", { name: /스트라이크/ }, { timeout: 3000 }));

    expect(await screen.findByText(/판정이 잘못되었습니다/)).toBeTruthy();
  }, 10000);

  it("shows a K when the umpire's strike call ends the at-bat with a strikeout", async () => {
    const twoStrikes = { ...BASE_STATE, strikes: 2 };
    vi.spyOn(gameApi, "startGame").mockResolvedValue(twoStrikes);
    vi.spyOn(gameApi, "throwPitch").mockResolvedValue({
      trajectory: [{ t: 0, x: 0, y: 90, z: 0 }],
      inPlay: false,
      outcome: null,
      groundTruth: "STRIKE",
      swingExtent: 0,
      state: twoStrikes,
    });
    vi.spyOn(gameApi, "submitJudgment").mockResolvedValue({ ...BASE_STATE, outs: 1 });

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /게임 시작/ }));
    fireEvent.click(await screen.findByRole("button", { name: /스트라이크/ }, { timeout: 3000 }));

    expect(await screen.findByText("K")).toBeTruthy();
  }, 10000);

  it("warns the umpire when no judgment is made within 3 seconds", async () => {
    vi.spyOn(gameApi, "startGame").mockResolvedValue(BASE_STATE);
    vi.spyOn(gameApi, "throwPitch").mockResolvedValue({
      trajectory: [{ t: 0, x: 0, y: 90, z: 0 }],
      inPlay: false,
      outcome: null,
      state: BASE_STATE,
    });

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /게임 시작/ }));

    expect(await screen.findByText(/경고 1\/3/, {}, { timeout: 6000 })).toBeTruthy();
  }, 10000);
});
