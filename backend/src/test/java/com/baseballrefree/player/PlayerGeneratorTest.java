package com.baseballrefree.player;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import java.util.Random;
import static org.junit.jupiter.api.Assertions.*;

class PlayerGeneratorTest {
  private final PlayerGenerator generator = new PlayerGenerator();

  private static final double MIN_HEIGHT_CM = 160.0;
  private static final double MAX_HEIGHT_CM = 185.0;
  private static final double MIN_AVERAGE = 0.200;
  private static final double MAX_AVERAGE = 0.310;

  @Test
  @DisplayName("생성된 타자 신장, 타율이 허용 범위 안이고 이름이 있어야 한다")
  void generatesBatterWithinExpectedRanges() {
    Batter batter = generator.generateBatter(new Random(59));

    assertTrue(batter.heightCm() >= MIN_HEIGHT_CM && batter.heightCm() <= MAX_HEIGHT_CM);
    assertTrue(batter.battingAverage() >= MIN_AVERAGE && batter.battingAverage() <= MAX_AVERAGE);
    assertNotNull(batter.name());
  }

  @Test
  @DisplayName("생성된 투수는 이름을 가진다")
  void generatesPitcherWithName() {
    Pitcher pitcher = generator.generatePitcher(new Random(93));
    assertNotNull(pitcher.name());
  }
}