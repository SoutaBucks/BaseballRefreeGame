package com.baseballrefree.game;

import com.baseballrefree.pitch.PitchSimulator;
import com.baseballrefree.player.PlayerGenerator;
import com.baseballrefree.strikezone.StrikeZoneCalculator;

import java.util.Random;

// 테스트용 GameService 조립 도우미: 스프링 없이 시드 고정 Random으로 컴포넌트를 직접 엮는다
public class TestGameServices {
  private TestGameServices() {}

  // 반환값 -> 실제 Component로 조립된 GameService
  static GameService create(Random random) {
    ThrowOutResolver throwOutResolver = new ThrowOutResolver();
    return new GameService(random, new PitchSimulator(), new StrikeZoneCalculator(), new PlayerGenerator(),
        new HitOutcomeResolver(), throwOutResolver, new GroundBallResolver(throwOutResolver),
        new BaseAdvancer(), new JudgmentProcessor(), new InningManager());
  }
}
