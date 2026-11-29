import { TEAM_COLORS } from "../teamColors.js";

export default function Scoreboard({ inning, topOfInning, homeScore, awayScore }) {
  return (
    <div className="scoreboard">
      <div className="scoreboard-inning" data-testid="inning-indicator">
        {inning}{topOfInning ? "▲" : "▼"}
      </div>
      <div className="scoreboard-teams">
        <div className="scoreboard-row" style={{ backgroundColor: TEAM_COLORS.away }}>
          <span className="team-name">원정</span>
          <span className="team-score" data-testid="away-total">{awayScore}</span>
        </div>
        <div className="scoreboard-row" style={{ backgroundColor: TEAM_COLORS.home }}>
          <span className="team-name">홈</span>
          <span className="team-score" data-testid="home-total">{homeScore}</span>
        </div>
      </div>
    </div>
  );
}
