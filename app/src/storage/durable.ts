/**
 * 强制落盘的备份存储。localStorage 的写入在 Chrome 里是延迟刷盘的，
 * 强杀进程或断电会丢掉最近约一分钟，所以中奖记录还要用 IndexedDB 的 strict 事务写一份。
 */
export interface DurableStore {
  read(): Promise<string | null>;
  /** 返回时数据已经提交落盘 */
  write(text: string): Promise<void>;
}

const NAME = 'annual-lottery';
const TABLE = 'kv';
const KEY = 'data';

export function indexedDbStore(factory: IDBFactory | undefined = globalThis.indexedDB, timeoutMs = 3000): DurableStore | null {
  if (!factory) return null;
  let opening: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(NAME, 1);
      const timer = setTimeout(() => reject(new Error('打开本机数据库超时')), timeoutMs);
      request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
      request.onsuccess = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = () => {
        clearTimeout(timer);
        reject(request.error);
      };
    }).catch((error) => {
      opening = null;
      throw error;
    }));

  async function run<T>(mode: IDBTransactionMode, act: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(TABLE, mode, { durability: 'strict' });
      const request = act(tx.objectStore(TABLE));
      const timer = setTimeout(() => tx.abort(), timeoutMs);
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      tx.onabort = () => {
        clearTimeout(timer);
        reject(tx.error ?? new Error('写入本机数据库超时'));
      };
    });
  }

  return {
    read: async () => ((await run('readonly', (t) => t.get(KEY))) as string | undefined) ?? null,
    write: async (text) => void (await run('readwrite', (t) => t.put(text, KEY))),
  };
}
