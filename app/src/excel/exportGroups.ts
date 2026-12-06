import { groupResults } from '../domain/groups';
import type { GroupActivity } from '../domain/types';
import { fileStamp, localTime, sheetFile } from './exportWinners';

const HEADER = ['序号', '组别', '说明', '姓名', '来源分组', '抽取时间'];

export function groupRows(activity: GroupActivity): (string | number)[][] {
  const rows = groupResults(activity).flatMap((group) =>
    group.winners.map((w) => [group.name, group.note, w.name, w.groupLabel, localTime(new Date(w.drawnAt))]),
  );
  return [HEADER, ...rows.map((row, i) => [i + 1, ...row])];
}

export const buildGroupsFile = (activity: GroupActivity) => sheetFile(groupRows(activity), '分组名单', [6, 14, 18, 14, 14, 20]);

export function groupFileName(activityName: string, now: Date): string {
  const safe = activityName.replace(/[\\/:*?"<>|]/g, '').trim();
  return `${safe || '抽奖'}-分组名单-${fileStamp(now)}.xlsx`;
}
