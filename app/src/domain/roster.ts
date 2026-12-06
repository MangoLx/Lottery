import type { Group, Person, Roster } from './types';

export type RosterResult = { ok: true; roster: Roster; warnings: string[] } | { ok: false; error: string };

const cellText = (value: unknown) => String(value ?? '').replace(/[\r\n]+/g, '').trim();

export function columnLetter(index: number): string {
  let letters = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

/** rows[0] 对应 Excel 第 1 行（分组名），下标 0 对应 A 列。 */
export function parseRoster(rows: unknown[][]): RosterResult {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const groups: Group[] = [];
  const people: Person[] = [];
  const warnings: string[] = [];
  const seen = new Map<string, string>();

  for (let col = 0; col < width; col++) {
    const header = cellText(rows[0]?.[col]);
    const entries = rows
      .slice(1)
      .map((row, i) => ({ name: cellText(row[col]), row: i + 2 }))
      .filter((entry) => entry.name);
    if (!entries.length) continue;
    if (!header) {
      warnings.push(`${columnLetter(col)} 列有 ${entries.length} 个内容但没有表头，已忽略。`);
      continue;
    }
    const groupId = `g${col}`;
    groups.push({ id: groupId, header, label: header, enabled: true });
    for (const entry of entries) {
      const place = `${columnLetter(col)} 列第 ${entry.row} 行`;
      const first = seen.get(entry.name);
      if (first) {
        return { ok: false, error: `重名：“${entry.name}”出现在 ${first}和 ${place}，请在 Excel 里加区分标记后重新导入。` };
      }
      seen.set(entry.name, place);
      people.push({ name: entry.name, groupId });
    }
  }

  if (!people.length) return { ok: false, error: '没有读到任何姓名：第一行应为分组名称，下面是姓名。' };
  return { ok: true, roster: { groups, people }, warnings };
}
