import { useLayoutEffect, useRef, useState } from 'react';

/** 容器实际尺寸；量不到时按窗口估算。 */
export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () =>
      setSize({
        width: ref.current?.clientWidth || window.innerWidth - 48,
        height: ref.current?.clientHeight || window.innerHeight - 300,
      });
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return { ref, ...size };
}
