import { activeRecords, participants } from '../../../domain/progress';
import type { Activity } from '../../../domain/types';
import { Backdrop } from '../../shared/Backdrop';
import page from '../../shared/page.module.css';
import { AppendForm, type Apply } from './components/AppendForm';

interface Props {
  activity: Activity;
  onAppend: (apply: Apply) => ReturnType<Apply>;
  onBack: () => void;
}

export function LockedPage({ activity, onAppend, onBack }: Props) {
  const drawn = (id: string) => activeRecords(activity.records).filter((r) => r.prizeId === id).reduce((n, r) => n + r.winners.length, 0);
  return (
    <main className={page.page}>
      <Backdrop />
      <h1>{activity.name} · 设置（已开始，只读）</h1>
      <section className={page.section}>
      <p>参与人数 {activity.roster ? participants(activity.roster).length : 0} 人</p>
      <table className={page.list}>
        <thead>
          {activity.type === 'prize'
            ? <tr><th>奖项</th><th>奖品</th><th>名额</th><th>每轮</th><th>已抽</th></tr>
            : <tr><th>名称</th><th>说明</th><th>人数</th><th>已抽</th></tr>}
        </thead>
        <tbody>
          {activity.type === 'prize'
            ? activity.prizes.map((p) => (
                <tr key={p.id}><td>{p.name}</td><td>{p.item}</td><td>{p.total}</td><td>{p.perRound}</td><td>{drawn(p.id)}</td></tr>
              ))
            : activity.items.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td>{i.note}</td><td>{i.count === 'rest' ? '剩余全部' : i.count}</td><td>{drawn(i.id)}</td></tr>
              ))}
        </tbody>
      </table>
      </section>
      <AppendForm activity={activity} onAppend={onAppend} />
      <div className={page.row}>
        <button type="button" className={page.secondary} onClick={onBack}>返回管理</button>
      </div>
    </main>
  );
}
