import { useEffect, useState } from 'react';
import { activityStatus, applyEdit, clearActivity, copyActivity, createActivity } from '../domain/activities';
import { appearanceOf, DEFAULT_APPEARANCE } from '../domain/appearance';
import { undoLast, validateItems } from '../domain/groups';
import { toAppData } from '../domain/library';
import { validatePrizes } from '../domain/prizes';
import { activeRecords, participants } from '../domain/progress';
import type { Activity, GroupActivity, Library, PrizeActivity, Result } from '../domain/types';
import { buildGroupsFile, groupFileName } from '../excel/exportGroups';
import { buildWinnersFile, downloadFile, exportFileName } from '../excel/exportWinners';
import type { StageController } from '../stage/controller';
import type { WallController } from '../stage/wall/controller';
import { FAILED, type KeyValueStore } from '../storage/appStore';
import type { DurableStore } from '../storage/durable';
import { commitDraw, loadLibrary, replaceActivity, saveLibrary } from '../storage/libraryStore';
import { BlockedScreen } from './components/BlockedScreen';
import { DrawPage } from './components/DrawPage';
import { GroupDrawPage } from './components/GroupDrawPage';
import { GroupSetupPage } from './components/GroupSetupPage';
import { HelpPage } from './components/HelpPage';
import { HomePage } from './components/HomePage';
import type { Apply } from './components/LockedPage/components/AppendForm';
import { LockedPage } from './components/LockedPage';
import { ManagePage } from './components/ManagePage';
import { SetupPage } from './components/SetupPage';
import { useInstanceLock } from './useInstanceLock';

const ELSEWHERE = '抽奖页面已在别处打开，本页暂停操作。关闭另一个页面后几秒内自动恢复。';

type Route =
  | { name: 'home' }
  | { name: 'help' }
  | { name: 'manage' }
  | { name: 'setup'; id: string }
  | { name: 'draw'; id: string; startAt: 'last' | 'overview' };

/** 名单和规则齐全，可以直接开抽 */
function ready(a: Activity) {
  if (!a.roster) return false;
  const count = participants(a.roster).length;
  return !(a.type === 'prize' ? validatePrizes(a.prizes, count, a.records) : validateItems(a.items, count)).errors.length;
}

interface Props {
  store: KeyValueStore | null;
  durable: DurableStore;
  createStage: (canvas: HTMLCanvasElement) => StageController;
  createWall: (canvas: HTMLCanvasElement) => WallController;
  now?: () => Date;
  download?: (buffer: ArrayBuffer, name: string) => void;
}

