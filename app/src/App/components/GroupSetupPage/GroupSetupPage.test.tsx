// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { GroupSetupPage } from '.';
import { makeGroup } from '../../../domain/testData';
import type { Activity, GroupActivity } from '../../../domain/types';

afterEach(cleanup);

function setup(initial: GroupActivity = makeGroup(90)) {
  const onSave = vi.fn();
  function Host() {
    const [activity, setActivity] = useState(initial);
    return (
      <GroupSetupPage activity={activity} sources={[]} onStart={() => {}} onBack={() => {}}
        onSave={(next: Activity) => { onSave(next); setActivity(next as GroupActivity); return { ok: true }; }} />
    );
  }
  render(<Host />);
  return { onSave };
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const drag = (from: string, to: string) => {
  fireEvent.dragStart(screen.getByLabelText(from));
  fireEvent.drop(screen.getByLabelText(to));
};
const saved = (onSave: ReturnType<typeof vi.fn>) => onSave.mock.calls.at(-1)![0].items.map((i: { name: string; count: number | string }) => [i.name, i.count]);

describe('GroupSetupPage', () => {
  test('默认三组可直接开始', () => {
    setup();
    expect(button('开始抽奖').disabled).toBe(false);
    expect((screen.getByLabelText('第3行剩余全部') as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText('第1行剩余全部')).toBeNull();
  });

  test('新增插在“剩余全部”前，可拖动和删除', () => {
    const { onSave } = setup();
    click('新增一项');
    type('第3行名称', '加赛组');
    type('第3行人数', '5');
    expect(screen.queryByRole('button', { name: /上移|下移/ })).toBeNull();
    drag('拖动第3行', '第2行名称');
    click('删除第1行');
    click('保存设置');
    expect(saved(onSave)).toEqual([['加赛组', 5], ['第二组', 30], ['第三组', 'rest']]);
  });

  test('“剩余全部”被拖到中间时报错', () => {
    setup();
    drag('拖动第3行', '第2行名称');
    screen.getByText('只有最后一项可以选“剩余全部”');
    expect(button('开始抽奖').disabled).toBe(true);
  });

  test('取消“剩余全部”后填人数', () => {
    const { onSave } = setup();
    fireEvent.click(screen.getByLabelText('第3行剩余全部'));
    type('第3行人数', '30');
    click('保存设置');
    expect(saved(onSave)[2]).toEqual(['第三组', 30]);
  });

  test('拖动调整分组顺序', () => {
    const { onSave } = setup();
    drag('拖动第2行', '第1行名称');
    click('保存设置');
    expect(saved(onSave).map((i: [string, unknown]) => i[0])).toEqual(['第二组', '第一组', '第三组']);
  });

  test('超过人数不能开始', () => {
    setup(makeGroup(40));
    screen.getByText('固定人数之和 60 超过参与人数 40');
    expect(button('开始抽奖').disabled).toBe(true);
  });
});
