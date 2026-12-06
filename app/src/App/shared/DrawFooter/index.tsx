import type { ReactNode } from 'react';
import styles from './style.module.css';

interface Props {
  label: string;
  disabled: boolean;
  error: string;
  onMain: () => void;
  /** 转动、写盘、揭晓期间不能离开 */
  canLeave: boolean;
  onSetup: () => void;
  onBack: () => void;
  extra?: ReactNode;
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
}

export function DrawFooter({ label, disabled, error, onMain, canLeave, onSetup, onBack, extra }: Props) {
  return (
    <footer className={styles.footer}>
      {error && <p className={styles.error}>{error}</p>}
      <button type="button" className={styles.main} disabled={disabled} onClick={(e) => { e.currentTarget.blur(); onMain(); }}>
        {label}
      </button>
      <div className={styles.tools}>
        <span>空格键：开始 / 停 / 下一步</span>
        {extra}
        <button type="button" onClick={(e) => { e.currentTarget.blur(); toggleFullscreen(); }}>全屏</button>
        <button type="button" disabled={!canLeave} onClick={onSetup}>设置</button>
        <button type="button" disabled={!canLeave} onClick={onBack}>返回管理</button>
      </div>
    </footer>
  );
}