export function App({ store, durable, createStage, createWall, now = () => new Date(), download = downloadFile }: Props) {
  const [loaded, setLoaded] = useState(() => loadLibrary(store));
  const [route, setRoute] = useState<Route>(() => {
    // 上次异常退出时停在抽奖画面：直接回去
    const open = loaded.ok ? loaded.library.activities.find((a) => a.id === loaded.library.openId) : undefined;
    return open && (activeRecords(open.records).length || ready(open)) ? { name: 'draw', id: open.id, startAt: 'last' } : { name: 'home' };
  });
  const [error, setError] = useState('');
  const { owned, holds } = useInstanceLock(store);

  // 暂停期间别的页面可能改过数据，拿回控制权时重新读取
  useEffect(() => {
    if (owned) setLoaded(loadLibrary(store));
  }, [owned, store]);

  const title = (loaded.ok ? appearanceOf(loaded.library) : DEFAULT_APPEARANCE).title;
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (!loaded.ok) return <BlockedScreen message={loaded.error} raw={loaded.raw} />;
  if (!owned) return <BlockedScreen message={ELSEWHERE} />;

  const library = loaded.library;
  const appearance = appearanceOf(library);
  const find = (id: string) => library.activities.find((a) => a.id === id);
  const accept = (next: Library) => setLoaded({ ok: true, library: next });
  const backUp = (next: Library) => durable.write(JSON.stringify(next));

  function save(next: Library) {
    if (!holds()) return { ok: false as const, error: ELSEWHERE };
    const result = saveLibrary(store, next);
    if (result.ok) {
      accept(result.library);
      void backUp(result.library).catch(() => {}); // 备份不可写时，下一次抽奖会明确报错
    }
    return result;
  }

  /** 保存并切换画面；保存失败则留在原处并提示 */
  function go(next: Route, changed: Library = library) {
    const openId = next.name === 'draw' ? next.id : null;
    if (changed !== library || openId !== library.openId) {
      const result = save({ ...changed, openId });
      if (!result.ok) return setError(result.error);
    }
    setError('');
    setRoute(next);
  }

  function enter(id: string) {
    const a = find(id)!;
    const status = activityStatus(a);
    if (status === 'idle' && !ready(a)) return go({ name: 'setup', id });
    go({ name: 'draw', id, startAt: status === 'done' ? 'overview' : 'last' });
  }

  function saveActivity(next: Activity) {
    const edited = applyEdit(find(next.id)!, next); // 开始之后只读
    return edited.ok ? save(replaceActivity(library, edited.activity)) : edited;
  }

  function append(id: string, apply: Apply) {
    const result = apply(find(id)!); // 对库里最新的内容做追加
    if (!result.ok) return result;
    const saved = save(replaceActivity(library, result.activity));
    return saved.ok ? result : saved;
  }

  /** 影响结果的改动：写入后必须确认落盘，否则撤回并报错 */
  async function durably<T extends { library: Library }>(change: () => Result<T>): Promise<Result<T>> {
    if (!holds()) return { ok: false, error: ELSEWHERE };
    const result = change();
    if (!result.ok) return result;
    try {
      await backUp(result.library);
    } catch {
      const reverted = saveLibrary(store, { ...library, rev: result.library.rev });
      if (reverted.ok) accept(reverted.library);
      return { ok: false, error: FAILED };
    }
    accept(result.library);
    return result;
  }

  const stored = (from: Library, id: string) => from.activities.find((a) => a.id === id)!;

  const commit = (id: string) => durably(() => commitDraw(store, library, id, now()));

  const undo = (id: string) =>
    durably(() => {
      const result = undoLast(find(id) as GroupActivity);
      if (!result.ok) return result;
      return saveLibrary(store, replaceActivity(library, result.activity));
    });

  const manage = () => (
    <ManagePage
      library={library}
      error={error}
      onHome={() => go({ name: 'home' })}
      onCreate={(type, name) => {
        const created = createActivity(type, name, now());
        go({ name: 'setup', id: created.id }, { ...library, activities: [...library.activities, created] });
      }}
      onEnter={enter}
      onSetup={(id) => go({ name: 'setup', id })}
      onCopy={(id) => {
        const index = library.activities.findIndex((a) => a.id === id);
        const activities = [...library.activities];
        activities.splice(index + 1, 0, copyActivity(activities[index], now()));
        go({ name: 'manage' }, { ...library, activities });
      }}
      onClear={(id) => go({ name: 'manage' }, replaceActivity(library, clearActivity(find(id)!)))}
      onDelete={(id) => go({ name: 'manage' }, { ...library, activities: library.activities.filter((a) => a.id !== id) })}
    />
  );

  if (route.name === 'home') {
    return (
      <HomePage
        appearance={appearance}
        onManage={() => go({ name: 'manage' })}
        onHelp={() => go({ name: 'help' })}
        onAppearance={(next) => save({ ...library, settings: next })}
      />
    );
  }
  if (route.name === 'help') return <HelpPage onBack={() => go({ name: 'home' })} />;
  if (route.name === 'manage') return manage();

  const activity = find(route.id);
  if (!activity) return manage();
  const back = () => go({ name: 'manage' });

  if (route.name === 'setup') {
    if (activityStatus(activity) !== 'idle') return <LockedPage key={activity.id} activity={activity} onAppend={(apply) => append(activity.id, apply)} onBack={back} />;
    const props = {
      sources: library.activities.flatMap((a) => (a.id !== activity.id && a.roster ? [{ id: a.id, name: a.name, roster: a.roster }] : [])),
      onSave: saveActivity,
      onStart: () => go({ name: 'draw', id: activity.id, startAt: 'last' }),
      onBack: back,
    };
    return activity.type === 'prize'
      ? <SetupPage key={activity.id} activity={activity} {...props} />
      : <GroupSetupPage key={activity.id} activity={activity} {...props} />;
  }

  const toSetup = () => go({ name: 'setup', id: activity.id });
  if (activity.type === 'group') {
    return (
      <GroupDrawPage
        key={activity.id}
        activity={activity}
        startAt={route.startAt}
        logo={appearance.logo}
        createWall={createWall}
        onBack={back}
        onSetup={toSetup}
        onCommit={async () => {
          const result = await commit(activity.id);
          return result.ok ? { ok: true, record: result.record, activity: stored(result.library, activity.id) as GroupActivity } : result;
        }}
        onUndo={async () => {
          const result = await undo(activity.id);
          return result.ok ? { ok: true, activity: stored(result.library, activity.id) as GroupActivity } : result;
        }}
        onExport={() => download(buildGroupsFile(activity), groupFileName(activity.name, now()))}
      />
    );
  }
  const data = toAppData(activity, library.rev);
  return (
    <DrawPage
      key={activity.id}
      data={data}
      startAt={route.startAt}
      logo={appearance.logo}
      createStage={createStage}
      onBack={back}
      onSetup={toSetup}
      onExport={() => download(buildWinnersFile(data), exportFileName(now()))}
      onCommit={async () => {
        const result = await commit(activity.id);
        if (!result.ok) return result;
        return { ok: true, record: result.record, data: toAppData(stored(result.library, activity.id) as PrizeActivity, result.library.rev) };
      }}
    />
  );
}
