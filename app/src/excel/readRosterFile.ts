import * as XLSX from 'xlsx';
import { parseRoster, type RosterResult } from '../domain/roster';

const UNKNOWN = '无法识别这个文件，请选择 Excel 文件（.xls 或 .xlsx）。网页导出的表格请先用 Excel 或 WPS 另存。';

const TOO_OLD = '这是很老格式的表格，中文无法识别。请用 Excel 或 WPS 打开后另存为 .xlsx，再导入。';

/**
 * 为了减小体积没有带旧版编码表（Excel 97 起文字是统一编码，用不到）。
 * 更老的中文表格会读成成对出现的西欧字符；单个的间隔号、重音字母属于正常姓名。
 */
const isGarbled = (rows: unknown[][]) => rows.some((row) => row.some((cell) => /[\u0080-\u00ff]{2}|\ufffd/.test(String(cell))));

/** SheetJS 会把任意文本当 CSV 读，所以先认文件头：旧版 .xls 或 zip（.xlsx）。 */
function looksLikeExcel(buffer: ArrayBuffer): boolean {
  const head = Array.from(new Uint8Array(buffer.slice(0, 4)));
  const ole = [0xd0, 0xcf, 0x11, 0xe0].every((b, i) => head[i] === b);
  return ole || (head[0] === 0x50 && head[1] === 0x4b);
}

/** 按实际有内容的单元格取行（从 A1 起）。有些表格声明的范围会大到整张表，照读会卡死页面。 */
export function sheetRows(sheet: XLSX.WorkSheet): unknown[][] {
  let lastRow = -1;
  let lastCol = -1;
  for (const key of Object.keys(sheet)) {
    if (key.startsWith('!') || String(sheet[key].v ?? '').trim() === '') continue;
    const { r, c } = XLSX.utils.decode_cell(key);
    lastRow = Math.max(lastRow, r);
    lastCol = Math.max(lastCol, c);
  }
  if (lastRow < 0) return [];
  const range = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: lastRow, c: lastCol } });
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true, range });
}

export function readRosterFile(buffer: ArrayBuffer): RosterResult {
  if (!looksLikeExcel(buffer)) return { ok: false, error: UNKNOWN };
  try {
    const book = XLSX.read(buffer, { type: 'array' });
    const sheet = book.Sheets[book.SheetNames[0]];
    if (!sheet) return { ok: false, error: UNKNOWN };
    const rows = sheetRows(sheet);
    return isGarbled(rows) ? { ok: false, error: TOO_OLD } : parseRoster(rows);
  } catch {
    return { ok: false, error: UNKNOWN };
  }
}
