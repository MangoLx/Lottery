import { assert, describe, expect, test } from 'vitest';
import { appearanceOf, DEFAULT_APPEARANCE, MAX_LOGO_BYTES, readLogo, validateAppearance } from './appearance';
import { emptyLibrary } from './library';

const file = (bytes: number, type: string) => {
  const f = new File([], 'logo', { type });
  Object.defineProperty(f, 'size', { value: bytes });
  Object.defineProperty(f, 'arrayBuffer', { value: async () => new Uint8Array([1, 2, 3]).buffer });
  return f;
};

describe('appearance', () => {
  test('默认外观；旧数据没有该项时用默认值', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ title: '幸运抽奖', tagline: '好运常在', subtitle: '活动抽奖 · 游戏分组 · 现场互动', logo: null });
    expect(appearanceOf(emptyLibrary())).toEqual(DEFAULT_APPEARANCE);
    expect(appearanceOf({ ...emptyLibrary(), settings: { ...DEFAULT_APPEARANCE, title: '周年庆' } }).title).toBe('周年庆');
  });

  test('主标题 1～12 字，标语和副标题可留空', () => {
    expect(validateAppearance({ ...DEFAULT_APPEARANCE, tagline: '', subtitle: '' })).toBeNull();
    expect(validateAppearance({ ...DEFAULT_APPEARANCE, title: '  ' })).toBe('主标题须为 1～12 个字');
    expect(validateAppearance({ ...DEFAULT_APPEARANCE, title: '一二三四五六七八九十一二三' })).toBe('主标题须为 1～12 个字');
  });

  test('Logo 限类型和大小，读成内嵌数据', async () => {
    expect(MAX_LOGO_BYTES).toBe(300 * 1024);
    expect(await readLogo(file(10, 'image/gif'))).toEqual({ ok: false, error: 'Logo 只支持 PNG、JPG 或 SVG' });
    expect(await readLogo(file(MAX_LOGO_BYTES + 1, 'image/png'))).toEqual({ ok: false, error: 'Logo 不能超过 300 KB' });
    const result = await readLogo(file(3, 'image/svg+xml'));
    assert(result.ok);
    expect(result.logo).toBe('data:image/svg+xml;base64,AQID');
  });
});
