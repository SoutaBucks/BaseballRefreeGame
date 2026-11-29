function DotsRow({ label, count, filled, colorClass, testId }) {
  return (
    <div className={`dots-row ${colorClass}`} data-testid={testId}>
      <span className="dots-label">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="dot" data-filled={String(i < filled)} />
      ))}
    </div>
  );
}

export default function CountDisplay({ balls, strikes, outs }) {
  return (
    <div className="count">
      <DotsRow label="B" count={3} filled={balls} colorClass="dot-ball" testId="ball-dots" />
      <DotsRow label="S" count={2} filled={strikes} colorClass="dot-strike" testId="strike-dots" />
      <DotsRow label="O" count={2} filled={outs} colorClass="dot-out" testId="out-dots" />
    </div>
  );
}
