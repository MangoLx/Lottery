import type { CSSProperties } from 'react';
import theme from '../theme.module.css';
import styles from './style.module.css';

export interface HeaderText { prizeName: string; prizeItem: string; line: string; nextLine: string }

/** 抽奖画面顶部：左上角是 Logo 与抽奖名称，中间是当前项。 */
export function RoundHeader({ title, logo, text }: { title: string; logo?: string | null; text: HeaderText }) {
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        {logo && <img src={logo} alt="Logo" />}
        <span>{title}</span>
      </div>
      {text.prizeItem && <div className={`${theme.chip} ${styles.item}`}>{text.prizeItem}</div>}
      <h1 className={`${theme.goldText} ${styles.prize}`} style={{ '--len': [...text.prizeName].length } as CSSProperties}>{text.prizeName}</h1>
      <div className={styles.lines}>
        <span>{text.line}</span>
        <span>{text.nextLine}</span>
      </div>
    </header>
  );
}
