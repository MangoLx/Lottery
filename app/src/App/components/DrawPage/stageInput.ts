import { eligiblePool } from '../../../domain/progress';
import type { AppData, DrawRecord } from '../../../domain/types';
import { prizeLabel } from '../../../domain/winners';
import type { StagePerson } from '../../../stage/controller';

/** 舞台只需要姓名：对外画面不显示分组。 */
export function readyPool(data: AppData, records: DrawRecord[] = data.records): StagePerson[] {
  return data.roster ? eligiblePool(data.roster, records).map(({ name }) => ({ name })) : [];
}

/** 揭晓某条记录时球上的人：抽之前的奖池，并保证中奖人在其中（名单可能重新导入过）。 */
export function revealInput(data: AppData, record: DrawRecord) {
  const pool = readyPool(data, data.records.filter((r) => r.id !== record.id));
  const winners = record.winners.map(({ name }) => ({ name }));
  const present = new Set(pool.map((p) => p.name));
  return { pool: [...pool, ...winners.filter((w) => !present.has(w.name))], winners, prizeName: prizeLabel(data, record) };
}
