export function Stat({ icon: Icon, label, value, change, color }) {
  return (
    <article className={`stat ${color}`}>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{change}</small>
      </div>
      <i>
        <Icon size={21} />
      </i>
    </article>
  );
}
