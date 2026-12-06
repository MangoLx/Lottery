import { useState } from 'react';
import { DEFAULT_APPEARANCE, readLogo, validateAppearance } from '../../../../../domain/appearance';
import type { Appearance, Result } from '../../../../../domain/types';
import dialog from '../../../../shared/ConfirmDialog/style.module.css';
import page from '../../../../shared/page.module.css';
import styles from './style.module.css';

const FIELDS = [['title', '主标题', 12], ['tagline', '标语', 16], ['subtitle', '副标题', 40]] as const;

interface Props { appearance: Appearance; onSave: (next: Appearance) => Result<object>; onClose: () => void }

export function AppearanceDialog({ appearance, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(appearance);
  const [error, setError] = useState('');

  async function upload(file: File) {
    const result = await readLogo(file);
    setError(result.ok ? '' : result.error);
    if (result.ok) setDraft((d) => ({ ...d, logo: result.logo }));
  }

  function save() {
    const next = { ...draft, title: draft.title.trim(), tagline: draft.tagline.trim(), subtitle: draft.subtitle.trim() };
    const problem = validateAppearance(next);
    if (problem) return setError(problem);
    const result = onSave(next);
    if (!result.ok) return setError(result.error);
    onClose();
  }

  return (
    <div className={dialog.mask}>
      <div className={`${dialog.box} ${styles.box}`} role="dialog" aria-label="外观设置">
        <h2>外观设置</h2>
        {FIELDS.map(([key, label, max]) => (
          <label key={key} className={styles.field}>
            <span>{label}</span>
            <input className={page.text} aria-label={label} maxLength={max} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          </label>
        ))}
        <div className={styles.field}>
          <span>Logo</span>
          <input
            type="file" accept="image/png,image/jpeg,image/svg+xml" aria-label="上传 Logo"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void upload(file);
            }}
          />
        </div>
        {draft.logo && (
          <div className={styles.preview}>
            <img src={draft.logo} alt="Logo 预览" />
            <button type="button" className={page.secondary} onClick={() => setDraft({ ...draft, logo: null })}>移除 Logo</button>
          </div>
        )}
        <p className={page.hint}>Logo 支持 PNG、JPG、SVG，不超过 300 KB。标语和副标题可以留空。</p>
        {error && <p className={page.error}>{error}</p>}
        <div className={dialog.actions}>
          <button type="button" className={`${dialog.cancel} ${styles.reset}`} onClick={() => { setDraft(DEFAULT_APPEARANCE); setError(''); }}>恢复默认</button>
          <button type="button" className={dialog.cancel} onClick={onClose}>取消</button>
          <button type="button" className={dialog.confirm} onClick={save}>保存</button>
        </div>
      </div>
    </div>
  );
}
