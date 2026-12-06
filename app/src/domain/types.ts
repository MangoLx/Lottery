export interface Group { id: string; header: string; label: string; enabled: boolean }
export interface Person { name: string; groupId: string }
export interface Roster { groups: Group[]; people: Person[] }
export interface Prize { id: string; name: string; item: string; total: number; perRound: number; extra?: boolean }
export interface Winner { name: string; groupLabel: string; status: 'valid' | 'void' }
export interface DrawRecord {
  id: string;
  kind: 'round' | 'redraw';
  prizeId: string;
  prizeName: string;
  prizeItem: string;
  roundNo: number;
  winners: Winner[];
  drawnAt: string;
  /** 分组抽奖“撤销最近一项”：记录保留但不算数 */
  undone?: boolean;
}
export interface AppData { version: 1; rev: number; title: string; roster: Roster | null; prizes: Prize[]; records: DrawRecord[] }
export interface RoundPlan { prize: Prize; roundNo: number; roundsTotal: number; count: number }

/** 分组抽奖的一项；'rest' 表示池中剩余全部。 */
export interface GroupItem { id: string; name: string; note: string; count: number | 'rest'; extra?: boolean }
interface ActivityBase { id: string; name: string; createdAt: string; roster: Roster | null; records: DrawRecord[] }
export interface PrizeActivity extends ActivityBase { type: 'prize'; prizes: Prize[] }
export interface GroupActivity extends ActivityBase { type: 'group'; items: GroupItem[] }
export type Activity = PrizeActivity | GroupActivity
/** 主页和抽奖画面的外观；与各抽奖内容无关。 */
export interface Appearance { title: string; tagline: string; subtitle: string; logo: string | null }
export interface Library { version: 2; rev: number; activities: Activity[]; openId: string | null; settings?: Appearance }
export type Result<T> = ({ ok: true } & T) | { ok: false; error: string }
