// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SetupPage } from '.';
import { makePrize, makePrizeActivity, makeRoster } from '../../../domain/testData';
import type { Activity, PrizeActivity } from '../../../domain/types';
import { textFile, workbookFile } from '../../../test/workbookFile';

afterEach(cleanup);

const rows = [['甲组', '', '乙组'], ['张一', '', '王三'], ['李二', '', '赵四'], ['钱五', '', '']];
const small = () => [makePrize('a', 2, 2, '三等奖'), makePrize('b', 1, 1, '特等奖')];

function setup(initial: PrizeActivity = makePrizeActivity(10, small()), fail = false) {
  const onSave = vi.fn();
  const onStart = vi.fn();
  const onBack = vi.fn();
  function Host() {
    const [activity, setActivity] = useState(initial);
    return (
      <SetupPage
        activity={activity}
        sources={[{ id: 's', name: '游戏分组', roster: makeRoster(7) }]}
        onStart={onStart}
        onBack={onBack}
        onSave={(next: Activity) => {
          onSave(next);
          if (fail) return { ok: false, error: '保存失败，本次操作未生效。' };
          setActivity(next as PrizeActivity);
          return { ok: true };
        }}
      />
    );
  }
  render(<Host />);
  return { onSave, onStart, onBack };
}

const upload = (file: File) => fireEvent.change(screen.getByLabelText('选择名单文件'), { target: { files: [file] } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('SetupPage', () => {
  test('导入后先核对，确认才保存；未确认时不能开始', async () => {
    const { onSave } = setup({ ...makePrizeActivity(0, small()), roster: null });
    screen.getByText('请先导入名单');
    upload(workbookFile(rows));
    await screen.findByText('导入结果：共 5 人');
    expect(button('开始抽奖').disabled).toBe(true);
    screen.getByText('请先确认导入或放弃本次导入');
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('启用 乙组'));
    type('甲组 的组名', '数软员工');
    click('确认导入');
    expect(onSave.mock.calls[0][0].roster.groups.map((g: { label: string; enabled: boolean }) => [g.label, g.enabled])).toEqual([['数软员工', true], ['乙组', false]]);
    expect(button('开始抽奖').disabled).toBe(false);
  });

  test('无法识别的文件：提示且保留原名单', async () => {
    const { onSave } = setup();
    upload(textFile());
    await screen.findByText(/无法识别这个文件/);
    screen.getByText('当前名单：共 10 人');
    expect(onSave).not.toHaveBeenCalled();
  });

  test('从其他抽奖内容复制名单', () => {
    const { onSave } = setup();
    type('从其他抽奖内容复制', 's');
    screen.getByText('导入结果：共 7 人');
    click('确认导入');
    expect(onSave.mock.calls[0][0].roster).toEqual(makeRoster(7));
  });

  test('名称和奖项改完要先保存', () => {
    const { onSave, onStart } = setup();
    type('抽奖名称', '2027 年会');
    type('第1行奖品', '耳机');
    expect(button('开始抽奖').disabled).toBe(true);
    screen.getByText('请先保存设置');
    click('保存设置');
    expect(onSave.mock.calls[0][0]).toMatchObject({ name: '2027 年会' });
    expect(onSave.mock.calls[0][0].prizes[0].item).toBe('耳机');
    click('开始抽奖');
    expect(onStart).toHaveBeenCalled();
  });

  test('空名称与错误字段不能保存', () => {
    setup();
    type('抽奖名称', ' ');
    screen.getByText('请填写抽奖名称');
    expect(button('保存设置').disabled).toBe(true);
    type('抽奖名称', 'x');
    type('第1行名额', '');
    screen.getByText('“三等奖”名额须为正整数');
    expect(button('保存设置').disabled).toBe(true);
  });

  test('名额超过人数时不能开始', () => {
    setup(makePrizeActivity(2, small()));
    screen.getByText('总名额 3 超过参与人数 2');
    expect(button('开始抽奖').disabled).toBe(true);
  });

  test('有未保存修改时离开需确认', () => {
    const { onBack } = setup();
    type('第1行奖品', '耳机');
    click('返回管理');
    click('取消');
    expect(onBack).not.toHaveBeenCalled();
    click('返回管理');
    click('确认');
    expect(onBack).toHaveBeenCalled();
  });

  const drag = (from: string, to: string) => {
    fireEvent.dragStart(screen.getByLabelText(from));
    fireEvent.dragOver(screen.getByLabelText(to));
    fireEvent.drop(screen.getByLabelText(to));
  };
  const order = (onSave: ReturnType<typeof vi.fn>) => onSave.mock.calls.at(-1)![0].prizes.map((p: { name: string }) => p.name);

  test('没有权重列，拖动调整顺序', () => {
    const { onSave } = setup();
    expect(screen.queryByLabelText('第1行权重')).toBeNull();
    drag('拖动第2行', '第1行奖项名');
    expect((screen.getByLabelText('第1行奖项名') as HTMLInputElement).value).toBe('特等奖');
    click('保存设置');
    expect(order(onSave)).toEqual(['特等奖', '三等奖']);
  });

  test('只靠拖动排序，没有上移下移按钮；新增排在末尾', () => {
    const { onSave } = setup();
    expect(screen.queryByRole('button', { name: /上移|下移/ })).toBeNull();
    click('新增奖项');
    type('第3行奖项名', '加场奖');
    drag('拖动第3行', '第1行奖项名');
    click('保存设置');
    expect(order(onSave)).toEqual(['加场奖', '三等奖', '特等奖']);
  });

  test('拖动不携带文字，拖到输入框外也不会插进内容', () => {
    setup();
    const setData = vi.fn();
    fireEvent.dragStart(screen.getByLabelText('拖动第2行'), { dataTransfer: { setData } });
    expect(setData).toHaveBeenCalledTimes(1);
    expect(setData.mock.calls[0][0]).not.toMatch(/^text/);
  });

  test('没有从手柄开始拖时，落下不改变顺序', () => {
    setup();
    fireEvent.drop(screen.getByLabelText('第2行奖项名'));
    expect(button('保存设置').disabled).toBe(true);
  });

  test('保存失败显示错误并保留输入', () => {
    setup(undefined, true);
    type('第1行奖品', '耳机');
    click('保存设置');
    screen.getByText('保存失败，本次操作未生效。');
    expect((screen.getByLabelText('第1行奖品') as HTMLInputElement).value).toBe('耳机');
  });
});
