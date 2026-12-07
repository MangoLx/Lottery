import { useState, type CSSProperties } from 'react';
import type { Appearance, Result } from '../../../domain/types';
import { Backdrop } from '../../shared/Backdrop';
import theme from '../../shared/theme.module.css';
import { AppearanceDialog } from './components/AppearanceDialog';
import styles from './style.module.css';

interface Props {
  appearance: Appearance;
  onManage: () => void;
  onHelp: () => void;
  onAppearance: (next: Appearance) => Result<object>;
}

export function HomePage({ appearance, onManage, onHelp, onAppearance }: Props) {
  const [editing, setEditing] = useState(false);
  const { title, tagline, subtitle, logo } = appearance;
  return (
    <main className={styles.home}>
      <Backdrop large />
      <div className={styles.hero}>
        {logo && <img className={styles.logo} src={logo} alt="Logo" />}
        {tagline && <div className={`${theme.chip} ${styles.tagline}`}>{tagline}</div>}
        <h1 className={`${theme.goldText} ${styles.title}`} style={{ '--len': [...title].length } as CSSProperties}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        <nav className={styles.menu}>
          <button type="button" className={`${theme.solid} ${styles.button}`} onClick={onManage}>开始抽奖</button>
          <button type="button" className={`${theme.ghost} ${styles.button}`} onClick={onHelp}>使用说明</button>
        </nav>
      </div>
      <button type="button" className={styles.setting} onClick={() => setEditing(true)}>外观设置</button>
      {editing && <AppearanceDialog appearance={appearance} onSave={onAppearance} onClose={() => setEditing(false)} />}
    </main>
  );
}
