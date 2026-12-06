import * as XLSX from 'xlsx';
import type { AppData } from '../domain/types';
import { prizeLabel } from '../domain/winners';

const HEADER = ['序号', '奖项', '奖品', '轮次', '姓名', '组名', '抽取时间'];

const two = (n: number) => String(n).padStart(2, '0');
const dateParts = (d: Date) => [String(d.getFullYear()), two(d.getMonth() + 1), two(d.getDate())];
const timeParts = (d: Date) => [two(d.getHours()), two(d.getMinutes()), two(d.getSeconds())];
export const localTime = (d: Date) => `${dateParts(d).join('-')} ${timeParts(d).join(':')}`;

export function winnerRows(data: AppData): (string | number)[][] {
  const rows = data.records.flatMap((record) => {
    const prize = data.prizes.find((p) => p.id === record.prizeId);
    return record.winners
      .filter((w) => w.status === 'valid')
      .map((w) => [prizeLabel(data, record), prize ? prize.item : record.prizeItem, record.roundNo, w.name, w.groupLabel, localTime(new Date(record.drawnAt))]);
  });
  return [HEADER, ...rows.map((row, i) => [i + 1, ...row])];
}

export function buildWinnersFile(data: AppData): ArrayBuffer {
  return sheetFile(winnerRows(data), '中奖名单', [6, 12, 18, 6, 14, 14, 20]);
}

export function sheetFile(rows: (string | number)[][], name: string, widths: number[]): ArrayBuffer {
  const sheet = XLSX.utils.aoa_to_sheet(rows); // 字符串一律写成文本单元格，不会变成公式
  sheet['!cols'] = widths.map((wch) => ({ wch }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, name);
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

export const fileStamp = (now: Date) => `${dateParts(now).join('')}-${timeParts(now).slice(0, 2).join('')}`;
export const exportFileName = (now: Date) => `中奖名单-${fileStamp(now)}.xlsx`;

export function downloadFile(buffer: ArrayBuffer, name: string): void {
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // 立即释放会让部分浏览器下载失败
}
