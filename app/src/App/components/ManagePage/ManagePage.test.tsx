// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ManagePage } from '.';
import { createGroupRecord } from '../../../domain/groups';
import { emptyLibrary } from '../../../domain/library';
import { makeGroup, makePrizeActivity } from '../../../domain/testData';
import type { Activity } from '../../../domain/types';

afterEach(cleanup);

function running() {
  let group = makeGroup(90);
  for (let i = 0; i < 2; i++) group = { ...group, records: [...group.records, createGroupRecord(group, new Date())!] };
  return group;
}

function setup(activities: Activity[]) {
  const handlers = { onHome: vi.fn(), onCreate: vi.fn(), onEnter: vi.fn(), onSetup: vi.fn(), onCopy: vi.fn(), onClear: vi.fn(), onDelete: vi.fn() };
  render(<ManagePage library={{ ...emptyLibrary(), activities }} {...handlers} />);
  return handlers;
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const card = (name: string) => within(screen.getByRole('article', { name }));

describe('ManagePage', () => {
  test('每个内容一张卡片：类型、人数和状态', () => {
    setup([running(), makePrizeActivity(94)]);
    const group = card('游戏分组');
    group.getByText('分组抽奖');
    group.getByText('90 人参与');
    group.getByText('进行中 2 / 3');
    const prize = card('年会抽奖');
    prize.getByText('奖项抽奖');
    prize.getByText('未开始');
    expect(prize.queryByRole('button', { name: '清空记录' })).toBeNull();
  });

  test('全部撤销后显示未开始，没有清空记录', () => {
    const group = running();
    setup([{ ...group, records: group.records.map((r) => ({ ...r, undone: true })) }]);
    card('游戏分组').getByText('未开始');
    expect(screen.queryByRole('button', { name: '清空记录' })).toBeNull();
  });

  test('空列表提示新建', () => {
    setup([]);
    screen.getByText('还没有抽奖内容，点“新建抽奖”开始。');
  });

  test('新建要填名称和类型', () => {
    const { onCreate } = setup([]);
    click('新建抽奖');
    const ok = screen.getByRole('button', { name: '确定' }) as HTMLButtonElement;
    expect(ok.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('抽奖名称'), { target: { value: '游戏分组' } });
    fireEvent.click(screen.getByLabelText('分组抽奖'));
    fireEvent.click(ok);
    expect(onCreate).toHaveBeenCalledWith('group', '游戏分组');
  });

  test('清空时说明加抽项会一并移除', () => {
    const group = running();
    setup([{ ...group, items: [...group.items, { id: 'x', name: '加赛组', note: '', count: 1, extra: true }] }]);
    click('清空记录');
    screen.getByText('确定清空“游戏分组”的 2 条抽奖记录？清空后无法找回。加抽的“加赛组”会一并移除。');
  });

  test('清空和删除要确认并写明记录数', () => {
    const { onDelete, onClear, onCopy, onEnter, onSetup } = setup([running()]);
    click('清空记录');
    screen.getByText('确定清空“游戏分组”的 2 条抽奖记录？清空后无法找回。');
    click('取消');
    expect(onClear).not.toHaveBeenCalled();
    click('删除');
    screen.getByText('确定删除“游戏分组”？包含 2 条抽奖记录，删除后无法找回。');
    click('确认');
    expect(onDelete).toHaveBeenCalledWith('g');
    click('复制');
    click('进入');
    click('设置');
    expect([onCopy, onEnter, onSetup].map((f) => f.mock.calls[0][0])).toEqual(['g', 'g', 'g']);
  });
});
