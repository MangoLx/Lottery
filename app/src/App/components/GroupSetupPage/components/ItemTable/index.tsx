import type { GroupItem } from '../../../../../domain/types';
import { useRowDrag } from '../../../../shared/rowOrder';
import styles from './style.module.css';

export function ItemTable({ items, onChange }: { items: GroupItem[]; onChange: (next: GroupItem[]) => void }) {
  const drag = useRowDrag(items, onChange);
  const patch = (id: string, value: Partial<GroupItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...value } : i)));

  function add() {
    const item: GroupItem = { id: `i-${Date.now()}-${items.length}`, name: '', note: '', count: 1 };
    const restLast = items.at(-1)?.count === 'rest';
    onChange(restLast ? [...items.slice(0, -1), item, items.at(-1)!] : [...items, item]);
  }

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr><th /><th>名称（组名或奖级）</th><th>说明</th><th>人数</th><th /><th /></tr>
        </thead>
        <tbody>
          {items.map((item, i) => {
            const rest = item.count === 'rest';
            return (
              <tr key={item.id} {...drag.row(i)}>
                <td><span className={styles.handle} aria-label={`拖动第${i + 1}行`} title="按住拖动调整顺序" {...drag.handle(i)}>⠿</span></td>
                <td><input aria-label={`第${i + 1}行名称`} value={item.name} onChange={(e) => patch(item.id, { name: e.target.value })} /></td>
                <td><input aria-label={`第${i + 1}行说明`} value={item.note} placeholder="选填，如游戏名" onChange={(e) => patch(item.id, { note: e.target.value })} /></td>
                <td>
                  <input
                    className={styles.number} type="number" min={1} aria-label={`第${i + 1}行人数`} disabled={rest}
                    value={rest || Number.isNaN(item.count) ? '' : item.count}
                    onChange={(e) => patch(item.id, { count: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
                  />
                </td>
                <td>
                  {(rest || i === items.length - 1) && (
                    <label className={styles.rest}>
                      <input type="checkbox" aria-label={`第${i + 1}行剩余全部`} checked={rest} onChange={(e) => patch(item.id, { count: e.target.checked ? 'rest' : Number.NaN })} />
                      剩余全部
                    </label>
                  )}
                </td>
                <td className={styles.actions}>
                  <button type="button" aria-label={`删除第${i + 1}行`} onClick={() => onChange(items.filter((x) => x.id !== item.id))}>删除</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className={styles.add} onClick={add}>新增一项</button>
    </div>
  );
}
