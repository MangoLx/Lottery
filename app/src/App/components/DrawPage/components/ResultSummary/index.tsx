import { winnerGroups } from '../../../../../domain/winners';
import type { AppData } from '../../../../../domain/types';
import { useSize } from '../../../../shared/useSize';
import { COL_GAP, fitBoard, fitName, GAP, LABEL_W, labelSize, TIER_GAP } from './fitBoard';
import styles from './style.module.css';

export function ResultSummary({ data, error, onExport }: { data: AppData; error: string; onExport: () => void }) {
  const groups = winnerGroups(data);
  const { ref, width, height } = useSize();
  const { compact, tiers } = fitBoard(groups.map((g) => g.names.length), width, height);

  return (
    <section className={styles.summary}>
      <div className={styles.head}>
        <h2>中奖总表</h2>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); onExport(); }}>导出 Excel</button>
        {error && <span className={styles.error}>{error}</span>}
      </div>
      <div ref={ref} data-testid="board" className={styles.board}>
        <div className={compact ? styles.flow : styles.rows} style={{ rowGap: TIER_GAP, columnGap: COL_GAP }}>
          {groups.map((group, i) => {
            const { cardW, cardH, blockW } = tiers[i];
            return (
              <div key={group.prizeId} className={styles.tier} style={{ width: compact ? blockW : '100%' }}>
                <h3 style={{ width: LABEL_W, fontSize: labelSize(group.prizeName, cardH) }}>{group.prizeName}</h3>
                <ul style={{ gap: GAP }}>
                  {group.names.map((name) => (
                    <li key={name} style={{ width: cardW, height: cardH }}>
                      <strong style={{ fontSize: fitName(name, cardW, cardH * 0.42) }}>{name}</strong>
                      <small style={{ fontSize: Math.max(9, cardH * 0.22) }}>{group.prizeName}</small>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
