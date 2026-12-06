import styles from './style.module.css';

export function ConfirmDialog({ messages, onConfirm, onCancel }: { messages: string[]; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className={styles.mask}>
      <div className={styles.box} role="dialog" aria-modal="true">
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onCancel}>取消</button>
          <button type="button" className={styles.confirm} onClick={onConfirm}>确认</button>
        </div>
      </div>
    </div>
  );
}
