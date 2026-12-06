import { useState } from 'react';
import { copyRoster } from '../../../domain/activities';
import type { Roster } from '../../../domain/types';
import { readRosterFile } from '../../../excel/readRosterFile';
import styles from './style.module.css';

const countIn = (roster: Roster, groupId: string) => roster.people.filter((p) => p.groupId === groupId).length;
const enabledTotal = (roster: Roster) => roster.groups.filter((g) => g.enabled).reduce((sum, g) => sum + countIn(roster, g.id), 0);

interface Props {
  roster: Roster | null;
  /** 可以复制名单的其他抽奖内容 */
  sources: { id: string; name: string; roster: Roster }[];
  onConfirm: (roster: Roster, onSaved: () => void) => void;
  /** 有一份选好但还没确认的名单 */
  onPendingChange: (pending: boolean) => void;
}

export function RosterImport({ roster, sources, onConfirm, onPendingChange }: Props) {
  const [preview, setPreview] = useState<{ roster: Roster; warnings: string[] } | null>(null);
  const [error, setError] = useState('');

  // 和预览在同一次渲染里告诉父级，避免出现“预览已显示、开始按钮还能点”的空档
  function show(next: { roster: Roster; warnings: string[] } | null) {
    setPreview(next);
    onPendingChange(next !== null);
  }

  async function read(file: File) {
    const result = readRosterFile(await file.arrayBuffer());
    setError(result.ok ? '' : result.error);
    show(result.ok ? result : null);
  }

  const patchGroup = (id: string, patch: { label?: string; enabled?: boolean }) =>
    setPreview((p) => p && { ...p, roster: { ...p.roster, groups: p.roster.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) } });

  function confirm() {
    const next = preview!.roster;
    const groups = next.groups.map((g) => ({ ...g, label: g.label.trim() || g.header }));
    onConfirm({ ...next, groups }, () => show(null));
  }

  return (
    <section className={styles.section}>
      <h2>人员名单</h2>
      {roster ? (
        <div className={styles.current}>
          <strong>当前名单：共 {enabledTotal(roster)} 人</strong>
          {roster.groups.map((g) => (
            <span key={g.id} className={g.enabled ? '' : styles.off}>
              {g.label} {countIn(roster, g.id)} 人{g.enabled ? '' : '（不参与）'}
            </span>
          ))}
        </div>
      ) : (
        <p>还没有名单。第一行写分组名称，下面是姓名，一列一组。</p>
      )}
      <label className={styles.file}>
        选择名单文件
        <input
          type="file"
          accept=".xls,.xlsx"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void read(file);
          }}
        />
      </label>
      {sources.length > 0 && (
        <label className={styles.file}>
          从其他抽奖内容复制
          <select
            value=""
            onChange={(e) => {
              const source = sources.find((s) => s.id === e.target.value);
              if (!source) return;
              setError('');
              show({ roster: copyRoster(source.roster), warnings: [] });
            }}
          >
            <option value="">请选择</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {preview && (
        <div className={styles.preview}>
          <strong>导入结果：共 {enabledTotal(preview.roster)} 人</strong>
          {preview.roster.groups.map((g) => (
            <div key={g.id} className={styles.group}>
              <input type="checkbox" aria-label={`启用 ${g.header}`} checked={g.enabled} onChange={(e) => patchGroup(g.id, { enabled: e.target.checked })} />
              <span>{g.header} {countIn(preview.roster, g.id)} 人</span>
              <input className={styles.rename} aria-label={`${g.header} 的组名`} value={g.label} onChange={(e) => patchGroup(g.id, { label: e.target.value })} />
            </div>
          ))}
          {preview.warnings.map((w) => (
            <p key={w} className={styles.warning}>{w}</p>
          ))}
          <div className={styles.actions}>
            <button type="button" onClick={confirm} disabled={!enabledTotal(preview.roster)}>确认导入</button>
            <button type="button" onClick={() => show(null)}>放弃本次导入</button>
          </div>
        </div>
      )}
    </section>
  );
}
