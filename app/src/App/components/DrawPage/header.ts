import type { Phase } from '../../../domain/phase';
import { drawnCount, nextRound, roundAfter } from '../../../domain/progress';
import type { AppData, RoundPlan } from '../../../domain/types';
import type { HeaderText } from '../../shared/RoundHeader';

const describeNext = (plan: RoundPlan | null) => (plan ? `下一轮：${plan.prize.name} 第 ${plan.roundNo} 轮` : '这是最后一轮');
const roundLine = (no: number, total: number, count: number) => `第 ${no} / ${total} 轮 · 本轮 ${count} 人`;

export function headerText(data: AppData, phase: Phase): HeaderText {
  const upcoming = nextRound(data);
  const record = data.records.at(-1);
  if ((phase === 'revealing' || phase === 'revealed') && record) {
    const prize = data.prizes.find((p) => p.id === record.prizeId);
    const left = prize ? Math.max(0, prize.total - drawnCount(data.records, prize.id)) : 0;
    return {
      prizeName: record.prizeName,
      prizeItem: record.prizeItem,
      line: roundLine(record.roundNo, record.roundNo + (prize ? Math.ceil(left / prize.perRound) : 0), record.winners.length),
      nextLine: describeNext(upcoming),
    };
  }
  if (phase === 'finished' || !upcoming) return { prizeName: '全部抽奖结束', prizeItem: '', line: '', nextLine: '' };
  return {
    prizeName: upcoming.prize.name,
    prizeItem: upcoming.prize.item,
    line: roundLine(upcoming.roundNo, upcoming.roundsTotal, upcoming.count),
    nextLine: describeNext(roundAfter(data, upcoming)),
  };
}
