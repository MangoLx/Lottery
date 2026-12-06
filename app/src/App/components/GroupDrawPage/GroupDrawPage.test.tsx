// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { GroupDrawPage } from '.';
import { createGroupRecord, undoLast } from '../../../domain/groups';
import { makeGroup } from '../../../domain/testData';
import type { GroupActivity } from '../../../domain/types';
import type { WallController, WallRevealInput } from '../../../stage/wall/controller';

afterEach(cleanup);

function setup(initial: GroupActivity = makeGroup(90), options: { startAt?: 'last' | 'overview'; fail?: boolean; hold?: boolean; exportFails?: boolean; undoFails?: boolean } = {}) {
  const reveals: (WallRevealInput & { saved: number })[] = [];
  let saved = initial.records.length;
  let release = () => {};
  const wall: WallController = { showReady: vi.fn(), spin: vi.fn(), destroy: vi.fn(), reveal: (input) => void reveals.push({ ...input, saved }) };
  const onBack = vi.fn();
  const onExport = vi.fn(() => { if (options.exportFails) throw new Error('blocked'); });
  const onUndo = vi.fn();
  function Host() {
    const [activity, setActivity] = useState(initial);
    return (
      <GroupDrawPage
        activity={activity}
        startAt={options.startAt ?? 'last'}
        createWall={() => wall}
        onBack={onBack}
        onSetup={() => {}}
        onExport={onExport}
        onUndo={async () => {
          onUndo();
          if (options.undoFails) return { ok: false, error: '保存失败，本次操作未生效。' };
          const result = undoLast(activity);
          if (result.ok) setActivity(result.activity);
          return result;
        }}
        onCommit={async () => {
          if (options.hold) await new Promise<void>((resolve) => (release = resolve));
          if (options.fail) return { ok: false, error: '保存失败，本次操作未生效。' };
          const record = createGroupRecord(activity, new Date())!;
          const next = { ...activity, records: [...activity.records, record] };
          saved = next.records.length;
          setActivity(next);
          return { ok: true, activity: next, record };
        }}
      />
    );
  }
  render(<Host />);
  return { wall, reveals, onBack, onExport, onUndo, release: () => release() };
}

const space = () => act(async () => void fireEvent.keyDown(window, { code: 'Space' }));
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const done = (reveals: WallRevealInput[]) => act(async () => reveals.at(-1)!.onDone());

describe('GroupDrawPage', () => {
  test('顶部信息；停下后记录先保存再揭晓', async () => {
    const { wall, reveals } = setup();
    screen.getByText('本组 30 人 · 池中 90 人 · 第 1 / 3 项');
    screen.getByText('下一项：第二组');
    await space();
    expect(wall.spin).toHaveBeenCalledWith(30);
    await space();
    expect(reveals[0].saved).toBe(1);
    expect(reveals[0].winners).toHaveLength(30);
    expect(reveals[0].pool).toHaveLength(90);
    expect(reveals[0].instant).toBe(false);
  });

  test('写盘和揭晓期间按键无效、不能离开', async () => {
    const { reveals, release, wall } = setup(makeGroup(90), { hold: true });
    await space();
    await space();
    expect(button('返回管理').disabled).toBe(true);
    await space();
    expect(reveals).toHaveLength(0);
    await act(async () => release());
    expect(reveals).toHaveLength(1);
    await space();
    expect(wall.spin).toHaveBeenCalledTimes(1);
    expect(button('返回管理').disabled).toBe(true);
    await done(reveals);
    expect(button('返回管理').disabled).toBe(false);
  });

  test('提交失败：提示且不揭晓', async () => {
    const { reveals } = setup(makeGroup(90), { fail: true });
    await space();
    await space();
    screen.getByText('保存失败，本次操作未生效。');
    expect(reveals).toHaveLength(0);
    button('开始');
  });

  test('走完三项后显示总览，不出现来源分组', async () => {
    const { reveals } = setup();
    for (let i = 0; i < 3; i++) {
      await space();
      await space();
      if (i === 2) screen.getByText('本组 30 人（剩余全部） · 池中 30 人 · 第 3 / 3 项');
      await done(reveals);
      await space();
    }
    const overview = screen.getByTestId('overview');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['第一组 · 30 人', '第二组 · 30 人', '第三组 · 30 人']);
    expect(overview.querySelectorAll('li')).toHaveLength(90);
    expect(document.body.textContent).not.toContain('甲组');
    expect(button('抽奖结束').disabled).toBe(true);
  });

  test('已有记录时直接恢复；overview 直接看总览', () => {
    const base = makeGroup(90);
    const one = { ...base, records: [createGroupRecord(base, new Date())!] };
    const first = setup(one);
    expect(first.reveals[0].instant).toBe(true);
    cleanup();
    const second = setup(one, { startAt: 'overview' });
    expect(second.reveals).toHaveLength(0);
    screen.getByTestId('overview');
  });
});

