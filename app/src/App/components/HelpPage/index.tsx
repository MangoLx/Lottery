import guide from '../../../../delivery/使用说明.txt?raw';
import { Backdrop } from '../../shared/Backdrop';
import page from '../../shared/page.module.css';
import styles from './style.module.css';

export function HelpPage({ onBack }: { onBack: () => void }) {
  return (
    <main className={page.page}>
      <Backdrop />
      <h1>使用说明</h1>
      <section className={page.section}>
        <pre className={styles.guide}>{guide}</pre>
      </section>
      <div className={page.row}>
        <button type="button" className={page.secondary} onClick={onBack}>返回主页</button>
      </div>
    </main>
  );
}
