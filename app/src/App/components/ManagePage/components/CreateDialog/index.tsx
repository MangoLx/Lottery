import { useState } from 'react';
import type { Activity } from '../../../../../domain/types';
import dialog from '../../../../shared/ConfirmDialog/style.module.css';
import page from '../../../../shared/page.module.css';

export const TYPE_NAMES: Record<Activity['type'], string> = { prize: '奖项抽奖', group: '分组抽奖' };

export function CreateDialog({ onCreate, onCancel }: { onCreate: (type: Activity['type'], name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<Activity['type']>('prize');
  return (
    <div className={dialog.mask}>
      <form className={dialog.box} role="dialog" aria-label="新建抽奖" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onCreate(type, name.trim()); }}>
        <p><label>抽奖名称 <input className={page.text} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label></p>
        <p className={page.row}>
          {(Object.keys(TYPE_NAMES) as Activity['type'][]).map((key) => (
            <label key={key}><input type="radio" name="type" checked={type === key} onChange={() => setType(key)} /> {TYPE_NAMES[key]}</label>
          ))}
        </p>
        <p className={page.hint}>类型创建后不能修改。</p>
        <div className={dialog.actions}>
          <button type="button" className={dialog.cancel} onClick={onCancel}>取消</button>
          <button type="submit" className={dialog.confirm} disabled={!name.trim()}>确定</button>
        </div>
      </form>
    </div>
  );
}
