/** 按字符宽度估算，让名字在卡片里排成一行。 */
export function fitName(name: string, cardW: number, base: number): number {
  const units = [...name].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 10 : 6), 0) / 10; // 用整数累加避免浮点误差
  return Math.min(base, (cardW - 8) / Math.max(units, 1));
}
