import { describe, expect, test } from 'vitest';
import { emptyLibrary, fromAppData, migrateLegacy, toAppData } from './library';
import { DEFAULT_PRIZES } from './prizes';
import { makeData, makeRecord } from './testData';

const legacy = { ...makeData(8, DEFAULT_PRIZES, [makeRecord(DEFAULT_PRIZES[0], ['测试员1'])]), rev: 7, title: '2027 年会' };

describe('library', () => {
  test('旧数据变成一个奖项抽奖内容，内容逐项保留', () => {
    const library = migrateLegacy(legacy);
    expect(library).toMatchObject({ version: 2, rev: 7, openId: null });
    expect(library.activities).toEqual([
      { id: 'legacy', type: 'prize', name: '2027 年会', createdAt: legacy.records[0].drawnAt, roster: legacy.roster, prizes: legacy.prizes, records: legacy.records },
    ]);
  });

  test('没有名单也没有记录的旧数据不产生内容', () => {
    expect(migrateLegacy({ ...legacy, title: '年会抽奖', roster: null, records: [], prizes: DEFAULT_PRIZES.map((p) => ({ ...p })) }).activities).toEqual([]);
    expect(emptyLibrary()).toEqual({ version: 2, rev: 0, activities: [], openId: null });
  });

  test('只改过奖项、还没导入名单的旧数据也保留', () => {
    const customised = DEFAULT_PRIZES.map((p, i) => (i === 0 ? { ...p, item: '蓝牙耳机' } : p));
    const library = migrateLegacy({ ...legacy, roster: null, records: [], prizes: customised });
    expect(library.activities).toHaveLength(1);
    expect(library.activities[0].type === 'prize' && library.activities[0].prizes).toEqual(customised);
  });

  test('旧数据的权重转成列表顺序', () => {
    const weighted = [...DEFAULT_PRIZES].reverse().map((p, i) => ({ ...p, weight: 4 - i }));
    const activity = migrateLegacy({ ...legacy, prizes: weighted }).activities[0];
    expect(activity.type === 'prize' && activity.prizes).toEqual(DEFAULT_PRIZES);
  });

  test('与现有 AppData 互转不丢字段', () => {
    const activity = migrateLegacy(legacy).activities[0];
    if (activity.type !== 'prize') throw new Error('类型错误');
    const data = toAppData(activity, 3);
    expect(data).toEqual({ ...legacy, rev: 3 });
    expect(fromAppData(activity, data)).toEqual(activity);
  });
});