describe('分组名单、导出和撤销', () => {
  const click = (name: string) => fireEvent.click(button(name));
  const dialog = () => screen.queryByRole('dialog', { name: '分组名单' });
  async function drawOne(reveals: WallRevealInput[]) {
    await space();
    await space();
    await done(reveals);
  }

  test('没有记录、转动和揭晓中打不开', async () => {
    const { reveals } = setup();
    expect(button('分组名单').disabled).toBe(true);
    await space();
    expect(button('分组名单').disabled).toBe(true);
    await space();
    expect(button('分组名单').disabled).toBe(true);
    await done(reveals);
    expect(button('分组名单').disabled).toBe(false);
  });

  test('面板按组列出姓名，打开时空格不抽奖', async () => {
    const { reveals, wall } = setup();
    await drawOne(reveals);
    await space();
    click('分组名单');
    expect(dialog()!.textContent).toContain('第一组');
    expect(dialog()!.querySelectorAll('li')).toHaveLength(30);
    expect(dialog()!.textContent).not.toContain('甲组');
    await space();
    expect(wall.spin).toHaveBeenCalledTimes(1);
    await act(async () => void fireEvent.keyDown(window, { code: 'Escape' }));
    expect(dialog()).toBeNull();
  });

  test('撤销最近一项要确认，之后回到这一项待抽', async () => {
    const { reveals, onUndo, wall } = setup();
    await drawOne(reveals);
    await space();
    await drawOne(reveals);
    click('分组名单');
    click('撤销最近一项');
    screen.getByText('确定撤销“第二组”？这 30 人回到奖池，该项重新抽取。');
    click('取消');
    expect(onUndo).not.toHaveBeenCalled();
    click('撤销最近一项');
    await act(async () => click('确认'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    screen.getByText('本组 30 人 · 池中 60 人 · 第 2 / 3 项');
    button('开始');
    expect(vi.mocked(wall.showReady).mock.calls.at(-1)![0]).toHaveLength(60);
  });

  test('撤到全空且有加抽项时，确认框说明会移除', async () => {
    const base = makeGroup(90);
    const started = { ...base, records: [createGroupRecord(base, new Date())!] };
    const items = [...base.items.slice(0, 2), { id: 'x', name: '加赛', note: '', count: 5, extra: true }, base.items[2]];
    const second = setup({ ...started, items });
    await done(second.reveals);
    click('分组名单');
    click('撤销最近一项');
    screen.getByText('确定撤销“第一组”？这 30 人回到奖池，该项重新抽取。全部撤销后回到未开始，加抽的“加赛”会一并移除。');
  });

  test('撤销失败：提示且保持原样', async () => {
    const { reveals } = setup(makeGroup(90), { undoFails: true });
    await drawOne(reveals);
    click('分组名单');
    click('撤销最近一项');
    await act(async () => click('确认'));
    screen.getByText('保存失败，本次操作未生效。');
    button('下一项');
  });

  test('面板和总览都能导出，失败给提示', async () => {
    const base = makeGroup(90);
    const one = { ...base, records: [createGroupRecord(base, new Date())!] };
    const first = setup(one, { startAt: 'overview' });
    click('导出 Excel');
    expect(first.onExport).toHaveBeenCalledTimes(1);
    click('分组名单');
    fireEvent.click(screen.getAllByRole('button', { name: '导出 Excel' }).at(-1)!);
    expect(first.onExport).toHaveBeenCalledTimes(2);
    cleanup();
    setup(one, { startAt: 'overview', exportFails: true });
    click('导出 Excel');
    screen.getByText('导出失败，请重试。');
  });
});
