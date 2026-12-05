/* 180×180 app icon (also the logo search engines show for the studio) */
import {ImageResponse} from 'next/og';

export const size = {width: 180, height: 180};
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0b'}}>
      <svg width="104" height="85" viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" fill="#f4f1ea" /></svg>
    </div>,
    size,
  );
}
