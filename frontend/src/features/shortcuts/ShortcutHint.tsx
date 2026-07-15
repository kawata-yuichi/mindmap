import styles from './ShortcutHint.module.css';

// 画面左上に常時表示するショートカット案内。操作を妨げない固定ラベル。
export function ShortcutHint() {
  return (
    <div className={styles.hint} role="note" aria-label="ショートカット案内">
      ショートカット一覧は shift + /
    </div>
  );
}
