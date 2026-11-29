package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class BaseAdvancerTest {

  private final BaseAdvancer advancer = new BaseAdvancer();
  @Test
  @DisplayName("만루 홈런 : 4득점, 베이스는 모두 비워진다")
  void homerunWithBaseLoadedScoresFourAndClearsBases() {
    GameState state = new GameState();
    state.getBases().setRunners(true, true, true);

    int scores = advancer.apply(state, HitOutcome.HOMERUN);
    assertEquals(4, scores);
    assertFalse(state.getBases().isFirst());
    assertFalse(state.getBases().isSecond());
    assertFalse(state.getBases().isThird());
  }

  @Test
  @DisplayName("1, 3루 상황의 단타: 3루 주자 득점, 1루 주자 2루, 타자는 1루로")
  void singleAdvancesRunnersOneBaseAndScoresFromThird() {
    GameState state = new GameState();
    state.getBases().setRunners(true, false, true);

    int scores = advancer.apply(state, HitOutcome.SINGLE);
    assertEquals(1, scores);
    assertTrue(state.getBases().isFirst());
    assertTrue(state.getBases().isSecond());
    assertFalse(state.getBases().isThird());
  }

  @Test
  @DisplayName("일반 아웃: 아웃카운트만 늘고 주자는 움직이지 않는다")
  void outAddsOutAndDoesNotMoveRunners() {
    GameState state = new GameState();
    state.getBases().setRunners(true, false, false);

    int score = advancer.apply(state, HitOutcome.OUT);
    assertEquals(0, score);
    assertEquals(1, state.getOuts());
    assertTrue(state.getBases().isFirst());
  }

  @Test
  @DisplayName("파울: 득점, 아웃 모두 변화 없음")
  void foulDoesNotChangeOutsOrBases() {
    GameState state = new GameState();

    int score = advancer.apply(state, HitOutcome.FOUL);
    assertEquals(0, score);
    assertEquals(1, state.getOuts());
  }
}