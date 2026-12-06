import { validatePrizes } from '../../../domain/prizes';
import type { Activity, PrizeActivity, Result } from '../../../domain/types';
import { SetupFrame, type RosterSource } from '../../shared/SetupFrame';
import { PrizeTable } from './components/PrizeTable';

interface Props {
  activity: PrizeActivity;
  sources: RosterSource[];
  onSave: (next: Activity) => Result<object>;
  onStart: () => void;
  onBack: () => void;
}

export function SetupPage(props: Props) {
  return (
    <SetupFrame<PrizeActivity>
      {...props}
      rulesTitle="奖项配置"
      hint="按列表从上到下抽，最后一项是压轴；拖动行首的 ⠿ 调整顺序。每轮最多 5 人。"
      check={(draft, count) => validatePrizes(draft.prizes, count, [])}
      renderRules={(draft, change) => <PrizeTable prizes={draft.prizes} onChange={(prizes) => change({ ...draft, prizes })} />}
    />
  );
}
