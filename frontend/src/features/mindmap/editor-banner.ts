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
  fontSize: 13,
  maxWidth: '80vw',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};
