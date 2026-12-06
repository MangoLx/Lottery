import type { Appearance, Library, Result } from './types';

export const DEFAULT_APPEARANCE: Appearance = { title: '幸运抽奖', tagline: '好运常在', subtitle: '活动抽奖 · 游戏分组 · 现场互动', logo: null };
export const MAX_LOGO_BYTES = 300 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];

export const appearanceOf = (library: Library): Appearance => library.settings ?? DEFAULT_APPEARANCE;

export function isAppearance(value: unknown): value is Appearance {
  const v = value as Appearance;
  return (
    !!v && typeof v.title === 'string' && typeof v.tagline === 'string' && typeof v.subtitle === 'string' &&
    (v.logo === null || (typeof v.logo === 'string' && v.logo.startsWith('data:image/')))
  );
}

export function validateAppearance(value: Appearance): string | null {
  const length = [...value.title.trim()].length;
  return length >= 1 && length <= 12 ? null : '主标题须为 1～12 个字';
}

/** 读成内嵌数据保存，离线可用；经 <img> 显示，SVG 里的脚本不会执行。 */
export async function readLogo(file: File): Promise<Result<{ logo: string }>> {
  if (!LOGO_TYPES.includes(file.type)) return { ok: false, error: 'Logo 只支持 PNG、JPG 或 SVG' };
  if (file.size > MAX_LOGO_BYTES) return { ok: false, error: 'Logo 不能超过 300 KB' };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { ok: true, logo: `data:${file.type};base64,${btoa(binary)}` };
  } catch {
    return { ok: false, error: '读取图片失败，请重新选择。' };
  }
}
