// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, test, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { App } from '.';
import { emptyLibrary } from '../domain/library';
import { makeData, makeGroup, makePrize, makePrizeActivity } from '../domain/testData';
import type { Activity, Library } from '../domain/types';
import type { WallController, WallRevealInput } from '../stage/wall/controller';
import { workbookFile } from '../test/workbookFile';
import type { RevealInput, StageController } from '../stage/controller';
import { exportFileName } from '../excel/exportWinners';
import { STORAGE_KEY, type KeyValueStore } from '../storage/appStore';
import { loadLibrary, openStorage, saveLibrary } from '../storage/libraryStore';
import { LOCK_KEY } from '../storage/instanceLock';
import { memoryDurable, memoryStore } from '../storage/memoryStore';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const prizes = [makePrize('a', 2, 2, '三等奖'), makePrize('b', 1, 1, '特等奖')];

function seedLibrary(library: Partial<Library>) {
  const store = memoryStore();
  assert(saveLibrary(store, { ...emptyLibrary(), ...library }).ok);
  return store;
}
/** 一个奖项抽奖，且上次停在它的抽奖画面 */
const seeded = () => seedLibrary({ activities: [makePrizeActivity(6, prizes)], openId: 'a' });

function library(store: KeyValueStore) {
  const loaded = loadLibrary(store);
  assert(loaded.ok);
  return loaded.library;
}
const records = (store: KeyValueStore, id = 'a') => library(store).activities.find((a) => a.id === id)!.records;

function fakeStage(store: KeyValueStore) {
  const reveals: (RevealInput & { storedAtCall: number })[] = [];
  const walls: WallRevealInput[] = [];
  const stage: StageController = {
    showReady: vi.fn(), spin: vi.fn(), destroy: vi.fn(),
    reveal: (input) => void reveals.push({ ...input, storedAtCall: library(store).activities.reduce((n, a) => n + a.records.length, 0) }),
  };
  const wall: WallController = { showReady: vi.fn(), spin: vi.fn(), destroy: vi.fn(), reveal: (input) => void walls.push(input) };
  return { stage, wall, reveals, walls, create: () => stage, createWall: () => wall };
}

