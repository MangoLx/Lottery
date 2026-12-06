import { useState } from 'react';
import { appendItem, appendPrize, POOL_EMPTY, poolLeft } from '../../../../../domain/append';
import type { Activity, Result } from '../../../../../domain/types';
import { ConfirmDialog } from '../../../../shared/ConfirmDialog';
import page from '../../../../shared/page.module.css';

export type Apply = (current: Activity) => Result<{ activity: Activity }>;

export function AppendForm({ activity, onAppend }: { activity: Activity; onAppend: (apply: Apply) => Result<{ activity: Activity }> }) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [count, setCount] = useState('1');
  const [perRound, setPerRound] = useState('1');
  const [rest, setRest] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Apply | null>(null);
  const prize = activity.type === 'prize';
  const empty = poolLeft(activity) === 0;

  const apply: Apply = (current) =>
    current.type === 'prize'
      ? appendPrize(current, { name, item: note, total: Number(count), perRound: Number(perRound) })
      : appendItem(current, { name, note, count: rest ? 'rest' : Number(count) });

  function ask() {
    const result = apply(activity); // 先试一遍，填写有误直接提示
    setError(result.ok ? '' : result.error);
    if (result.ok) setPending(() => apply);
  }

  function confirm() {
    const result = onAppend(pending!);
    setPending(null);
    setError(result.ok ? '' : result.error);
    if (result.ok) {
      setName('');
      setNote('');
    }
  }

  return (
    <section className={page.section}>
      <h2>加抽一项</h2>
      <p className={page.hint}>已开始的抽奖只能在末尾追加，已有的名单和规则不能改。</p>
      <div className={page.row}>
        <label>{prize ? '奖项名' : '名称'} <input className={page.text} aria-label={prize ? '加抽奖项名' : '加抽名称'} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>{prize ? '奖品' : '说明'} <input className={page.text} aria-label={prize ? '加抽奖品' : '加抽说明'} value={note} placeholder="选填" onChange={(e) => setNote(e.target.value)} /></label>
      </div>
      <div className={page.row}>
        <label>{prize ? '名额' : '人数'} <input className={page.text} type="number" min={1} disabled={rest} aria-label={prize ? '加抽名额' : '加抽人数'} value={rest ? '' : count} onChange={(e) => setCount(e.target.value)} /></label>
        {prize ? (
          <label>每轮人数 <input className={page.text} type="number" min={1} max={5} aria-label="加抽每轮人数" value={perRound} onChange={(e) => setPerRound(e.target.value)} /></label>
        ) : (
          <label><input type="checkbox" aria-label="加抽剩余全部" checked={rest} onChange={(e) => setRest(e.target.checked)} /> 剩余全部</label>
        )}
        <button type="button" className={page.secondary} disabled={empty} onClick={ask}>加抽</button>
      </div>
      {empty && <p className={page.warning}>{POOL_EMPTY}</p>}
      {error && <p className={page.error}>{error}</p>}
      {pending && (
        <ConfirmDialog messages={[`确定加抽“${name.trim()}”？加抽后不能单独删除或修改。`]} onCancel={() => setPending(null)} onConfirm={confirm} />
      )}
    </section>
  );
}
