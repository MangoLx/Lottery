export interface StagePerson { name: string }

export interface RevealInput {
  /** 球上的人，必须包含 winners */
  pool: StagePerson[];
  winners: StagePerson[];
  /** 中奖卡上显示的奖项名 */
  prizeName: string;
  long: boolean;
  /** true：直接画最终状态（重开续上） */
  instant: boolean;
  onDone: () => void;
}

export interface StageController {
  showReady(pool: StagePerson[]): void;
  spin(): void;
  reveal(input: RevealInput): void;
  destroy(): void;
}
