import styles from './style.module.css';

export function BlockedScreen({ message, raw }: { message: string; raw?: string | null }) {
  return (
    <main className={styles.screen}>
      <p>{message}</p>
      {raw != null && (
        <label className={styles.raw}>
          原始数据（可复制备份）
          <textarea readOnly value={raw} rows={10} />
        </label>
      )}
    </main>
  );
}
