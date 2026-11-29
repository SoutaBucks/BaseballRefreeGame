const BASE_URL = "http://localhost:8080/api";

async function request(path, method) {
  const response = await fetch(`${BASE_URL}${path}`, { method, headers: { "Content-Type": "application/json" } });
  if (!response.ok) {
    throw new Error(`Request failed: ${path} (${response.status})`);
  }
  return response.json();
}

export function startGame() {
  return request("/game/start", "POST");
}

export function throwPitch() {
  return request("/pitch", "POST");
}

export async function submitJudgment(judgment) {
  const response = await fetch(`${BASE_URL}/judgment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ judgment }),
  });
  if (!response.ok) {
    throw new Error(`Request failed: /judgment (${response.status})`);
  }
  return response.json();
}

export function getGameState() {
  return request("/game/state", "GET");
}

export function useVar() {
  return request("/var", "POST");
}
