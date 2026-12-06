import { useRef, useState, type DragEvent } from 'react';

/** 把第 from 项移到第 to 项的位置；下标越界时原样返回。 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** 表格行拖拽排序（浏览器自带拖放，file:// 下可用）。只能从行首手柄拖起，输入框仍可正常选字。 */
export function useRowDrag<T>(list: T[], onChange: (next: T[]) => void) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const end = () => {
    from.current = null;
    setOver(null);
  };
  return {
    handle: (index: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => {
        from.current = index;
        // Firefox 需要有数据才会开始拖；用自定义类型，拖到表格外的输入框上不会插进文字
        e.dataTransfer?.setData('application/x-lottery-row', String(index));
      },
      onDragEnd: end,
    }),
    row: (index: number) => ({
      'data-over': over === index ? true : undefined,
      onDragOver: (e: DragEvent) => {
        if (from.current === null) return;
        e.preventDefault();
        setOver(index);
      },
      onDrop: (e: DragEvent) => {
        if (from.current === null) return;
        e.preventDefault();
        onChange(moveItem(list, from.current, index));
        end();
      },
    }),
  };
}
