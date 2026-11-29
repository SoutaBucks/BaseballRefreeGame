import { describe, it, expect, vi, beforeEach } from "vitest";
import { startGame, throwPitch, submitJudgment, getGameState, useVar } from "./gameApi.js";

const BASE_URL = "http://localhost:8080/api";

beforeEach(() => {
  global.fetch = vi.fn();
});

describe("gameApi", () => {
  it("startGame posts to /game/start and returns json", async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({ inning: 1 }) });
    const result = await startGame();
    expect(global.fetch).toHaveBeenCalledWith(`${BASE_URL}/game/start`, expect.objectContaining({ method: "POST" }));
    expect(result).toEqual({ inning: 1 });
  });

  it("submitJudgment posts judgment payload", async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({ strikes: 1 }) });
    const result = await submitJudgment("STRIKE");
    expect(global.fetch).toHaveBeenCalledWith(`${BASE_URL}/judgment`, expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ judgment: "STRIKE" }),
    }));
    expect(result).toEqual({ strikes: 1 });
  });

  it("throwPitch and getGameState call expected endpoints", async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({}) });
    await throwPitch();
    expect(global.fetch).toHaveBeenCalledWith(`${BASE_URL}/pitch`, expect.objectContaining({ method: "POST" }));

    await getGameState();
    expect(global.fetch).toHaveBeenCalledWith(`${BASE_URL}/game/state`, expect.objectContaining({ method: "GET" }));
  });

  it("useVar posts to /var", async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({ varRemaining: 2 }) });
    const result = await useVar();
    expect(global.fetch).toHaveBeenCalledWith(`${BASE_URL}/var`, expect.objectContaining({ method: "POST" }));
    expect(result).toEqual({ varRemaining: 2 });
  });
});
