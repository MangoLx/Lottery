import { assert, describe, expect, test } from 'vitest';
import { activityStatus, applyEdit, clearActivity, copyActivity, copyRoster, createActivity, statusText } from './activities';
import { appendItem, appendPrize } from './append';
import { createRoundRecord } from './draw';
import { toAppData } from './library';
import { isTopPrize, nextRound } from './progress';
import { makeGroup, makeItem, makePrizeActivity, makeRecord } from './testData';
import type { PrizeActivity } from './types';
import { winnerGroups } from './winners';

function draw(activity: PrizeActivity, times: number): PrizeActivity {
  let current = activity;
  for (let i = 0; i < times; i++) {
    const record = createRoundRecord(toAppData(current, 0), new Date());
    if (!record) break;
    current = { ...current, records: [...current.records, record] };
  }
  return current;
}
const LOCKED = '抽奖已开始，只能加抽。';
const extra = { name: '补抽', item: '', total: 1, perRound: 1 };

describe('activities', () => {
  test('新建', () => {
    const prize = createActivity('prize', '年会', new Date('2027-01-01T00:00:00Z'));
    expect(prize).toMatchObject({ type: 'prize', name: '年会', roster: null, records: [], createdAt: '2027-01-01T00:00:00.000Z' });
    const group = createActivity('group', '游戏', new Date());
    expect(group.type === 'group' && group.items).toHaveLength(3);
  });

  test('状态', () => {
    const fresh = makePrizeActivity(94);
    expect([activityStatus(fresh), statusText(fresh)]).toEqual(['idle', '未开始']);
    expect(statusText(draw(fresh, 1))).toBe('进行中 1 / 10');
    expect(statusText(draw(fresh, 20))).toBe('已完成');
    expect(activityStatus(draw(makePrizeActivity(5), 1))).toBe('done'); // 池空但项未抽完
    const group = makeGroup(90);
    expect(statusText({ ...group, records: [makeRecord({ ...DEFAULT, id: group.items[0].id }, ['测试员1'])] })).toBe('进行中 1 / 3');
  });

  test('开始后任何修改都被拒绝', () => {
    const idle = makePrizeActivity(94);
    expect(applyEdit(idle, { ...idle, name: '新名' }).ok).toBe(true);
    const running = draw(idle, 1);
    assert(running.type === 'prize');
    for (const next of [{ ...running, name: '新名' }, { ...running, roster: null }, { ...running, prizes: running.prizes.slice(1) }, { ...running, records: [] }]) {
      expect(applyEdit(running, next)).toEqual({ ok: false, error: LOCKED });
    }
    expect(applyEdit(running, { ...running }).ok).toBe(true);
  });

  test('复制和复制名单与来源互不影响', () => {
    const source = draw(makePrizeActivity(94), 1);
    const copy = copyActivity(source, new Date());
    const roster = copyRoster(source.roster!);
    source.roster!.people[0].name = '改过';
    source.prizes[0].name = '改过';
    expect(copy).toMatchObject({ name: `${source.name}副本`, records: [] });
    expect(copy.id).not.toBe(source.id);
    expect(copy.roster!.people[0].name).toBe('测试员1');
    expect(copy.type === 'prize' && copy.prizes[0].name).toBe('三等奖');
    expect(roster.people[0].name).toBe('测试员1');
  });
});

describe('append', () => {
  test.each([
    [{ ...extra, name: ' ' }, '名称不能为空'],
    [{ ...extra, total: 0 }, '名额须为正整数'],
    [{ ...extra, perRound: 6 }, '每轮人数须为 1～5'],
  ])('奖项加抽校验 %#', (input, error) => {
    expect(appendPrize(draw(makePrizeActivity(94), 1), input)).toEqual({ ok: false, error });
  });

  test('奖池空了不能加抽', () => {
    expect(appendPrize(draw(makePrizeActivity(5), 1), extra)).toEqual({ ok: false, error: '奖池已没有人，无法加抽。' });
  });

  test('加抽项排在最后抽，不抢最高奖项的位置', () => {
    const done = draw(makePrizeActivity(94), 20);
    const result = appendPrize(done, extra);
    assert(result.ok);
    const added = result.activity.prizes.at(-1)!;
    expect(added).toMatchObject({ extra: true, name: '补抽' });
    expect(activityStatus(result.activity)).toBe('running');
    expect(nextRound(toAppData(result.activity, 0))!.prize.id).toBe(added.id);
    expect(isTopPrize(result.activity.prizes, 'p0')).toBe(true);
    const drawn = draw(result.activity, 1);
    expect(winnerGroups(toAppData(drawn, 0)).map((g) => g.prizeName)).toEqual(['特等奖', '一等奖', '二等奖', '三等奖', '补抽']);
    // 彩排后清空或复制：加抽项一并去掉，特等奖仍是压轴
    for (const fresh of [clearActivity(drawn), copyActivity(drawn, new Date())]) {
      assert(fresh.type === 'prize');
      expect(fresh.records).toEqual([]);
      expect(fresh.prizes.map((p) => p.name)).toEqual(['三等奖', '二等奖', '一等奖', '特等奖']);
      expect(isTopPrize(fresh.prizes, 'p0')).toBe(true);
    }
    expect(drawn.prizes).toHaveLength(5);
  });

  test('分组加抽插在未抽的“剩余全部”前面', () => {
    const group = makeGroup(90);
    const result = appendItem(group, { name: '加赛组', note: '', count: 5 });
    assert(result.ok);
    expect(result.activity.items.map((i) => i.name)).toEqual(['第一组', '第二组', '加赛组', '第三组']);
    expect(appendItem(group, { name: '又一组', note: '', count: 'rest' })).toEqual({ ok: false, error: '已有“剩余全部”，请填写人数。' });
    expect(appendItem(makeGroup(90, [makeItem('a', 10)]), { name: '末组', note: '', count: 'rest' }).ok).toBe(true);
    expect(appendItem(group, { name: '', note: '', count: 1 })).toEqual({ ok: false, error: '名称不能为空' });
    expect(appendItem(group, { name: 'x', note: '', count: 0 })).toEqual({ ok: false, error: '人数须为正整数' });
    const cleared = clearActivity(result.activity);
    expect(cleared.type === 'group' && cleared.items.map((i) => i.name)).toEqual(['第一组', '第二组', '第三组']);
  });
});

const DEFAULT = { id: '', name: '第一组', item: '', total: 1, perRound: 1 };
