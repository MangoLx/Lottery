import type { AppData, DrawRecord } from './types';

/** 奖项还在就用当前名称，已删除则用抽奖当时的名称。 */
export function prizeLabel(data: AppData, record: DrawRecord): string {
  return data.prizes.find((p) => p.id === record.prizeId)?.name ?? record.prizeName;
}

export interface WinnerGroup { prizeId: string; prizeName: string; names: string[] }

/** 按奖项分组的有效中奖人：大奖在前，其后是加抽项，已删除的奖项排最后。 */
export function winnerGroups(data: AppData): WinnerGroup[] {
  const original = data.prizes.filter((p) => !p.extra).reverse(); // 越靠后的奖越大
  const extras = data.prizes.filter((p) => p.extra); // 加抽项按追加顺序排在下面
  const current = [...original, ...extras].map((p) => p.id);
  const deleted = [...new Set(data.records.map((r) => r.prizeId))].filter((id) => !current.includes(id));
  return [...current, ...deleted].flatMap((prizeId) => {
    const records = data.records.filter((r) => r.prizeId === prizeId);
    const names = records.flatMap((r) => r.winners).filter((w) => w.status === 'valid').map((w) => w.name);
    return names.length ? [{ prizeId, prizeName: prizeLabel(data, records[0]), names }] : [];
  });
}
