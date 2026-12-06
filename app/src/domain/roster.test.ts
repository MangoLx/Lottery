import { assert, describe, expect, test } from 'vitest';
import { parseRoster } from './roster';

const rows = [
  ['员工甲组', '', '外包\n姓名', '', '', '合作方'],
  ['张一', '', ' 李二 ', '', '', '王三'],
  ['赵四', '', '', '', '', '钱五'],
];

describe('parseRoster', () => {
  test('按列分组并忽略空列', () => {
    const r = parseRoster(rows);
    assert(r.ok);
    expect(r.roster.groups.map((g) => [g.id, g.label, g.enabled])).toEqual([
      ['g0', '员工甲组', true],
      ['g2', '外包姓名', true],
      ['g5', '合作方', true],
    ]);
    expect(r.roster.people.map((p) => p.name).sort()).toEqual(['张一', '李二', '王三', '赵四', '钱五'].sort());
    expect(r.roster.people.find((p) => p.name === '钱五')?.groupId).toBe('g5');
    expect(r.warnings).toEqual([]);
  });

  test('列中间空单元格跳过', () => {
    const r = parseRoster([['组'], ['甲'], [''], ['乙']]);
    assert(r.ok);
    expect(r.roster.people.map((p) => p.name)).toEqual(['甲', '乙']);
  });

  test('重名给出位置', () => {
    const r = parseRoster([['A组', 'B组'], ['张伟', ''], ['', '王芳'], ['', '张伟']]);
    expect(r).toEqual({ ok: false, error: '重名：“张伟”出现在 A 列第 2 行和 B 列第 4 行，请在 Excel 里加区分标记后重新导入。' });
  });

  test('有姓名但没表头的列给警告', () => {
    const r = parseRoster([['组', ''], ['甲', '乙'], ['丙', '丁']]);
    assert(r.ok);
    expect(r.roster.people).toHaveLength(2);
    expect(r.warnings).toEqual(['B 列有 2 个内容但没有表头，已忽略。']);
  });

  test('没有任何姓名', () => {
    expect(parseRoster([['组']])).toEqual({ ok: false, error: '没有读到任何姓名：第一行应为分组名称，下面是姓名。' });
    expect(parseRoster([])).toEqual({ ok: false, error: '没有读到任何姓名：第一行应为分组名称，下面是姓名。' });
  });
});
