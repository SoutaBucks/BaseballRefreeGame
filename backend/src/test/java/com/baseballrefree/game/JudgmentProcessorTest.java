package com.baseballrefree.game;

import com.baseballrefree.judgment.Judgment;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JudgmentProcessorTest {

  private final JudgmentProcessor processor = new JudgmentProcessor();

  @Test
  @DisplayName("볼 4개 -> 볼넷, 카운트는 0으로 초기화")
  void fourBallsResultInWalk() {
    GameState state = new GameState();
    AtBatOutcome outcome = AtBatOutcome.CONTINUE;
    for (int i = 0; i < 4; i++)
      outcome = processor.apply(state, Judgment.BALL);
    assertEquals(AtBatOutcome.WALK, outcome);
    assertEquals(0, state.getCount().getBalls());
  }

  @Test
  @DisplayName("스트라이크 3개 -> 삼진, 아웃 1개 증가 후 카운트 초기화")
  void threeStrikesResultInStrikeout() {
    GameState state = new GameState();
    AtBatOutcome outcome = AtBatOutcome.CONTINUE;
    for (int i = 0; i < 3; i++)
      outcome = processor.apply(state, Judgment.STRIKE);
    assertEquals(AtBatOutcome.STRIKEOUT, outcome);
    assertEquals(0, state.getCount().getStrikes());
  }

  @Test
  @DisplayName("스트라이크 1개는 타석을 계속 진행시킨다")
  void singleStrikeContinuesAtBat() {
    GameState state = new GameState();
    AtBatOutcome outcome = processor.apply(state, Judgment.STRIKE);
    assertEquals(AtBatOutcome.CONTINUE, outcome);
    assertEquals(1, state.getCount().getStrikes());
  }
}