import { describe, expect, test } from 'vitest';
import * as XLSX from 'xlsx';
import { DEFAULT_PRIZES } from '../domain/prizes';
import { makeData, makeRecord } from '../domain/testData';
import { buildWinnersFile, exportFileName, winnerRows } from './exportWinners';

const [third, second] = DEFAULT_PRIZES;
const at = new Date(2027, 0, 1, 19, 30, 5).toISOString();
const HEADER = ['序号', '奖项', '奖品', '轮次', '姓名', '组名', '抽取时间'];

describe('exportWinners', () => {
  test('按抽取先后展开，作废的人不导出', () => {
    const first = makeRecord(third, ['甲', '乙'], { drawnAt: at });
    first.winners[1].status = 'void';
    const data = makeData(5, DEFAULT_PRIZES, [first, makeRecord(second, ['丙'], { drawnAt: at, roundNo: 2 })]);
    expect(winnerRows(data)).toEqual([
      HEADER,
      [1, '三等奖', '', 1, '甲', '甲组', '2027-01-01 19:30:05'],
      [2, '二等奖', '', 2, '丙', '甲组', '2027-01-01 19:30:05'],
    ]);
  });

  test('仍存在的奖项取当前值，已删除的取记录快照', () => {
    const record = makeRecord(third, ['甲'], { prizeItem: '旧奖品', drawnAt: at });
    const renamed = [{ ...third, name: '幸运奖', item: '耳机' }];
    expect(winnerRows(makeData(5, renamed, [record]))[1].slice(1, 3)).toEqual(['幸运奖', '耳机']);
    expect(winnerRows(makeData(5, [second], [record]))[1].slice(1, 3)).toEqual(['三等奖', '旧奖品']);
  });

  test('以等号开头的姓名按文本导出', () => {
    const data = makeData(5, DEFAULT_PRIZES, [makeRecord(third, ['=1+1'], { drawnAt: at })]);
    const book = XLSX.read(buildWinnersFile(data), { type: 'array' });
    expect(book.SheetNames).toEqual(['中奖名单']);
    const cell = book.Sheets['中奖名单'].E2;
    expect([cell.t, cell.v, cell.f]).toEqual(['s', '=1+1', undefined]);
  });

  test('文件名带时间', () => {
    expect(exportFileName(new Date(2027, 0, 1, 9, 5))).toBe('中奖名单-20270101-0905.xlsx');
  });
});
