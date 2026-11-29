package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

class GameServiceTest {

  // 게임 시작 시 VAR 기회 횟수
  private static final int INITIAL_VAR_COUNT = 3;

  @Test
  @DisplayName("게임 시작 시 첫 타자/투수가 정해지고 1회 초, VAR 3회로 시작한다")
  void startGameInitializesFirstBatterAndPitcher() {
    GameService service = TestGameServices.create(new Random(1));
    GameState state = service.startGame();

    assertNotNull(state.getCurrentPitcher());
    assertNotNull(state.getCurrentBatter());
    assertEquals(1, state.getInning());
    assertTrue(state.isTopOfInning());
    assertEquals(INITIAL_VAR_COUNT, state.getVarRemaining());
  }

  @Test
  @DisplayName("투구 결과는 항상 궤적을 가지며, 인플레잉리 때만 타구 결과가 나옴")
  void throwPitchReturnsTrajectoryAndEitherInPlayOrCallable() {
    GameService service = TestGameServices.create(new Random(2));
    service.startGame();

    PitchResult result = service.throwPitch();

    assertNotNull(result.pitch());
    assertFalse(result.pitch().trajectory().isEmpty());
    if (result.inPlay()) assertNotNull(result.outcome());
    else assertNull(result.outcome());
  }
}