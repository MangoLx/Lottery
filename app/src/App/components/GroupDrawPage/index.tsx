import { useEffect, useRef, useState } from 'react';
import { groupResults, nextItem } from '../../../domain/groups';
import { initialPhase, pressTransition, type Phase } from '../../../domain/phase';
import { activeRecords } from '../../../domain/progress';
import type { DrawRecord, GroupActivity, Result } from '../../../domain/types';
import type { WallController } from '../../../stage/wall/controller';
import { ConfirmDialog } from '../../shared/ConfirmDialog';
import { DrawFooter } from '../../shared/DrawFooter';
import { NamePanel } from '../../shared/NamePanel';
import panelStyles from '../../shared/NamePanel/style.module.css';
import { RoundHeader } from '../../shared/RoundHeader';
import { useDrawControls } from '../../shared/useDrawControls';
import { useNamePanel } from '../../shared/useNamePanel';
import { GroupOverview } from './components/GroupOverview';
import styles from './style.module.css';
import { groupHeader, wallPool, wallReveal } from './view';

interface Props {
  activity: GroupActivity;
  /** last：显示最后一次结果；overview：直接看总览 */
  startAt: 'last' | 'overview';
  createWall: (canvas: HTMLCanvasElement) => WallController;
  onCommit: () => Promise<Result<{ activity: GroupActivity; record: DrawRecord }>>;
  onBack: () => void;
  onSetup: () => void;
  logo?: string | null;
  onExport: () => void;
  onUndo: () => Promise<Result<{ activity: GroupActivity }>>;
}

export function GroupDrawPage({ logo, activity, startAt, createWall, onCommit, onBack, onSetup, onExport, onUndo }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wall = useRef<WallController | null>(null);
  const [phase, setPhaseState] = useState<Phase>(() => (startAt === 'overview' ? 'finished' : initialPhase(activity)));
  const phaseRef = useRef(phase);
  const [error, setError] = useState('');
  const { saving, savingRef, commit } = useDrawControls(press);
  const panel = useNamePanel(onExport);
  const [askingUndo, setAskingUndo] = useState(false);
  const latest = activeRecords(activity.records).at(-1);

  function undoMessage(record: DrawRecord) {
    const message = `确定撤销“${record.prizeName}”？这 ${record.winners.length} 人回到奖池，该项重新抽取。`;
    const extras = activity.items.filter((i) => i.extra).map((i) => `“${i.name}”`);
    const startsOver = activeRecords(activity.records).length === 1 && extras.length > 0;
    return startsOver ? `${message}全部撤销后回到未开始，加抽的${extras.join('、')}会一并移除。` : message;
  }

  function openPanel() {
    setAskingUndo(false);
    panel.setOpen(true);
  }

  function undo() {
    setAskingUndo(false);
    panel.setOpen(false);
    setError('');
    void commit(onUndo, (result) => {
      if (!result.ok) return setError(result.error);
      wall.current!.showReady(wallPool(result.activity));
      setPhase('ready');
    });
  }

  function setPhase(next: Phase) {
    phaseRef.current = next;
    setPhaseState(next);
  }

  function showReveal(current: GroupActivity, record: DrawRecord, instant: boolean) {
    wall.current!.reveal({ ...wallReveal(current, record), instant, onDone: () => setPhase('revealed') });
  }

  useEffect(() => {
    wall.current = createWall(canvas.current!);
    const record = activeRecords(activity.records).at(-1);
    if (record && phaseRef.current !== 'finished') showReveal(activity, record, true);
    else wall.current.showReady(wallPool(activity));
    return () => wall.current?.destroy();
    // 舞台只在进入抽奖页时创建一次
  }, []);

  function press() {
    if (savingRef.current || panel.openRef.current) return;
    const upcoming = nextItem(activity);
    const { phase: next, effect } = pressTransition(phaseRef.current, !!upcoming);
    if (effect === 'none') return;
    setError('');
    if (effect === 'spin') {
      wall.current!.spin(upcoming!.count);
      setPhase(next);
    } else if (effect === 'advance') {
      wall.current!.showReady(wallPool(activity));
      setPhase(next);
    } else {
      void commit(onCommit, (result) => {
        if (!result.ok) {
          setError(result.error);
          wall.current!.showReady(wallPool(activity));
          return setPhase('ready');
        }
        setPhase(next);
        showReveal(result.activity, result.record, false);
      });
    }
  }

  const upcoming = nextItem(activity);
  const label = saving ? '请稍候' : {
    ready: '开始',
    spinning: '停',
    revealing: '揭晓中',
    revealed: upcoming ? '下一项' : '查看结果',
    finished: '抽奖结束',
  }[phase];

  return (
    <main className={styles.page}>
      <canvas ref={canvas} className={styles.canvas} />
      <RoundHeader title={activity.name} logo={logo} text={groupHeader(activity, phase)} />
      {phase === 'finished' && <GroupOverview activity={activity} error={panel.error} onExport={panel.exportList} />}
      <DrawFooter
        label={label}
        disabled={saving || phase === 'revealing' || phase === 'finished' || (phase === 'ready' && !upcoming)}
        error={error}
        onMain={press}
        canLeave={!saving && phase !== 'spinning' && phase !== 'revealing'}
        onSetup={onSetup}
        onBack={onBack}
        extra={
          <button type="button" disabled={saving || phase === 'spinning' || phase === 'revealing' || !latest} onClick={(e) => { e.currentTarget.blur(); openPanel(); }}>分组名单</button>
        }
      />
      {panel.open && (
        <NamePanel title="分组名单" groups={groupResults(activity)} error={panel.error} onExport={panel.exportList} onClose={() => panel.setOpen(false)}>
          {latest && <button type="button" className={panelStyles.undo} onClick={() => setAskingUndo(true)}>撤销最近一项</button>}
        </NamePanel>
      )}
      {panel.open && askingUndo && latest && (
        <ConfirmDialog
          messages={[undoMessage(latest)]}
          onCancel={() => setAskingUndo(false)}
          onConfirm={undo}
        />
      )}
    </main>
  );
}
