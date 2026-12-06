import { groupResults } from '../../../../../domain/groups';
import type { GroupActivity } from '../../../../../domain/types';
import { fitName } from '../../../../shared/fitName';
import { useSize } from '../../../../shared/useSize';
import { CARD_GAP, cardHeight, fitOverview, GAP, PAD, TITLE_H } from './fitOverview';
import styles from './style.module.css';

/** 各组并排的结果总览；只显示姓名。 */
export function GroupOverview({ activity, error, onExport }: { activity: GroupActivity; error: string; onExport: () => void }) {
  const groups = groupResults(activity);
  const { ref, width, height } = useSize();
  const { columns, cardW } = fitOverview(groups.map((g) => g.names.length), width, height);
  const cardH = cardHeight(cardW);

  return (
    <section className={styles.overview} data-testid="overview">
      <div className={styles.head}>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); onExport(); }}>导出 Excel</button>
        {error && <span>{error}</span>}
      </div>
      <div ref={ref} className={styles.scroll} data-testid="overview-list">
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: GAP }}>
          {groups.map((group) => (
            <div key={group.id} className={styles.cell} style={{ padding: PAD }}>
              <div className={styles.title} style={{ height: TITLE_H }}>
                <h3>{group.name} · {group.names.length} 人</h3>
                {group.note && <small>{group.note}</small>}
              </div>
              <ul style={{ gap: CARD_GAP }}>
                {group.names.map((name) => (
                  <li key={name} style={{ width: cardW, height: cardH, fontSize: fitName(name, cardW, cardH * 0.52) }}>{name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
