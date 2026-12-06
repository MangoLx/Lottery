import { assert, describe, expect, test } from 'vitest';
import { emptyLibrary } from '../domain/library';
import { DEFAULT_PRIZES } from '../domain/prizes';
import { makeData, makeGroup, makePrizeActivity, makeRecord } from '../domain/testData';
import type { Library } from '../domain/types';
import { STORAGE_KEY } from './appStore';
import { BACKUP_KEY, commitDraw, loadLibrary, openStorage, parseLibrary, saveLibrary } from './libraryStore';
import { indexedDbStore } from './durable';
import { memoryDurable, memoryStore } from './memoryStore';

const FORBIDDEN = '浏览器禁止保存数据，无法抽奖。请换用 Chrome 或 Edge，并关闭无痕模式。';
const CORRUPT = '本机保存的数据无法读取，为避免覆盖已停止操作。';
const FAILED = '保存失败，本次操作未生效。';
const STALE = '数据已在另一个页面被修改，请刷新本页。';
const throwing = () => { throw new Error('denied'); };

const legacy = (rev: number, drawn: number) =>
  JSON.stringify({ ...makeData(20, DEFAULT_PRIZES, Array.from({ length: drawn }, (_, i) => makeRecord(DEFAULT_PRIZES[0], [`测试员${i + 1}`]))), rev });

function seeded(): { store: ReturnType<typeof memoryStore>; library: Library } {
  const store = memoryStore();
  const saved = saveLibrary(store, { ...emptyLibrary(), activities: [makePrizeActivity(94), makeGroup(90)] });
  assert(saved.ok);
  return { store, library: saved.library };
}

