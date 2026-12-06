import type { KeyValueStore } from './appStore';

export const LOCK_KEY = 'annual-lottery:lock';
export const LOCK_TTL_MS = 5000;

export interface InstanceLock {
  /** 取得或续期；返回 false 表示另一个页面正持有。 */
  tryAcquire(): boolean;
  release(): void;
}

export function createInstanceLock(store: KeyValueStore, ownerId: string, now: () => number = Date.now): InstanceLock {
  const holder = (): { owner: string; at: number } | null => {
    try {
      return JSON.parse(store.getItem(LOCK_KEY) ?? 'null');
    } catch {
      return null;
    }
  };
  return {
    tryAcquire() {
      const current = holder();
      if (current && current.owner !== ownerId && now() - current.at <= LOCK_TTL_MS) return false;
      try {
        store.setItem(LOCK_KEY, JSON.stringify({ owner: ownerId, at: now() }));
        return holder()?.owner === ownerId;
      } catch {
        return false;
      }
    },
    release() {
      if (holder()?.owner === ownerId) store.removeItem(LOCK_KEY);
    },
  };
}