const mount = (store: KeyValueStore, backup = memoryDurable(null), extra: { now?: () => Date; download?: (b: ArrayBuffer, n: string) => void } = {}) => {
  const fake = fakeStage(store);
  return { ...fake, backup, view: render(<App store={store} durable={backup.durable} createStage={fake.create} createWall={fake.createWall} {...extra} />) };
};
const space = (extra: object = {}, target: Window | Element = window) => act(async () => void fireEvent.keyDown(target, { code: 'Space', ...extra }));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('App', () => {
  test('按停时记录已先写入存储', async () => {
    const store = seeded();
    const { reveals, stage } = mount(store);
    screen.getByText('第 1 / 1 轮 · 本轮 2 人');
    screen.getByText('下一轮：特等奖 第 1 轮');
    await space();
    expect(stage.spin).toHaveBeenCalledTimes(1);
    expect(records(store)).toHaveLength(0);
    await space();
    expect(reveals).toHaveLength(1);
    expect(reveals[0].storedAtCall).toBe(1);
    expect(reveals[0].instant).toBe(false);
    expect(reveals[0].long).toBe(false);
    expect(reveals[0].pool).toHaveLength(6);
    expect(reveals[0].winners.every((w) => reveals[0].pool.some((p) => p.name === w.name))).toBe(true);
  });

  test('揭晓中的输入、按住不放、输入框里的空格都无效', async () => {
    const store = seeded();
    const { reveals, stage } = mount(store);
    await space({ repeat: true });
    const input = document.body.appendChild(document.createElement('input'));
    await space({}, input);
    input.remove();
    expect(stage.spin).not.toHaveBeenCalled();
    await space();
    await space();
    await space();
    expect(reveals).toHaveLength(1);
    expect(button('揭晓中').disabled).toBe(true);
    expect(button('返回管理').disabled).toBe(true);
    expect(records(store)).toHaveLength(1);
  });

  test('重开后直接显示上次结果，记录不变', async () => {
    const store = seeded();
    const first = mount(store);
    await space();
    await space();
    act(() => first.reveals[0].onDone());
    first.view.unmount();

    const second = mount(store);
    expect(second.reveals).toHaveLength(1);
    expect(second.reveals[0].instant).toBe(true);
    expect(second.reveals[0].winners).toEqual(first.reveals[0].winners);
    act(() => second.reveals[0].onDone());
    button('下一轮');
    expect(records(store)).toHaveLength(1);
  });

  test('转动中退出：这一轮不算', async () => {
    const store = seeded();
    const first = mount(store);
    await space();
    first.view.unmount();
    mount(store);
    screen.getByText('第 1 / 1 轮 · 本轮 2 人');
    expect(records(store)).toHaveLength(0);
  });

  test('保存失败：不揭晓，回到待机', async () => {
    const base = seeded();
    const store: KeyValueStore = { ...base, setItem: (k, v) => { if (k === STORAGE_KEY) throw new Error('quota'); base.setItem(k, v); } };
    const { reveals } = mount(store);
    await space();
    await space();
    screen.getByText('保存失败，本次操作未生效。');
    expect(reveals).toHaveLength(0);
    button('开始抽奖');
  });

  test('别的页面写过数据：提交被拒绝，不揭晓', async () => {
    const store = seeded();
    const { reveals } = mount(store);
    assert(saveLibrary(store, library(store)).ok);
    await space();
    await space();
    screen.getByText('数据已在另一个页面被修改，请刷新本页。');
    expect(reveals).toHaveLength(0);
  });

  test('数据损坏：只显示错误和原文', async () => {
    const store = memoryStore({ [STORAGE_KEY]: '{坏' });
    mount(store);
    screen.getByText('本机保存的数据无法读取，为避免覆盖已停止操作。');
    expect((screen.getByLabelText('原始数据（可复制备份）') as HTMLTextAreaElement).value).toBe('{坏');
    expect(screen.queryByRole('button', { name: '开始抽奖' })).toBeNull();
    expect(store.getItem(STORAGE_KEY)).toBe('{坏');
  });

  test('另一页面持有时暂停，过期后恢复', async () => {
    vi.useFakeTimers();
    const store = seeded();
    store.setItem(LOCK_KEY, JSON.stringify({ owner: 'other', at: Date.now() }));
    const { stage } = mount(store);
    screen.getByText(/抽奖页面已在别处打开/);
    await space();
    expect(stage.spin).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(7000));
    button('开始抽奖');
  });

  test('抽完后按大奖在前显示总表', async () => {
    const store = seeded();
    const { reveals } = mount(store);
    await space();
    await space();
    act(() => reveals[0].onDone());
    await space();
    screen.getByText('这是最后一轮');
    await space();
    await space();
    expect(reveals[1].long).toBe(true);
    act(() => reveals[1].onDone());
    button('查看总表');
    await space();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['特等奖', '三等奖']);
    expect(screen.getByRole('heading', { name: '中奖总表' }).closest('section')!.textContent).not.toContain('甲组');
    for (const winner of records(store).flatMap((r) => r.winners)) screen.getByText(winner.name);
    expect(button('抽奖结束').disabled).toBe(true);
  });

  test('备份写完之前不揭晓，期间按键无效', async () => {
    const store = seeded();
    let finish!: () => void;
    const backup = memoryDurable(null);
    backup.durable.write = () => new Promise<void>((resolve) => (finish = resolve));
    const { reveals } = mount(store, backup);
    await space();
    await space();
    expect(reveals).toHaveLength(0);
    expect(button('揭晓中').disabled).toBe(true);
    expect(button('返回管理').disabled).toBe(true);
    screen.getByText('第 1 / 1 轮 · 本轮 2 人');
    await space();
    expect(records(store)).toHaveLength(1);
    await act(async () => finish());
    expect(reveals).toHaveLength(1);
  });

  test('备份写入失败：不揭晓，这一轮作废', async () => {
    const store = seeded();
    const backup = memoryDurable(null);
    backup.durable.write = () => Promise.reject(new Error('disk'));
    const { reveals } = mount(store, backup);
    await space();
    await space();
    screen.getByText('保存失败，本次操作未生效。');
    expect(reveals).toHaveLength(0);
    expect(records(store)).toHaveLength(0);
    button('开始抽奖');
  });

  test('抽奖记录和设置修改都写进备份', async () => {
    const store = seeded();
    const { reveals, backup } = mount(store);
    click('返回管理');
    click('设置');
    fireEvent.change(screen.getByLabelText('第1行奖品'), { target: { value: '耳机' } });
    await act(async () => click('保存设置'));
    expect(JSON.parse(backup.value()!).activities[0].prizes[0].item).toBe('耳机');
    click('开始抽奖');
    await space();
    await space();
    expect(reveals).toHaveLength(1);
    expect(backup.value()).toBe(store.getItem(STORAGE_KEY));
  });

  test('可以返回抽奖管理', async () => {
    mount(seeded());
    click('返回管理');
    screen.getByRole('heading', { name: '抽奖管理' });
  });
});

