import { useEffect, useRef, useState } from 'react';

/** 两种抽奖页共用：空格键、写盘期间锁定、卸载后不再更新。 */
export function useDrawControls(onSpace: () => void) {
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.code !== 'Space') return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
      event.preventDefault();
      if (!event.repeat) onSpace();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function commit<T>(task: () => Promise<T>, after: (result: T) => void) {
    savingRef.current = true;
    setSaving(true);
    const result = await task();
    savingRef.current = false;
    if (!alive.current) return;
    setSaving(false);
    after(result);
  }

  return { saving, savingRef, commit };
}
