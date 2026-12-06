import { expect, test } from 'vitest';
import { moveItem } from './rowOrder';

test('把一项移到目标位置，不改原数组', () => {
  const list = ['a', 'b', 'c', 'd'];
  expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(moveItem(list, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
  expect(moveItem(list, 1, 1)).toEqual(list);
  expect(moveItem(list, 5, 0)).toEqual(list);
  expect(list).toEqual(['a', 'b', 'c', 'd']);
});
