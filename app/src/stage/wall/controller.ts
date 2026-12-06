import type { StagePerson } from '../controller';

export interface WallRevealInput {
  /** 墙上的人，必须包含 winners */
  pool: StagePerson[];
  winners: StagePerson[];
  /** true：直接画最终状态（重开续上） */
  instant: boolean;
  onDone: () => void;
}

export interface WallController {
  showReady(pool: StagePerson[]): void;
  /** count 为本项要抽的人数，决定光点数量 */
  spin(count: number): void;
  reveal(input: WallRevealInput): void;
  destroy(): void;
}
