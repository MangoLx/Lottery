// 仅供测试：构造可上传的文件（jsdom 的 File 没有 arrayBuffer）
import * as XLSX from 'xlsx';

export function bytesFile(buffer: ArrayBuffer, name: string): File {
  const file = new File([], name);
  Object.defineProperty(file, 'arrayBuffer', { value: async () => buffer });
  return file;
}

export function workbookFile(rows: unknown[][]): File {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Sheet1');
  return bytesFile(XLSX.write(wb, { type: 'array', bookType: 'biff8' }) as ArrayBuffer, '名单.xls');
}

export const textFile = () => bytesFile(new TextEncoder().encode('不是表格').buffer as ArrayBuffer, '名单.xls');
