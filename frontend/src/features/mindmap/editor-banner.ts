import type { CSSProperties } from 'react';

export const bannerStyle: CSSProperties = {
  position: 'fixed',
  bottom: 16,
  left: '50%',
  transform: 'translateX(-50%)',
  background: '#111827',
  color: '#fff',
  padding: '8px 16px',
  borderRadius: 8,
  borderLeft: '4px solid var(--accent)',
  fontSize: 13,
  maxWidth: '80vw',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};

// 出力トースト用: テキスト＋✕ボタンを横並びにする
export const bannerRowStyle: CSSProperties = {
  ...bannerStyle,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

export const bannerTextStyle: CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const bannerCloseStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 13,
  lineHeight: 1,
  padding: 2,
  flexShrink: 0,
};
