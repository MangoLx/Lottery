import { validateItems } from '../../../domain/groups';
import type { Activity, GroupActivity, Result } from '../../../domain/types';
import { SetupFrame, type RosterSource } from '../../shared/SetupFrame';
import { ItemTable } from './components/ItemTable';

interface Props {
  activity: GroupActivity;
  sources: RosterSource[];
  onSave: (next: Activity) => Result<object>;
  onStart: () => void;
  onBack: () => void;
}

export function GroupSetupPage(props: Props) {
  return (
    <SetupFrame<GroupActivity>
      {...props}
      rulesTitle="分组配置"
      hint="从上到下依次抽取，拖动行首的 ⠿ 调整顺序；抽中的人离开奖池，最后一项可以选“剩余全部”。"
      check={(draft, count) => validateItems(draft.items, count)}
      renderRules={(draft, change) => <ItemTable items={draft.items} onChange={(items) => change({ ...draft, items })} />}
    />
  );
}
