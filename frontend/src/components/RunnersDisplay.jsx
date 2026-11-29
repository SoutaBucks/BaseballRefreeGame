export default function RunnersDisplay({ first, second, third }) {
  return (
    <div className="runners">
      <span className="base base-second" data-testid="base-second" data-occupied={String(second)} />
      <span className="base base-third" data-testid="base-third" data-occupied={String(third)} />
      <span className="base base-first" data-testid="base-first" data-occupied={String(first)} />
    </div>
  );
}
