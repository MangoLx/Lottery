import styles from './style.module.css';

export function Medal({ text }: { text: string }) {
  return (
    <svg className={styles.medal} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="none" stroke="#ffd98a" strokeWidth="1.5" strokeDasharray="2 5" />
      <circle cx="50" cy="50" r="37" fill="#ffd36b" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#b9741a" strokeWidth="1.5" />
      <text x="50" y="63" textAnchor="middle" fontSize="36" fontWeight="900" fill="#8a0c17">{text}</text>
    </svg>
  );
}