describe('libraryStore', () => {
  test('空存储、保存读回', () => {
    expect(loadLibrary(memoryStore())).toEqual({ ok: true, library: emptyLibrary() });
    const { store, library } = seeded();
    expect(library.rev).toBe(1);
    expect(loadLibrary(store)).toEqual({ ok: true, library });
  });

  test.each([
    '{坏',
    '{"version":3,"rev":1,"activities":[],"openId":null}',
    '{"version":2,"rev":1,"openId":null}',
    '{"version":2,"rev":1,"openId":null,"activities":[{"id":"a","name":"x","type":"prize","roster":null,"prizes":[]}]}',
  ])('损坏或版本不符 %s：报错且不覆盖', (raw) => {
    const store = memoryStore({ [STORAGE_KEY]: raw });
    expect(loadLibrary(store)).toEqual({ ok: false, error: CORRUPT, raw });
    expect(saveLibrary(store, emptyLibrary())).toEqual({ ok: false, error: CORRUPT });
    expect(store.getItem(STORAGE_KEY)).toBe(raw);
  });

  test('存储不可用', () => {
    expect(loadLibrary(null)).toEqual({ ok: false, error: FORBIDDEN, raw: null });
    expect(loadLibrary({ ...memoryStore(), getItem: throwing })).toEqual({ ok: false, error: FORBIDDEN, raw: null });
    expect(indexedDbStore()).toBeNull();
  });

  test('本地不比备份旧时不动', async () => {
    const { store, library } = seeded();
    const before = store.getItem(STORAGE_KEY);
    expect(await openStorage(store, memoryDurable(JSON.stringify({ ...library, activities: [] })).durable)).toEqual({ ok: true });
    expect(store.getItem(STORAGE_KEY)).toBe(before);
  });

  test('带权重的版本 2 数据读出时按权重排好并去掉', () => {
    const activity = makePrizeActivity(9);
    const weighted = { ...activity, prizes: activity.prizes.map((p, i) => ({ ...p, weight: 10 - i })) };
    const parsed = parseLibrary(JSON.stringify({ ...emptyLibrary(), activities: [weighted] }))!;
    const first = parsed.activities[0];
    expect(first.type === 'prize' && first.prizes.map((p) => p.id)).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect(JSON.stringify(parsed)).not.toContain('weight');
  });

  test('覆盖旧版本数据前另存副本', () => {
    const raw = legacy(4, 1);
    const store = memoryStore({ [STORAGE_KEY]: raw });
    const loaded = loadLibrary(store);
    assert(loaded.ok);
    expect(saveLibrary(store, loaded.library).ok).toBe(true);
    expect(store.getItem(BACKUP_KEY)).toBe(raw);
    expect(parseLibrary(store.getItem(STORAGE_KEY)!)!.rev).toBe(5);
  });

  test('过期的 rev 与写入失败', () => {
    const { store, library } = seeded();
    assert(saveLibrary(store, library).ok);
    expect(saveLibrary(store, library)).toEqual({ ok: false, error: STALE });
    expect(saveLibrary({ ...memoryStore(), setItem: throwing }, emptyLibrary())).toEqual({ ok: false, error: FAILED });
  });

  test('打开时先从较新的备份恢复，再升级旧版本', async () => {
    const store = memoryStore({ [STORAGE_KEY]: legacy(2, 1) });
    const backup = memoryDurable(legacy(5, 2));
    expect(await openStorage(store, backup.durable)).toEqual({ ok: true });
    const loaded = loadLibrary(store);
    assert(loaded.ok);
    expect(loaded.library.activities[0].records).toHaveLength(2);
    expect(JSON.parse(store.getItem(STORAGE_KEY)!).version).toBe(2);
    expect(backup.value()).toBe(store.getItem(STORAGE_KEY));
    expect(store.getItem(BACKUP_KEY)).toBe(legacy(5, 2));
  });

  test('打开时的异常情况', async () => {
    expect(await openStorage(memoryStore(), null)).toEqual({ ok: false, error: FORBIDDEN, raw: null });
    expect(await openStorage(memoryStore(), { read: () => Promise.reject(new Error('x')), write: async () => {} })).toEqual({ ok: false, error: FORBIDDEN, raw: null });
    expect(await openStorage(memoryStore(), memoryDurable('{坏').durable)).toEqual({ ok: false, error: CORRUPT, raw: '{坏' });
    const broken = memoryStore({ [STORAGE_KEY]: '{坏' });
    expect(await openStorage(broken, memoryDurable(legacy(9, 1)).durable)).toEqual({ ok: true });
    expect(broken.getItem(STORAGE_KEY)).toBe('{坏');
    const empty = memoryStore();
    expect(await openStorage(empty, memoryDurable(null).durable)).toEqual({ ok: true });
    expect(empty.getItem(STORAGE_KEY)).toBeNull();
  });

  test('抽奖只写目标内容', () => {
    const { store, library } = seeded();
    const first = commitDraw(store, library, 'g', new Date());
    assert(first.ok);
    expect(first.record.winners).toHaveLength(30);
    expect(first.library.activities[0]).toEqual(library.activities[0]);
    const second = commitDraw(store, first.library, 'a', new Date());
    assert(second.ok);
    expect(second.record.winners).toHaveLength(5);
    expect(second.library.activities[1]).toEqual(first.library.activities[1]);
    expect(loadLibrary(store)).toEqual({ ok: true, library: second.library });
  });

  test('抽奖失败时库不变', () => {
    const { store, library } = seeded();
    const before = store.getItem(STORAGE_KEY);
    expect(commitDraw({ ...store, setItem: throwing }, library, 'g', new Date())).toEqual({ ok: false, error: FAILED });
    expect(commitDraw(store, { ...library, rev: 0 }, 'g', new Date())).toEqual({ ok: false, error: STALE });
    expect(commitDraw(store, library, 'missing', new Date())).toEqual({ ok: false, error: '没有可以抽的项。' });
    expect(store.getItem(STORAGE_KEY)).toBe(before);
  });
});

describe('外观设置的读取', () => {
  const settings = { title: '周年庆', tagline: '', subtitle: '', logo: 'data:image/png;base64,AQID' };
  const parse = (value: unknown) => parseLibrary(JSON.stringify({ ...emptyLibrary(), settings: value }))!;

  test('合法设置原样保留', () => {
    expect(parse(settings).settings).toEqual(settings);
  });
  test('格式不对的设置丢弃，抽奖内容照常读取', () => {
    for (const bad of [{ ...settings, title: 3 }, { ...settings, logo: 'http://x/y.png' }, 'x']) {
      const library = parse(bad);
      expect(library).not.toBeNull();
      expect(library.settings).toBeUndefined();
    }
  });
});
