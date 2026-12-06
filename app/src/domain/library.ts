import { DEFAULT_PRIZES, normalizeOrder } from './prizes';
import type { AppData, Library, PrizeActivity } from './types';

export const emptyLibrary = (): Library => ({ version: 2, rev: 0, activities: [], openId: null });

/** 第一、二版只有一份名单和一套奖项：原样变成一个奖项抽奖内容。 */
export function migrateLegacy(data: AppData): Library {
  const { rev, title, roster, records } = data;
  const prizes = normalizeOrder(data.prizes);
  const customised = JSON.stringify(prizes) !== JSON.stringify(DEFAULT_PRIZES);
  const activities: PrizeActivity[] = roster || records.length || customised
    ? [{ id: 'legacy', type: 'prize', name: title, createdAt: records[0]?.drawnAt ?? '', roster, prizes, records }]
    : [];
  return { version: 2, rev, activities, openId: null };
}

/** 奖项抽奖内容还原成 AppData，复用现有的规则和抽奖页。 */
export const toAppData = (a: PrizeActivity, rev: number): AppData => ({
  version: 1, rev, title: a.name, roster: a.roster, prizes: a.prizes, records: a.records,
});

export const fromAppData = (a: PrizeActivity, data: AppData): PrizeActivity => ({
  ...a, name: data.title, roster: data.roster, prizes: data.prizes, records: data.records,
});
