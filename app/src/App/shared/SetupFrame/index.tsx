import { useState, type ReactNode } from 'react';
import { copyRoster } from '../../../domain/activities';
import { participants } from '../../../domain/progress';
import type { Activity, Result, Roster } from '../../../domain/types';
import { ConfirmDialog } from '../ConfirmDialog';
import { Backdrop } from '../Backdrop';
import page from '../page.module.css';
import { RosterImport } from '../RosterImport';

export interface RosterSource { id: string; name: string; roster: Roster }

interface Props<T extends Activity> {
  activity: T;
  sources: RosterSource[];
  onSave: (next: Activity) => Result<object>;
  onStart: () => void;
  onBack: () => void;
  /** 规则部分的校验与编辑区 */
  check: (draft: T, participantCount: number) => { errors: string[]; warnings: string[] };
  rulesTitle: string;
  hint: string;
  renderRules: (draft: T, change: (next: T) => void) => ReactNode;
}

/** 两种抽奖的设置页：名称、名单、规则草稿、保存与开始。 */
export function SetupFrame<T extends Activity>(props: Props<T>) {
  const { activity, sources, onSave, onStart, onBack, check, rulesTitle, hint, renderRules } = props;
  const [draft, setDraft] = useState(activity);
  const [importPending, setImportPending] = useState(false);
  const [failure, setFailure] = useState('');
  const [leaving, setLeaving] = useState(false);

  const dirty = JSON.stringify([draft.name, rules(draft)]) !== JSON.stringify([activity.name, rules(activity)]);
  const count = activity.roster ? participants(activity.roster).length : 0;
  const nameError = draft.name.trim() ? [] : ['请填写抽奖名称'];
  const fieldErrors = [...nameError, ...check(draft, Number.POSITIVE_INFINITY).errors];
  const checked = check(draft, count);
  const blockers = activity.roster ? [...nameError, ...checked.errors] : ['请先导入名单', ...fieldErrors];

  function save(next: Activity, onSaved?: () => void) {
    const result = onSave(next);
    setFailure(result.ok ? '' : result.error);
    if (result.ok) onSaved?.();
  }

  return (
    <main className={page.page}>
      <Backdrop />
      <h1>{activity.name} · 设置</h1>
      <label className={page.row}>
        抽奖名称
        <input className={page.text} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>

      <RosterImport
        roster={activity.roster}
        sources={sources}
        onPendingChange={setImportPending}
        onConfirm={(roster, onSaved) => save({ ...activity, roster: copyRoster(roster) }, onSaved)}
      />

      <section className={page.section}>
        <h2>{rulesTitle}</h2>
        <p className={page.hint}>{hint}</p>
        {renderRules(draft, setDraft)}
        <div className={page.row}>
          <button type="button" className={page.secondary} disabled={!dirty || fieldErrors.length > 0}
            onClick={() => save({ ...draft, name: draft.name.trim(), roster: activity.roster })}>
            保存设置
          </button>
          {dirty && <button type="button" className={page.secondary} onClick={() => setDraft(activity)}>撤销修改</button>}
        </div>
      </section>

      <div className={page.messages}>
        {failure && <p className={page.error}>{failure}</p>}
        {blockers.map((message) => <p key={message} className={page.error}>{message}</p>)}
        {activity.roster && checked.warnings.map((message) => <p key={message} className={page.warning}>{message}</p>)}
        {dirty && <p className={page.warning}>请先保存设置</p>}
        {importPending && <p className={page.warning}>请先确认导入或放弃本次导入</p>}
      </div>

      <div className={page.row}>
        <button type="button" className={page.primary} disabled={dirty || importPending || blockers.length > 0} onClick={onStart}>开始抽奖</button>
        <button type="button" className={page.secondary} onClick={() => (dirty || importPending ? setLeaving(true) : onBack())}>返回管理</button>
      </div>

      {leaving && <ConfirmDialog messages={['有未保存的修改，确定离开？']} onCancel={() => setLeaving(false)} onConfirm={onBack} />}
    </main>
  );
}

const rules = (a: Activity) => (a.type === 'prize' ? a.prizes : a.items);
