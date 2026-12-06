import { assert, describe, expect, test } from 'vitest';
import * as XLSX from 'xlsx';
import { readRosterFile, sheetRows } from './readRosterFile';

const UNKNOWN = '无法识别这个文件，请选择 Excel 文件（.xls 或 .xlsx）。网页导出的表格请先用 Excel 或 WPS 另存。';

function workbook(sheets: unknown[][][], bookType: 'biff8' | 'xlsx', origin = 'A1'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  sheets.forEach((rows, i) => {
    const ws = XLSX.utils.aoa_to_sheet([]);
    XLSX.utils.sheet_add_aoa(ws, rows, { origin });
    XLSX.utils.book_append_sheet(wb, ws, `Sheet${i + 1}`);
  });
  return XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer;
}

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

/** Excel 95 格式、GBK 编码的真实二进制（虚构姓名：甲组 / 张三 / 李四），gzip 后 base64 */
const OLD_XLS = 'H4sIAAAAAAAC/7twXvDBwo1SDxnQgB0DM8O//5wMbEhijEDMBOMIQPgg/O////8w4f+jYEiBv0D8D4pZoHE5ikcOhuVpZiAGxT8rEIPyPDsQcwAxJxBzATE3EPOMpo9hh4MYKAMsDKyMsLKEkUg9oLTWwAxhOzHkA2E22fZzMTCB7WeC1j3E6uNkhtVpwQwZDMZAWMLgxWBKsv1CUPthgBg9vNC8Ri1Aqv0o4cABzOWsrAxJRWfZQY2Ag+DSYD8QHwDiR0Acw2DGwB6cYWxc4hWsQBJwApq1gtmWkQkYynOAbEEGSbDpQmBSGEzaAnkgkFB0wMUCGiNfGB3Acr1gUglM8jGATLkFZhsyiDB8AKudAE1yrI5FmYk5cizSDBYMEkrx8frx8QpKGRlK8Uq5uUCiuFgJyH8AarMAwRekQBoVI10MGbQCE3MIuE3IFpyRmlpiyAVPUwLgNMULjjceIJnCwA9mC4LjUABYu/xZ+fGSb1KAfTxYXAssrg0mm8AiDeAaCAKaweItkPYnExe0FAFFPwsTD7RBysKw5/r1lyA+I5R/9eiJvyA+E5R/4N3pI7sY+YE1HCMo26cCYQkwOXGRn/fMjcyMGIYwAACBc4EjAAwAAA==';

async function unzip(base64: string): Promise<ArrayBuffer> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

describe('readRosterFile', () => {
  test('很老格式的中文表格：提示另存，而不是导入乱码', async () => {
    expect(readRosterFile(await unzip(OLD_XLS))).toEqual({ ok: false, error: '这是很老格式的表格，中文无法识别。请用 Excel 或 WPS 打开后另存为 .xlsx，再导入。' });
  });

  test.each(['biff8', 'xlsx'] as const)('带间隔号和重音字母的姓名不会被当成乱码（%s）', (type) => {
    const names = ['阿依古丽·买买提', 'José', 'Zoë', 'Anaïs Müller'];
    const r = readRosterFile(workbook([[['甲组'], ...names.map((n) => [n])]], type));
    assert(r.ok);
    expect(r.roster.people.map((p) => p.name)).toEqual(names);
  });

  test('工作表声明的范围远大于实际内容时只读有内容的部分', () => {
    const sheet: XLSX.WorkSheet = {
      '!ref': 'A1:Z200000',
      A1: { t: 's', v: '甲组' },
      A2: { t: 's', v: '张一' },
      C150000: { t: 's', v: '' },
    };
    expect(sheetRows(sheet)).toEqual([['甲组'], ['张一']]);
    expect(sheetRows({ '!ref': 'A1:XFD1048576' })).toEqual([]);
  });

  test.each(['biff8', 'xlsx'] as const)('读取 %s', (type) => {
    const r = readRosterFile(workbook([[['甲组', '', '乙组'], ['张一', '', '李二']]], type));
    assert(r.ok);
    expect(r.roster.groups.map((g) => g.label)).toEqual(['甲组', '乙组']);
    expect(r.roster.people.map((p) => p.name)).toEqual(['张一', '李二']);
  });

  test('数据从 B 列开始时错误提示里的列号仍正确', () => {
    const r = readRosterFile(workbook([[['甲组', '乙组'], ['张一', '张一']]], 'xlsx', 'B1'));
    expect(r).toEqual({ ok: false, error: '重名：“张一”出现在 B 列第 2 行和 C 列第 2 行，请在 Excel 里加区分标记后重新导入。' });
  });

  test('只读第一个工作表', () => {
    const r = readRosterFile(workbook([[['甲组'], ['张一']], [['乙组'], ['李二']]], 'biff8'));
    assert(r.ok);
    expect(r.roster.people.map((p) => p.name)).toEqual(['张一']);
  });

  test.each([
    ['纯文本', bytes('甲组,乙组\n张一,李二')],
    ['网页表格', bytes('<html><table><tr><td>甲组</td></tr></table></html>')],
    ['空文件', new ArrayBuffer(0)],
    ['损坏的压缩包', new Uint8Array([0x50, 0x4b, 0, 0, 0, 0, 0, 0, 0, 0]).buffer as ArrayBuffer],
  ])('%s 提示无法识别', (_name, buffer) => {
    expect(readRosterFile(buffer)).toEqual({ ok: false, error: UNKNOWN });
  });
});
