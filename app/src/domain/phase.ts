export type Phase = 'ready' | 'spinning' | 'revealing' | 'revealed' | 'finished';
export type Effect = 'spin' | 'commit' | 'advance' | 'none';

/** 重开后直接显示最后一次的结果。 */
export const initialPhase = (data: { records: { undone?: boolean }[] }): Phase => (data.records.some((r) => !r.undone) ? 'revealed' : 'ready');

/** 一次“开始 / 停 / 下一轮”按键引起的状态变化。 */
export function pressTransition(phase: Phase, hasNext: boolean): { phase: Phase; effect: Effect } {
  if (phase === 'ready' && hasNext) return { phase: 'spinning', effect: 'spin' };
  if (phase === 'spinning') return { phase: 'revealing', effect: 'commit' };
  if (phase === 'revealed') return { phase: hasNext ? 'ready' : 'finished', effect: 'advance' };
  return { phase, effect: 'none' };
}
