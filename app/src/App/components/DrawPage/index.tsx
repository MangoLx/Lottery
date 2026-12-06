import { useEffect, useRef, useState } from 'react';
import { initialPhase, pressTransition, type Phase } from '../../../domain/phase';
import { isTopPrize, nextRound } from '../../../domain/progress';
import type { AppData, DrawRecord } from '../../../domain/types';
import { winnerGroups } from '../../../domain/winners';
import type { StageController } from '../../../stage/controller';
import { DrawFooter } from '../../shared/DrawFooter';
import { RoundHeader } from '../../shared/RoundHeader';
import { NamePanel } from '../../shared/NamePanel';
import { useDrawControls } from '../../shared/useDrawControls';
import { useNamePanel } from '../../shared/useNamePanel';
import { ResultSummary } from './components/ResultSummary';
import { headerText } from './header';
import { readyPool, revealInput } from './stageInput';
import styles from './style.module.css';

interface Props {
  data: AppData;
  /** last：显示最后一次结果；overview：直接看总表 */
  startAt: 'last' | 'overview';
  onSetup: () => void;
  logo?: string | null;
  createStage: (canvas: HTMLCanvasElement) => StageController;
  onCommit: () => Promise<{ ok: true; data: AppData; record: DrawRecord } | { ok: false; error: string }>;
  onBack: () => void;
  onExport: () => void;
}

export function DrawPage({ logo, data, startAt, createStage, onCommit, onBack, onSetup, onExport }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<StageController | null>(null);
  const [phase, setPhaseState] = useState<Phase>(() => (startAt === 'overview' ? 'finished' : initialPhase(data)));
  const phaseRef = useRef(phase); // 同一帧内的连续按键也要看到最新状态
  const [error, setError] = useState('');
  const { saving, savingRef, commit } = useDrawControls(press);
  const panel = useNamePanel(onExport);

  function setPhase(next: Phase) {
    phaseRef.current = next;
    setPhaseState(next);
  }

  function showReveal(current: AppData, record: DrawRecord, instant: boolean) {
    stage.current!.reveal({
      ...revealInput(current, record),
      long: isTopPrize(current.prizes, record.prizeId),
      instant,
      onDone: () => setPhase('revealed'),
    });
  }

  useEffect(() => {
    stage.current = createStage(canvas.current!);
    const record = data.records.at(-1);
    if (record && phaseRef.current !== 'finished') showReveal(data, record, true);
    else stage.current.showReady(readyPool(data));
    return () => stage.current?.destroy();
    // 舞台只在进入抽奖页时创建一次
  }, []);

  function press() {
    if (savingRef.current || panel.openRef.current) return;
    const { phase: next, effect } = pressTransition(phaseRef.current, !!nextRound(data));
    if (effect === 'none') return;
    setError('');
    if (effect === 'spin') {
      stage.current!.spin();
      setPhase(next);
    } else if (effect === 'advance') {
      stage.current!.showReady(readyPool(data));
      setPhase(next);
    } else {
      void commit(onCommit, (result) => {
        if (!result.ok) {
          setError(result.error);
          stage.current!.showReady(readyPool(data));
          return setPhase('ready');
        }
        setPhase(next); // 记录已写入并落盘，成功才揭晓
        showReveal(result.data, result.record, false);
      });
    }
  }

  const upcoming = nextRound(data);
  const label = saving ? '揭晓中' : {
    ready: '开始抽奖',
    spinning: '停',
    revealing: '揭晓中',
    revealed: upcoming ? '下一轮' : '查看总表',
    finished: '抽奖结束',
  }[phase];
  const disabled = saving || phase === 'revealing' || phase === 'finished' || (phase === 'ready' && !upcoming);
  const busy = phase === 'spinning' || phase === 'revealing';

  return (
    <main className={styles.page}>
      <canvas ref={canvas} className={styles.canvas} />
      <RoundHeader title={data.title} logo={logo} text={headerText(data, phase)} />
      {phase === 'finished' && <ResultSummary data={data} error={panel.error} onExport={panel.exportList} />}
      <DrawFooter
        label={label}
        disabled={disabled}
        error={error}
        onMain={press}
        canLeave={!busy && !saving}
        onSetup={onSetup}
        onBack={onBack}
        extra={
          <button type="button" disabled={busy || saving || !data.records.length} onClick={(e) => { e.currentTarget.blur(); panel.setOpen(true); }}>中奖名单</button>
        }
      />
      {panel.open && (
        <NamePanel
          title="中奖名单"
          groups={winnerGroups(data).map((g) => ({ id: g.prizeId, name: g.prizeName, names: g.names }))}
          error={panel.error}
          onExport={panel.exportList}
          onClose={() => panel.setOpen(false)}
        />
      )}
    </main>
  );
}
