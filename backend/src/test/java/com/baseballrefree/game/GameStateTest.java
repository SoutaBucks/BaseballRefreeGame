package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GameStateTest {

  @Test
  @DisplayName("원정팀 득점은 현재 이닝 칸에 기록되고 총점에도 반영된다")
  void addAwayScoreRecordsRunsUnderTheCurrentInning() {
    GameState gameState = new GameState();
    gameState.startNextInning();
    gameState.startNextInning();

    gameState.addAwayScore(2);

    int thirdInningIndex = 2;
    assertEquals(2, gameState.getAwayScore());
    assertEquals(2, gameState.getAwayInningRuns()[thirdInningIndex]);
  }
  
  @Test
  @DisplayName("홈팀 득점도 같은 이닝에 여러 번 더하면 누적된다")
  void addHomeScoreRecordsRunsUnderTheCurrentInning() {
    GameState gameState = new GameState();
    for (int i = 0; i < 4; i++)
      gameState.startNextInning();

    gameState.addHomeScore(2);
    assertEquals(2, gameState.getHomeScore());
    gameState.addHomeScore(3);
    assertEquals(5, gameState.getHomeScore());

    int thirdInningIndex = 2;
    assertEquals(5, gameState.getHomeInningRuns()[thirdInningIndex]);
  }
}