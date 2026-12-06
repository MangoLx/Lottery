import { useEffect, useRef, useState } from 'react';

/** 名单抽屉的开合与导出：打开时不能抽奖，Esc 或退出全屏时收起。 */
export function useNamePanel(onExport: () => void) {
  const [open, setOpenState] = useState(false);
  const openRef = useRef(false);
  const [error, setError] = useState('');

  function setOpen(next: boolean) {
    openRef.current = next;
    setOpenState(next);
    setError('');
  }

  function exportList() {
    try {
      onExport();
      setError('');
    } catch {
      setError('导出失败，请重试。');
    }
  }

  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.code === 'Escape' && openRef.current) setOpen(false);
    }
    // 全屏时按 Esc 会先被浏览器用来退出全屏，页面收不到按键，所以退出全屏时一并收起
    function onFullscreenChange() {
      if (!document.fullscreenElement && openRef.current) setOpen(false);
    }
    window.addEventListener('keydown', onEscape);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onEscape);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  return { open, openRef, error, setOpen, exportList };
}
