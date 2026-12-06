// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { HomePage } from '.';
import { DEFAULT_APPEARANCE } from '../../../domain/appearance';
import type { Appearance } from '../../../domain/types';
import { HelpPage } from '../HelpPage';

afterEach(cleanup);

function setup(initial: Appearance = DEFAULT_APPEARANCE, fail = false) {
  const handlers = { onManage: vi.fn(), onHelp: vi.fn(), onSave: vi.fn() };
  function Host() {
    const [appearance, setAppearance] = useState(initial);
    return (
      <HomePage appearance={appearance} onManage={handlers.onManage} onHelp={handlers.onHelp}
        onAppearance={(next) => {
          handlers.onSave(next);
          if (fail) return { ok: false, error: '保存失败，本次操作未生效。' };
          setAppearance(next);
          return { ok: true };
        }} />
    );
  }
  render(<Host />);
  return handlers;
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const logoFile = (type: string) => {
  const f = new File([], 'logo', { type });
  Object.defineProperty(f, 'size', { value: 3 });
  Object.defineProperty(f, 'arrayBuffer', { value: async () => new Uint8Array([1, 2, 3]).buffer });
  return f;
};

describe('HomePage', () => {
  test('标语、标题、副标题和菜单；不带节日字样', () => {
    const { onManage, onHelp } = setup();
    screen.getByRole('heading', { name: '幸运抽奖' });
    screen.getByText('好运常在');
    screen.getByText('活动抽奖 · 游戏分组 · 现场互动');
    expect(document.body.textContent).not.toContain('年会');
    expect(screen.queryByRole('img', { name: 'Logo' })).toBeNull();
    click('开始抽奖');
    click('使用说明');
    expect(onManage).toHaveBeenCalled();
    expect(onHelp).toHaveBeenCalled();
  });

  test('改标题和上传 Logo 后保存', async () => {
    const { onSave } = setup();
    click('外观设置');
    type('主标题', '  周年庆典 ');
    type('标语', '');
    fireEvent.change(screen.getByLabelText('上传 Logo'), { target: { files: [logoFile('image/png')] } });
    await waitFor(() => screen.getByRole('img', { name: 'Logo 预览' }));
    click('保存');
    expect(onSave).toHaveBeenCalledWith({ title: '周年庆典', tagline: '', subtitle: DEFAULT_APPEARANCE.subtitle, logo: 'data:image/png;base64,AQID' });
    expect(screen.queryByRole('dialog')).toBeNull();
    screen.getByRole('heading', { name: '周年庆典' });
    expect(screen.getByRole('img', { name: 'Logo' }).getAttribute('src')).toBe('data:image/png;base64,AQID');
  });

  test('空标题和不支持的图片给出提示', async () => {
    const { onSave } = setup();
    click('外观设置');
    type('主标题', ' ');
    click('保存');
    screen.getByText('主标题须为 1～12 个字');
    fireEvent.change(screen.getByLabelText('上传 Logo'), { target: { files: [logoFile('image/gif')] } });
    await waitFor(() => screen.getByText('Logo 只支持 PNG、JPG 或 SVG'));
    expect(onSave).not.toHaveBeenCalled();
  });

  test('恢复默认、移除 Logo 与取消', () => {
    const { onSave } = setup({ title: '自定义', tagline: 'x', subtitle: 'y', logo: 'data:image/png;base64,AQID' });
    click('外观设置');
    click('移除 Logo');
    expect(screen.queryByRole('img', { name: 'Logo 预览' })).toBeNull();
    click('取消');
    expect(onSave).not.toHaveBeenCalled();
    click('外观设置');
    click('恢复默认');
    click('保存');
    expect(onSave).toHaveBeenCalledWith(DEFAULT_APPEARANCE);
  });

  test('保存失败时留在设置框并提示', () => {
    setup(DEFAULT_APPEARANCE, true);
    click('外观设置');
    type('主标题', '新标题');
    click('保存');
    screen.getByText('保存失败，本次操作未生效。');
    screen.getByRole('dialog', { name: '外观设置' });
  });
});

test('使用说明页显示交付包里的说明', () => {
  const onBack = vi.fn();
  render(<HelpPage onBack={onBack} />);
  expect(document.body.textContent).toContain('抽奖系统');
  expect(document.body.textContent).toContain('导入名单');
  click('返回主页');
  expect(onBack).toHaveBeenCalled();
});
