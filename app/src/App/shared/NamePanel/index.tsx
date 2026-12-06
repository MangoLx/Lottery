import type { ReactNode } from 'react';
import styles from './style.module.css';

interface Props {
  title: string;
  groups: { id: string; name: string; names: string[] }[];
  error: string;
  onExport: () => void;
  onClose: () => void;
  /** 放在导出按钮上方的附加操作 */
  children?: ReactNode;
}

/** 抽奖画面右侧的名单抽屉。 */
export function NamePanel({ title, groups, error, onExport, onClose, children }: Props) {
  return (
    <div className={styles.mask} onClick={onClose}>
      <aside className={styles.panel} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <h2>{title}</h2>
          <button type="button" onClick={onClose}>关闭</button>
        </div>
        <div className={styles.list}>
          {groups.map((group) => (
            <section key={group.id}>
              <h3>{group.name}<span>{group.names.length} 人</span></h3>
              <ul>
                {group.names.map((name) => <li key={name}>{name}</li>)}
              </ul>
            </section>
          ))}
        </div>
        {error && <p className={styles.error}>{error}</p>}
        {children}
        <button type="button" className={styles.export} onClick={onExport}>导出 Excel</button>
      </aside>
    </div>
  );
}
