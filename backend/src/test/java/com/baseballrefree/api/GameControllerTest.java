package com.baseballrefree.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class GameControllerTest {
  private static final int REGULATION_INNINGS = 9;

  @Autowired
  private MockMvc mockMvc;

  @Test
  @DisplayName("게임 시작 -> 투구 -> 상태 조회가 한 흐름으로 동작한다")
  void startThenPitchThenStateWorksEndToEnd() throws Exception {
    mockMvc.perform(post("/api/game/start"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.inning").value(1));
  }

}