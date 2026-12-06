import { useEffect, useState } from 'react';
import type { KeyValueStore } from '../storage/appStore';
import { createInstanceLock } from '../storage/instanceLock';

/** 同一浏览器只允许一个页面操作；每秒续期。 */
export function useInstanceLock(store: KeyValueStore | null) {
  const [lock] = useState(() => (store ? createInstanceLock(store, `${Date.now()}-${Math.random()}`) : null));
  const [owned, setOwned] = useState(() => lock?.tryAcquire() ?? false);

  useEffect(() => {
    if (!lock) return;
    const tick = () => setOwned(lock.tryAcquire());
    tick();
    const timer = window.setInterval(tick, 1000);
    const release = () => lock.release();
    window.addEventListener('pagehide', release);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', release);
      lock.release();
    };
  }, [lock]);

  return { owned, holds: () => lock?.tryAcquire() ?? false };
}
