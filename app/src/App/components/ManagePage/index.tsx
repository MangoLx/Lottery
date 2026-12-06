import { useState } from 'react';
import { statusText } from '../../../domain/activities';
import { activeRecords, participants } from '../../../domain/progress';
import type { Activity, Library } from '../../../domain/types';
import { Backdrop } from '../../shared/Backdrop';
import { ConfirmDialog } from '../../shared/ConfirmDialog';
import page from '../../shared/page.module.css';
import theme from '../../shared/theme.module.css';
import { CreateDialog, TYPE_NAMES } from './components/CreateDialog';
import { Medal } from './components/Medal';
import styles from './style.module.css';

interface Props {
  library: Library;
  error?: string;
  onHome: () => void;
  onCreate: (type: Activity['type'], name: string) => void;
  onEnter: (id: string) => void;
  onSetup: (id: string) => void;
  onCopy: (id: string) => void;
  onClear: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ManagePage({ library, error, onHome, onCreate, onEnter, onSetup, onCopy, onClear, onDelete }: Props) {
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState<{ message: string; run: () => void } | null>(null);

  function askClear(a: Activity) {
    const extras = (a.type === 'prize' ? a.prizes : a.items).filter((r) => r.extra).map((r) => `“${r.name}”`);
    const note = extras.length ? `加抽的${extras.join('、')}会一并移除。` : '';
    setConfirm({ message: `确定清空“${a.name}”的 ${activeRecords(a.records).length} 条抽奖记录？清空后无法找回。${note}`, run: () => onClear(a.id) });
  }
  const askDelete = (a: Activity) => {
    const count = activeRecords(a.records).length;
    setConfirm({ message: `确定删除“${a.name}”？${count ? `包含 ${count} 条抽奖记录，` : ''}删除后无法找回。`, run: () => onDelete(a.id) });
  };

  return (
    <main className={`${page.page} ${styles.manage}`}>
      <Backdrop />
      <div className={styles.head}>
        <h1>抽奖管理</h1>
        <div className={page.row}>
          <button type="button" className={page.secondary} onClick={onHome}>返回主页</button>
          <button type="button" className={page.primary} onClick={() => setCreating(true)}>新建抽奖</button>
        </div>
      </div>
      {error && <p className={page.error}>{error}</p>}
      {library.activities.length === 0 ? (
        <p className={styles.empty}>还没有抽奖内容，点“新建抽奖”开始。</p>
      ) : (
        <div className={styles.grid}>
          {library.activities.map((a) => (
            <article key={a.id} className={`${theme.panel} ${styles.card}`} aria-label={a.name}>
              <div className={styles.kind}>{TYPE_NAMES[a.type]}</div>
              <Medal text={a.type === 'prize' ? '奖' : '组'} />
              <h3>{a.name}</h3>
              <div className={styles.meta}>
                <span>{a.roster ? `${participants(a.roster).length} 人参与` : '未导入名单'}</span>
                <span>{statusText(a)}</span>
              </div>
              <button type="button" className={`${theme.solid} ${styles.enter}`} onClick={() => onEnter(a.id)}>进入</button>
              <div className={styles.ops}>
                <button type="button" onClick={() => onSetup(a.id)}>设置</button>
                <button type="button" onClick={() => onCopy(a.id)}>复制</button>
                {activeRecords(a.records).length > 0 && <button type="button" className={styles.danger} onClick={() => askClear(a)}>清空记录</button>}
                <button type="button" className={styles.danger} onClick={() => askDelete(a)}>删除</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {creating && <CreateDialog onCancel={() => setCreating(false)} onCreate={(type, name) => { setCreating(false); onCreate(type, name); }} />}
      {confirm && <ConfirmDialog messages={[confirm.message]} onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); confirm.run(); }} />}
    </main>
  );
}
