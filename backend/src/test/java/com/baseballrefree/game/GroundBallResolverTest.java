package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

class GroundBallResolverTest {
  private final GroundBallResolver resolver = new GroundBallResolver(new ThrowOutResolver());

  // 타자가 1루까지 뛰는 시간(초), 값이 작을수록 빠른 주자
  private static final double AVERAGE_HOME_TO_FIRST_SEC = 4.8;
  private static final double FAST_HOME_TO_FIRST_SEC = 4.35;

  // 주자 배치(1,2,3루 여부)로 Bases 객체를 만드는 도우미
  private static Bases bases(boolean first, boolean second, boolean third) {
    Bases bases = new Bases();
    bases.setRunners(first, second, third);
    return bases;
  }

  @Test
  @DisplayName("1루 주자가 없으면 포스 플레이가 없으므로 야수는 1루로만 송구한다")
  void withNoForceTheFielderThrowsToFirst() {
    Random random = new Random(16);
    Bases noForce = bases(false, true, true);
    for (int i = 0; i < 200; i++) {
      List<Integer> outs = resolver.resolve(noForce, 0, AVERAGE_HOME_TO_FIRST_SEC, random);
      assertEquals(List.of(1), outs);
    }
  }

  @Test
  @DisplayName("2아웃이면 확실한 1루를 택한다")
  void withTwoOutsTheFielderTakesTheSureOutAtFirst() {
    Random random = new Random(17);
    Bases forceAtSecond = bases(true, true, false);
    for (int i = 0; i < 200; i++) {
      List<Integer> outs = resolver.resolve(forceAtSecond, 2, AVERAGE_HOME_TO_FIRST_SEC, random);
      assertEquals(List.of(1), outs);
    }
  }

  @Test
  @DisplayName("2아웃 미만이면 선행 주자를 먼저 잡고 병살을 시도한다(성공 [루, 1] / 실패 [루])")
  void withLessThanTwoOutsTheFielderGetsTheLeadRunnerFirstAndTriesForTwo() {
    Random random = new Random(18);
    Bases runnerOnFirst = bases(true, false, false);
    boolean sawDoublePlay = false;
    boolean sawFieldersChoice = false;
    for (int i = 0; i < 500; i++) {
      List<Integer> outs = resolver.resolve(runnerOnFirst, 0, FAST_HOME_TO_FIRST_SEC, random);
      assertEquals(2, outs.getFirst());
      sawDoublePlay |= outs.equals(List.of(2, 1));
      sawFieldersChoice |= outs.equals(List.of(2));
    }
    assertTrue(sawDoublePlay);
    assertTrue(sawFieldersChoice);

    // 선행 주자 판단: 1,2루 -> 3루, 만루 -> 홈
    Bases firstAndSecond = bases(true, true, false);
    Bases loaded = bases(true, true, true);
    int leadBaseWithRunnersOnFirstAndSecond =
        resolver.resolve(firstAndSecond, 1, FAST_HOME_TO_FIRST_SEC, random).getFirst();
    int leadBaseWithBasesLoaded =
        resolver.resolve(loaded, 0, FAST_HOME_TO_FIRST_SEC, random).getFirst();
    assertEquals(3, leadBaseWithRunnersOnFirstAndSecond);
    assertEquals(GroundBallResolver.HOME_PLATE, leadBaseWithBasesLoaded);
  }


  @Test
  @DisplayName("병살 실퍠 (야수선택): 선행 주자만 2루에서 아웃, 타자는 1루에 세이프로 남는다")
  void groundOutMovesForcedRunnersAndRemovesThoseThrownOUt() {
    for (int seed = 0; seed < 1000; seed++) {
      GameService service = TestGameServices.create(new Random(seed));
      service.startGame();
      for (int i = 0; i < 80 && !service.getState().isGameOver(); i++) {
        GameState state = service.getState();
        boolean runnerOnFirstOnly = state.getBases().isFirst() && !state.getBases().isThird();
        int outsBefore = state.getOuts();
        PitchResult result = service.throwPitch();

        // 아웃이 늘었다면 같은 이닝 안에서 처리된 것
        boolean sameHalfInning = state.getOuts() > outsBefore;
        boolean isTargetSituation = result.outcome() == HitOutcome.GROUND_OUT
            && runnerOnFirstOnly && outsBefore == 0 && sameHalfInning;
        if (!isTargetSituation) continue;

        Bases after = result.state().getBases();
        if (result.forceOutBases().equals(List.of(2))) {
          assertTrue(after.isFirst());
          assertFalse(after.isSecond());
          assertEquals(1, result.state().getOuts());
          return;
        }
      }
    }
  }
}