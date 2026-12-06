import { describe, expect, test } from 'vitest';
import * as XLSX from 'xlsx';
import { makeGroup, makeItem, makeRecord } from '../domain/testData';
import { buildGroupsFile, groupFileName, groupRows } from './exportGroups';

const at = new Date(2027, 0, 1, 19, 30, 5).toISOString();
const items = [makeItem('a', 2, '第一组', '拔河'), makeItem('b', 1, '第二组')];
const record = (id: string, names: string[], extra = {}) =>
  makeRecord({ id, name: id, item: '', total: 1, perRound: 1 }, names, { drawnAt: at, ...extra });

describe('exportGroups', () => {
  test('按分组顺序展开，撤销的不导出', () => {
    const activity = makeGroup(5, items, [record('a', ['甲', '=1+1']), record('b', ['丙'], { undone: true }), record('b', ['丁'])]);
    expect(groupRows(activity)).toEqual([
      ['序号', '组别', '说明', '姓名', '来源分组', '抽取时间'],
      [1, '第一组', '拔河', '甲', '甲组', '2027-01-01 19:30:05'],
      [2, '第一组', '拔河', '=1+1', '甲组', '2027-01-01 19:30:05'],
      [3, '第二组', '', '丁', '甲组', '2027-01-01 19:30:05'],
    ]);
    const book = XLSX.read(buildGroupsFile(activity), { type: 'array' });
    expect(book.SheetNames).toEqual(['分组名单']);
    expect(book.Sheets['分组名单'].D3).toMatchObject({ t: 's', v: '=1+1' });
  });

  test('文件名带抽奖名称，去掉不能用的字符', () => {
    expect(groupFileName('游戏/分组:A', new Date(2027, 0, 1, 9, 5))).toBe('游戏分组A-分组名单-20270101-0905.xlsx');
    expect(groupFileName('??', new Date(2027, 0, 1, 9, 5))).toBe('抽奖-分组名单-20270101-0905.xlsx');
  });
});
