package com.baseballrefree.game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

class HitOutcomeResolverTest {

  private final HitOutcomeResolver resolver = new HitOutcomeResolver();

  // 안타 여부를 판단하는 도우미
  private boolean isHit(HitOutcome outcome) {
    return outcome == HitOutcome.SINGLE || outcome == HitOutcome.DOUBLE
        || outcome == HitOutcome.TRIPLE || outcome == HitOutcome.HOMERUN;
  }

  @Test
  @DisplayName("타율 0.300인 경우 많이 시행하면 안타 비율이 0.3 근처로 수렴해야 한다")
  void higherBattingAverageProducesMoreHitsOverManyTrials() {
    Random random = new Random(15);
    int trials = 1000;
    int hits = 0;
    for (int i = 0; i < trials; i++) {
      HitOutcome outcome = resolver.resolve(0.300, random);
      if (isHit(outcome))
        hits++;
    }
    double hitRates = hits / (double) trials;
    assertEquals(0.3, hitRates, 0.03);
  }

  @Test
  @DisplayName("타율이 0이면 안타가 절대로 나오지 않는다")
  void zeroAverageNeverProducesHit() {
    Random random = new Random(10);
    int hits = 0;
    for(int i = 0; i < 1000; i++) {
      HitOutcome outcome = resolver.resolve(0.000, random);
      assertFalse(isHit(outcome));
    }
  }
}