import { assert, describe, expect, test } from 'vitest';
import { createGroupRecord, DEFAULT_ITEMS, nextItem, validateItems } from './groups';
import { makeGroup, makeItem } from './testData';
import type { GroupActivity } from './types';

function playAll(start: GroupActivity) {
  let activity = start;
  const sizes: number[] = [];
  for (let record = createGroupRecord(activity, new Date()); record; record = createGroupRecord(activity, new Date())) {
    sizes.push(record.winners.length);
    activity = { ...activity, records: [...activity.records, record] };
  }
  return { activity, sizes };
}

describe('groups', () => {
  test('默认分组', () => {
    expect(DEFAULT_ITEMS.map((i) => [i.name, i.count])).toEqual([['第一组', 30], ['第二组', 30], ['第三组', 'rest']]);
  });

  test('90 人分三组，各 30 且不重复', () => {
    const { activity, sizes } = playAll(makeGroup(90));
    expect(sizes).toEqual([30, 30, 30]);
    expect(new Set(activity.records.flatMap((r) => r.winners.map((w) => w.name))).size).toBe(90);
    expect(nextItem(activity)).toBeNull();
  });

  test('人数不足只抽剩下的；剩余全部没人可抽时跳过', () => {
    expect(playAll(makeGroup(40)).sizes).toEqual([30, 10]);
    const items = [makeItem('a', 45), makeItem('b', 45), makeItem('c', 'rest')];
    expect(playAll(makeGroup(90, items)).sizes).toEqual([45, 45]);
  });

  test('记录内容', () => {
    const items = [makeItem('a', 2, '第一组', '拔河')];
    const record = createGroupRecord(makeGroup(5, items), new Date('2027-01-01T00:00:00Z'));
    assert(record);
    expect(record).toMatchObject({ kind: 'round', prizeId: 'a', prizeName: '第一组', prizeItem: '拔河', roundNo: 1 });
    expect(record.winners.every((w) => w.status === 'valid' && w.groupLabel === '甲组')).toBe(true);
  });

  test.each([
    [[], ['至少需要一项']],
    [[makeItem('a', 1, ' ')], ['有分组没有填写名称']],
    [[makeItem('a', 0, '第一组')], ['“第一组”人数须为正整数']],
    [[makeItem('a', 'rest', '甲'), makeItem('b', 1, '乙')], ['只有最后一项可以选“剩余全部”']],
    [[makeItem('a', 50, '甲'), makeItem('b', 50, '乙')], ['固定人数之和 100 超过参与人数 90']],
  ])('非法配置 %#', (items, errors) => {
    expect(validateItems(items, 90).errors).toEqual(errors);
  });

  test('固定人数正好等于参与人数时提醒', () => {
    const items = [makeItem('a', 90, '第一组'), makeItem('b', 'rest', '第三组')];
    expect(validateItems(items, 90)).toEqual({ errors: [], warnings: ['固定人数之和等于参与人数，“第三组”将没有人可抽'] });
  });
});
