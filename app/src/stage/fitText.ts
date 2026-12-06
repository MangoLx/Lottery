export const MIN_FONT = 8;

export function fitFontSize(text: string, maxWidth: number, base: number, measure: (text: string, size: number) => number): number {
  const width = measure(text, base);
  return width <= maxWidth ? base : Math.max(MIN_FONT, (base * maxWidth) / width);
}
