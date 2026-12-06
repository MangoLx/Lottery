// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, test, vi } from 'vitest';
import { LockedPage } from '.';
import { makeGroup, makePrizeActivity, makeRecord, makePrize } from '../../../domain/testData';
import type { Activity, Result } from '../../../domain/types';

afterEach(cleanup);

const prize = makePrize('a', 2, 2, '三等奖');
const running = (people = 10) => makePrizeActivity(people, [prize], [makeRecord(prize, ['测试员1', '测试员2'])]);

function setup(activity: Activity) {
  const results: Result<{ activity: Activity }>[] = [];
  const onAppend = vi.fn((apply: (current: Activity) => Result<{ activity: Activity }>) => {
    const result = apply(activity);
    results.push(result);
    return result;
  });
  render(<LockedPage activity={activity} onAppend={onAppend} onBack={() => {}} />);
  return { onAppend, results };
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('LockedPage', () => {
  test('只读：没有名单导入和规则输入', () => {
    setup(running());
    screen.getByText('年会抽奖 · 设置（已开始，只读）');
    screen.getByText('三等奖');
    expect(screen.queryByLabelText('选择名单文件')).toBeNull();
    expect(screen.queryByLabelText('第1行名额')).toBeNull();
    expect(screen.queryByLabelText('抽奖名称')).toBeNull();
  });

  test('奖项加抽要确认', () => {
    const { onAppend, results } = setup(running());
    type('加抽奖项名', '补抽');
    type('加抽名额', '1');
    click('加抽');
    screen.getByText(/确定加抽“补抽”/);
    click('取消');
    expect(onAppend).not.toHaveBeenCalled();
    click('加抽');
    click('确认');
    const result = results[0];
    assert(result.ok);
    expect(result.activity.type === 'prize' && result.activity.prizes.at(-1)).toMatchObject({ name: '补抽', total: 1, extra: true });
  });

  test('填写有误直接提示', () => {
    const { onAppend } = setup(running());
    click('加抽');
    screen.getByText('名称不能为空');
    expect(onAppend).not.toHaveBeenCalled();
  });

  test('分组加抽支持剩余全部', () => {
    const base = makeGroup(90, [{ id: 'x', name: '第一组', note: '', count: 30 }]);
    const { results } = setup({ ...base, records: [makeRecord({ ...prize, id: 'x' }, ['测试员1'])] });
    type('加抽名称', '末组');
    fireEvent.click(screen.getByLabelText('加抽剩余全部'));
    click('加抽');
    click('确认');
    const result = results[0];
    assert(result.ok);
    expect(result.activity.type === 'group' && result.activity.items.at(-1)).toMatchObject({ name: '末组', count: 'rest' });
  });

  test('奖池空了不能加抽', () => {
    setup(running(2));
    screen.getByText('奖池已没有人，无法加抽。');
    expect((screen.getByRole('button', { name: '加抽' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
