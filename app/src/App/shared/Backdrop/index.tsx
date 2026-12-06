import styles from './style.module.css';

const RINGS: [radius: number, opacity: number, dash?: string][] = [[120, .55], [150, .22, '2 7'], [190, .38], [235, .16, '1 10'], [285, .22]];
const TICKS = Array.from({ length: 72 }, (_, i) => {
  const angle = (i * Math.PI) / 36;
  const outer = i % 6 ? 204 : 216;
  return `M${300 + Math.cos(angle) * 197} ${300 + Math.sin(angle) * 197}L${300 + Math.cos(angle) * outer} ${300 + Math.sin(angle) * outer}`;
}).join('');
// 固定的伪随机位置，渲染结果稳定
const STARS = Array.from({ length: 30 }, (_, i) => ({ left: (i * 37.7) % 100, top: (i * 61.3 + 7) % 100, size: 7 + ((i * 5) % 11), delay: (i * 0.73) % 4 }));

/** 同心金环与闪烁星光。large 用于主页，其他页面在顶部半隐。 */
export function Backdrop({ large = false }: { large?: boolean }) {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <svg className={large ? styles.large : styles.crown} viewBox="0 0 600 600" fill="none" stroke="#ffd98a">
        {RINGS.map(([radius, opacity, dash]) => <circle key={radius} cx="300" cy="300" r={radius} strokeOpacity={opacity} strokeDasharray={dash} />)}
        <path d={TICKS} strokeOpacity=".28" />
      </svg>
      {STARS.map((star, i) => (
        <i key={i} className={styles.star} style={{ left: `${star.left}%`, top: `${star.top}%`, width: star.size, height: star.size, animationDelay: `${star.delay}s` }} />
      ))}
    </div>
  );
}
