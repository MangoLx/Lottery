// 仅供测试：内存版存储
import type { KeyValueStore } from './appStore';
import type { DurableStore } from './durable';

export function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const store: KeyValueStore = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => void values.set(k, v),
    removeItem: (k) => void values.delete(k),
  };
  return store;
}

export function memoryDurable(initial: string | null) {
  let value = initial;
  const durable: DurableStore = {
    read: async () => value,
    write: async (text) => void (value = text),
  };
  return { durable, value: () => value };
}
