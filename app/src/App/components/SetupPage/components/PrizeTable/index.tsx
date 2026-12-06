import type { Prize } from '../../../../../domain/types';
import { useRowDrag } from '../../../../shared/rowOrder';
import styles from './style.module.css';

const TEXT = [['name', '奖项名'], ['item', '奖品']] as const;
const NUMBERS = [['total', '名额'], ['perRound', '每轮人数']] as const;

export function PrizeTable({ prizes, onChange }: { prizes: Prize[]; onChange: (next: Prize[]) => void }) {
  const drag = useRowDrag(prizes, onChange);
  const patch = (id: string, value: Partial<Prize>) => onChange(prizes.map((p) => (p.id === id ? { ...p, ...value } : p)));
  const add = () => onChange([...prizes, { id: `p-${Date.now()}-${prizes.length}`, name: '', item: '', total: 1, perRound: 1 }]);

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th />
            {[...TEXT, ...NUMBERS].map(([key, title]) => <th key={key}>{title}</th>)}
            <th />
          </tr>
        </thead>
        <tbody>
          {prizes.map((prize, i) => (
            <tr key={prize.id} {...drag.row(i)}>
              <td><span className={styles.handle} aria-label={`拖动第${i + 1}行`} title="按住拖动调整顺序" {...drag.handle(i)}>⠿</span></td>
              {TEXT.map(([key, title]) => (
                <td key={key}>
                  <input aria-label={`第${i + 1}行${title}`} value={prize[key]} placeholder={key === 'item' ? '选填' : ''} onChange={(e) => patch(prize.id, { [key]: e.target.value })} />
                </td>
              ))}
              {NUMBERS.map(([key, title]) => (
                <td key={key}>
                  <input
                    className={styles.number}
                    type="number"
                    min={1}
                    max={key === 'perRound' ? 5 : undefined}
                    aria-label={`第${i + 1}行${title}`}
                    value={Number.isNaN(prize[key]) ? '' : prize[key]}
                    onChange={(e) => patch(prize.id, { [key]: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
                  />
                </td>
              ))}
              <td className={styles.actions}>
                <button type="button" aria-label={`删除第${i + 1}行`} onClick={() => onChange(prizes.filter((p) => p.id !== prize.id))}>删除</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className={styles.add} onClick={add}>新增奖项</button>
    </div>
  );
}
