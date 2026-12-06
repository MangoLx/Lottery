import { assert, describe, expect, test } from 'vitest';
import { activityStatus, applyEdit, statusText } from './activities';
import { appendItem } from './append';
import { createGroupRecord, groupResults, nextItem, undoLast } from './groups';
import { initialPhase } from './phase';
import { eligiblePool } from './progress';
import { makeGroup } from './testData';
import type { GroupActivity } from './types';

function drawn(times: number): GroupActivity {
  let activity = makeGroup(90);
  for (let i = 0; i < times; i++) activity = { ...activity, records: [...activity.records, createGroupRecord(activity, new Date())!] };
  return activity;
}
const undo = (a: GroupActivity) => {
  const result = undoLast(a);
  assert(result.ok);
  return result.activity;
};

describe('撤销最近一项', () => {
  test('这批人回到奖池，该项回到待抽，记录保留并标记', () => {
    const two = drawn(2);
    const after = undo(two);
    expect(after.records).toHaveLength(2);
    expect(after.records[1]).toEqual({ ...two.records[1], undone: true });
    expect(after.records[0]).toEqual(two.records[0]);
    expect(eligiblePool(after.roster!, after.records)).toHaveLength(60);
    expect(nextItem(after)).toMatchObject({ index: 1, count: 30 });
    expect(statusText(after)).toBe('进行中 1 / 3');
    expect(groupResults(after).map((g) => g.name)).toEqual(['第一组']);
    expect(two.records[1].undone).toBeUndefined();
  });

  test('可连续撤销，撤到没有有效记录时回到未开始', () => {
    const none = undo(undo(drawn(2)));
    expect([activityStatus(none), statusText(none), initialPhase(none)]).toEqual(['idle', '未开始', 'ready']);
    expect(applyEdit(none, { ...none, name: '改名' }).ok).toBe(true);
    expect(undoLast(none)).toEqual({ ok: false, error: '没有可以撤销的项。' });
  });

  test('已完成的撤销后可以重抽，重抽结果进总览', () => {
    const again = undo(drawn(3));
    expect(activityStatus(again)).toBe('running');
    const record = createGroupRecord(again, new Date())!;
    expect(record.winners).toHaveLength(30);
    const full = { ...again, records: [...again.records, record] };
    expect(groupResults(full).map((g) => g.names.length)).toEqual([30, 30, 30]);
    expect(new Set(groupResults(full).flatMap((g) => g.names)).size).toBe(90);
  });

  test('撤到全空时和清空记录一样移除加抽项；还有结果时保留', () => {
    const added = appendItem(drawn(1), { name: '加赛', note: '', count: 5 });
    assert(added.ok);
    let activity = added.activity;
    activity = { ...activity, records: [...activity.records, createGroupRecord(activity, new Date())!] };
    const one = undo(activity);
    expect(one.items.map((i) => i.name)).toEqual(['第一组', '第二组', '加赛', '第三组']);
    const none = undo(one);
    expect(activityStatus(none)).toBe('idle');
    expect(none.items.map((i) => i.name)).toEqual(['第一组', '第二组', '第三组']);
  });

  test('撤销后的“剩余全部”重新算作未抽', () => {
    const after = undo(drawn(3));
    const result = appendItem(after, { name: '加赛', note: '', count: 5 });
    assert(result.ok);
    expect(result.activity.items.map((i) => i.name)).toEqual(['第一组', '第二组', '加赛', '第三组']);
  });
});
