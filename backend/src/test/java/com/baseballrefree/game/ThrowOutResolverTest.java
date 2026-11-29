package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

class ThrowOutResolverTest {

  private final ThrowOutResolver resolver = new ThrowOutResolver();

  @Test
  @DisplayName("가장 빠른 주자도 드물게 송구 아웃되지만, 느린 주자보다는 적게 아웃된다")
  void fastestRunnerIsRarelyButSometimesThrownOut() {
    Random random = new Random(14);
    int trials = 1000;
    int fastestThrownOutCount = 0;
    int slowestThrownOutCount = 0;

    for (int i = 0; i < trials; i++) {
      int fastestBase = resolver.resolve(HitOutcome.SINGLE, ThrowOutResolver.FASTEST_HOME_TO_FIRST_SEC, random);
      int slowestBase = resolver.resolve(HitOutcome.SINGLE, ThrowOutResolver.SLOWEST_HOME_TO_FIRST_SEC, random);
      if (fastestBase != ThrowOutResolver.NOT_THROWN_OUT)
        fastestThrownOutCount++;
      if (slowestBase != ThrowOutResolver.NOT_THROWN_OUT)
        slowestThrownOutCount++;
    }
    assertTrue(fastestThrownOutCount > 0);
    assertTrue(fastestThrownOutCount < slowestThrownOutCount);
  }

  @Test
  @DisplayName("홈런, 일반 아웃, 파울은 송구 아웃 판정 대상이 아니다")
  void homerunsOutsAndFoulsAreNeverThrowOuts() {
    Random random = new Random(22);
    double slowest = ThrowOutResolver.SLOWEST_HOME_TO_FIRST_SEC;
    HitOutcome[] hitOutcomes = {HitOutcome.HOMERUN, HitOutcome.OUT, HitOutcome.FOUL};
    for (HitOutcome outcome : hitOutcomes) {
      for (int i = 0; i < 200; i++) {
        int base = resolver.resolve(outcome, slowest, random);
        assertEquals(ThrowOutResolver.NOT_THROWN_OUT, base);
      }
    }
  }


  @Test
  @DisplayName("송구 아웃된 타자는 게임 내에서 해당 루에 남아있으면 안된다")
  void thrownOutBatterIsNotLeftStandingOnThatBase() {
    boolean sawThrowOut = false;
    for (int seed = 0; seed < 300 && !sawThrowOut; seed++) {
      GameService service = TestGameServices.create(new Random(seed));
      service.startGame();
      for (int i = 0; i < 60 && !service.getState().isGameOver(); i++) {
        PitchResult result = service.throwPitch();
        int thrownOutBase = result.thrownOutAtBase();
        if (thrownOutBase == ThrowOutResolver.NOT_THROWN_OUT) continue;
        sawThrowOut = true;
        Bases bases = result.state().getBases();
        boolean[] occupied = {bases.isFirst(), bases.isSecond(), bases.isThird()};
        int thrownoutIndex = thrownOutBase - 1;
        assertFalse(occupied[thrownoutIndex]);
        break;
      }
    }
    assertTrue(sawThrowOut);
  }
}