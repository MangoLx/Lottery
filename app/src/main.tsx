import { createRoot } from 'react-dom/client';
import { App } from './App';
import { BlockedScreen } from './App/components/BlockedScreen';
import './global.css';
import { createStage } from './stage/createStage';
import { createWall } from './stage/wall/createWall';
import { browserStore } from './storage/appStore';
import { indexedDbStore } from './storage/durable';
import { openStorage } from './storage/libraryStore';

const root = createRoot(document.getElementById('root')!);
const store = browserStore();
const durable = indexedDbStore();

// 先用落盘备份补齐上次异常退出丢掉的记录、升级旧版数据，再进入应用
void openStorage(store, durable).then((opened) => {
  root.render(
    opened.ok
      ? <App store={store} durable={durable!} createStage={createStage} createWall={createWall} />
      : <BlockedScreen message={opened.error} raw={opened.raw} />,
  );
});