describe('中奖名单面板与导出', () => {
  const NOW = new Date(2027, 0, 1, 20, 15, 0);
  function open(download = vi.fn(), backup = memoryDurable(null)) {
    const store = seeded();
    const mounted = mount(store, backup, { now: () => NOW, download });
    return { store, download, ...mounted };
  }
  const panelButton = () => button('中奖名单');
  async function drawOne(reveals: RevealInput[]) {
    await space();
    await space();
    await act(async () => reveals.at(-1)!.onDone());
  }
  const dialog = () => screen.queryByRole('dialog', { name: '中奖名单' });

  test('没有记录、转动中、揭晓中都打不开', async () => {
    const { reveals } = open();
    expect(panelButton().disabled).toBe(true);
    await space();
    expect(panelButton().disabled).toBe(true);
    await space();
    expect(panelButton().disabled).toBe(true);
    await act(async () => reveals[0].onDone());
    expect(panelButton().disabled).toBe(false);
    await space(); // 回到待机，已有记录仍可查看
    expect(panelButton().disabled).toBe(false);
    await space(); // 下一轮转动中
    expect(panelButton().disabled).toBe(true);
  });

  test('写盘过程中打不开', async () => {
    const backup = memoryDurable(null);
    const { reveals } = open(vi.fn(), backup);
    await drawOne(reveals);
    await space();
    await space();
    backup.durable.write = () => new Promise<void>(() => {});
    await space();
    expect(panelButton().disabled).toBe(true);
  });

  test('按奖项列出姓名且不含组名', async () => {
    const { reveals } = open();
    await drawOne(reveals);
    click('中奖名单');
    const text = dialog()!.textContent!;
    expect(text).toContain('三等奖');
    for (const w of reveals[0].winners) expect(text).toContain(w.name);
    expect(text).not.toContain('甲组');
  });

  test('面板打开时空格不抽奖，Esc 和关闭都能收起', async () => {
    const { reveals, stage } = open();
    await drawOne(reveals);
    await space(); // 待机
    click('中奖名单');
    await space();
    await space();
    expect(stage.spin).toHaveBeenCalledTimes(1);
    expect(reveals).toHaveLength(1);
    await act(async () => void fireEvent.keyDown(window, { code: 'Escape', key: 'Escape' }));
    expect(dialog()).toBeNull();
    click('中奖名单');
    click('关闭');
    expect(dialog()).toBeNull();
    await space();
    expect(stage.spin).toHaveBeenCalledTimes(2);
  });

  test('退出全屏时一并收起面板，进入全屏不收起', async () => {
    const { reveals } = open();
    await drawOne(reveals);
    click('中奖名单');
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => document.body });
    await act(async () => void fireEvent(document, new Event('fullscreenchange')));
    expect(dialog()).not.toBeNull();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null });
    await act(async () => void fireEvent(document, new Event('fullscreenchange')));
    expect(dialog()).toBeNull();
    delete (document as { fullscreenElement?: unknown }).fullscreenElement;
  });

  test('面板里导出', async () => {
    const { reveals, download } = open();
    await drawOne(reveals);
    click('中奖名单');
    click('导出 Excel');
    expect(download).toHaveBeenCalledTimes(1);
    const [buffer, name] = download.mock.calls[0];
    expect(name).toBe(exportFileName(NOW));
    const book = XLSX.read(buffer, { type: 'array' });
    expect(XLSX.utils.sheet_to_json(book.Sheets['中奖名单'], { header: 1 })).toHaveLength(3);
  });

  test('总表页可以导出', async () => {
    const { reveals, download } = open();
    await drawOne(reveals);
    await space();
    await drawOne(reveals);
    await space(); // 查看总表
    click('导出 Excel');
    expect(download).toHaveBeenCalledTimes(1);
  });

  test('导出失败给出提示，记录不变', async () => {
    const { reveals, store } = open(vi.fn(() => { throw new Error('blocked'); }));
    await drawOne(reveals);
    click('中奖名单');
    click('导出 Excel');
    expect(dialog()!.textContent).toContain('导出失败，请重试。');
    expect(records(store)).toHaveLength(1);
  });
});

