import { describe, expect, test } from 'vitest';
import { createInstanceLock, LOCK_KEY, LOCK_TTL_MS } from './instanceLock';
import { memoryStore } from './memoryStore';

function setup() {
  const store = memoryStore();
  let time = 1000;
  const now = () => time;
  return {
    store,
    advance: (ms: number) => (time += ms),
    a: createInstanceLock(store, 'a', now),
    b: createInstanceLock(store, 'b', now),
  };
}

describe('instanceLock', () => {
  test('同时只有一个持有者，过期后可被接手', () => {
    const { a, b, advance } = setup();
    expect(LOCK_TTL_MS).toBe(5000);
    expect(a.tryAcquire()).toBe(true);
    expect(b.tryAcquire()).toBe(false);
    advance(4000);
    expect(a.tryAcquire()).toBe(true);
    advance(4000);
    expect(b.tryAcquire()).toBe(false);
    advance(1001);
    expect(b.tryAcquire()).toBe(true);
    expect(a.tryAcquire()).toBe(false);
  });

  test('release 只释放自己的锁', () => {
    const { a, b, store } = setup();
    a.tryAcquire();
    b.release();
    expect(store.getItem(LOCK_KEY)).not.toBeNull();
    a.release();
    expect(b.tryAcquire()).toBe(true);
  });

  test('锁内容损坏视为空闲；存储异常视为拿不到', () => {
    const store = memoryStore({ [LOCK_KEY]: '{坏' });
    expect(createInstanceLock(store, 'a').tryAcquire()).toBe(true);
    const broken = createInstanceLock({ ...store, setItem: () => { throw new Error('x'); } }, 'z');
    expect(broken.tryAcquire()).toBe(false);
  });
});