describe('内容库流程', () => {
  const names = Array.from({ length: 90 }, (_, i) => [`虚构员工${i + 1}`]);

  test('从主页新建分组抽奖并抽出第一组', async () => {
    const store = memoryStore();
    const { walls } = mount(store);
    screen.getByRole('heading', { name: '幸运抽奖' });
    click('开始抽奖');
    click('新建抽奖');
    fireEvent.change(screen.getByLabelText('抽奖名称'), { target: { value: '游戏分组' } });
    fireEvent.click(screen.getByLabelText('分组抽奖'));
    click('确定');
    screen.getByText('请先导入名单');
    fireEvent.change(screen.getByLabelText('选择名单文件'), { target: { files: [workbookFile([['甲组'], ...names])] } });
    await screen.findByText('导入结果：共 90 人');
    click('确认导入');
    click('开始抽奖');
    await space();
    await space();
    expect(walls[0].winners).toHaveLength(30);
    expect(library(store).activities[0].records).toHaveLength(1);
    expect(library(store).openId).toBe(library(store).activities[0].id);
  });

  async function drawGroups(times: number) {
    const group = makeGroup(90);
    const store = seedLibrary({ activities: [group], openId: 'g' });
    const first = mount(store);
    for (let i = 0; i < times; i++) {
      if (i) await space();
      await space();
      await space();
      await act(async () => first.walls.at(-1)!.onDone());
    }
    return { store, first };
  }

  test('重开回到抽奖画面；返回管理后重开进主页', async () => {
    const { store, first } = await drawGroups(1);
    first.view.unmount();
    const second = mount(store);
    expect(second.walls).toHaveLength(1);
    expect(second.walls[0].instant).toBe(true);
    click('返回管理');
    second.view.unmount();
    mount(store);
    screen.getByRole('heading', { name: '幸运抽奖' });
  });

  test('进入进行中恢复结果，设置只读；已完成进入看总览', async () => {
    const { store, first } = await drawGroups(1);
    click('返回管理');
    screen.getByText('进行中 1 / 3');
    click('进入');
    expect(first.walls.at(-1)!.instant).toBe(true);
    click('设置');
    screen.getByText('游戏分组 · 设置（已开始，只读）');
    first.view.unmount();
    cleanup();
    const done = await drawGroups(3);
    click('返回管理');
    screen.getByText('已完成');
    click('进入');
    screen.getByTestId('overview');
    expect(done.store.getItem(STORAGE_KEY)).not.toBeNull();
    expect(records(store, 'g')).toHaveLength(1);
  });

  test('加抽只追加，不动已有记录', async () => {
    const store = seeded();
    const { reveals } = mount(store);
    await space();
    await space();
    await act(async () => reveals[0].onDone());
    const before = records(store);
    click('设置');
    fireEvent.change(screen.getByLabelText('加抽奖项名'), { target: { value: '补抽' } });
    click('加抽');
    click('确认');
    const activity = library(store).activities[0];
    expect(activity.records).toEqual(before);
    expect(activity.type === 'prize' && activity.prizes.at(-1)?.name).toBe('补抽');
  });

  test('一个内容里抽奖、清空、删除，另一个逐字不变', async () => {
    const other: Activity = { ...makePrizeActivity(6, prizes), id: 'other', name: '另一个' };
    const store = seedLibrary({ activities: [makeGroup(90), other], openId: 'g' });
    const snapshot = JSON.stringify(other);
    const same = () => expect(JSON.stringify(library(store).activities.find((a) => a.id === 'other'))).toBe(snapshot);
    const { walls } = mount(store);
    await space();
    await space();
    await act(async () => walls[0].onDone());
    same();
    click('返回管理');
    click('清空记录');
    click('确认');
    expect(records(store, 'g')).toHaveLength(0);
    same();
    fireEvent.click(screen.getAllByRole('button', { name: '删除' })[0]);
    click('确认');
    expect(library(store).activities.map((a) => a.id)).toEqual(['other']);
    same();
  });

  async function undoSecond(backup = memoryDurable(null)) {
    const store = seedLibrary({ activities: [makeGroup(90)], openId: 'g' });
    const download = vi.fn();
    const mounted = mount(store, backup, { download, now: () => new Date(2027, 0, 1, 20, 0) });
    for (let i = 0; i < 2; i++) {
      if (i) await space();
      await space();
      await space();
      await act(async () => mounted.walls.at(-1)!.onDone());
    }
    return { store, download, ...mounted };
  }

  test('撤销最近一项并写进备份，导出不含撤销的', async () => {
    const { store, backup, download } = await undoSecond();
    click('分组名单');
    click('撤销最近一项');
    await act(async () => click('确认'));
    expect(records(store, 'g').map((r) => !!r.undone)).toEqual([false, true]);
    expect(backup.value()).toBe(store.getItem(STORAGE_KEY));
    click('分组名单');
    click('导出 Excel');
    const [buffer, name] = download.mock.calls[0];
    expect(name).toBe('游戏分组-分组名单-20270101-2000.xlsx');
    const book = XLSX.read(buffer, { type: 'array' });
    expect(XLSX.utils.sheet_to_json(book.Sheets['分组名单'], { header: 1 })).toHaveLength(31);
    click('关闭');
    click('返回管理');
    screen.getByText('进行中 1 / 3');
  });

  test('撤销没能落盘：不生效', async () => {
    const backup = memoryDurable(null);
    const { store } = await undoSecond(backup);
    backup.durable.write = () => Promise.reject(new Error('disk'));
    click('分组名单');
    click('撤销最近一项');
    await act(async () => click('确认'));
    screen.getByText('保存失败，本次操作未生效。');
    expect(records(store, 'g').some((r) => r.undone)).toBe(false);
  });

  test('外观设置写入内容库，抽奖画面带 Logo，抽奖内容不变', async () => {
    const activity = makePrizeActivity(6, prizes);
    const store = seedLibrary({ activities: [activity] });
    mount(store);
    click('外观设置');
    fireEvent.change(screen.getByLabelText('主标题'), { target: { value: '周年庆' } });
    await act(async () => click('保存'));
    expect(library(store).settings?.title).toBe('周年庆');
    expect(library(store).activities).toEqual([activity]);
    expect(document.title).toBe('周年庆');
    cleanup();
    const logo = 'data:image/png;base64,AQID';
    mount(seedLibrary({ activities: [activity], openId: 'a', settings: { title: '周年庆', tagline: '', subtitle: '', logo } }));
    expect(screen.getByRole('img', { name: 'Logo' }).getAttribute('src')).toBe(logo);
  });

  test('复制出一个未开始的副本', () => {
    const store = seeded();
    mount(store);
    click('返回管理');
    click('复制');
    screen.getByText('年会抽奖副本');
    expect(library(store).activities).toHaveLength(2);
  });

  test('上次停留的内容已不存在：进主页', () => {
    mount(seedLibrary({ activities: [], openId: 'gone' }));
    screen.getByRole('heading', { name: '幸运抽奖' });
  });

  test('第二版数据升级后可进入并看到原结果', async () => {
    const legacy = { ...makeData(6, prizes), rev: 3 };
    legacy.records = [{ id: 'r', kind: 'round', prizeId: 'a', prizeName: '三等奖', prizeItem: '', roundNo: 1, drawnAt: '', winners: [{ name: '测试员1', groupLabel: '甲组', status: 'valid' }] }];
    const store = memoryStore({ [STORAGE_KEY]: JSON.stringify(legacy) });
    const backup = memoryDurable(null);
    expect(await openStorage(store, backup.durable)).toEqual({ ok: true });
    const { reveals } = mount(store, backup);
    click('开始抽奖');
    screen.getByText('进行中 1 / 3');
    click('进入');
    expect(reveals[0].winners).toEqual([{ name: '测试员1' }]);
    expect(reveals[0].instant).toBe(true);
  });
});
