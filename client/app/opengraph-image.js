/* The picture shown when the website is shared on WhatsApp, Instagram, Facebook, LinkedIn… */
import {ImageResponse} from 'next/og';

export const alt = 'VIVAH by Mahendra Yogi — the art of capturing every emotion';
export const size = {width: 1200, height: 630};
export const contentType = 'image/png';

export default function OgImage() {
  const ink = '#f4f1ea', mid = '#8d8b86';
  return new ImageResponse(
    <div style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      padding: '64px 72px', background: 'radial-gradient(circle at 50% 0%, #26241f 0%, #0a0a0b 62%)', color: ink}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 600, letterSpacing: 6}}>
        <svg width="44" height="36" viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" fill={ink} /></svg>
        VIVAH
      </div>
      <div style={{display: 'flex', flexDirection: 'column'}}>
        <div style={{fontSize: 22, letterSpacing: 6, color: mid}}>PHOTOGRAPHY &amp; CINEMATIC FILMS</div>
        <div style={{display: 'flex', flexDirection: 'column', marginTop: 22, fontSize: 92, lineHeight: 1, letterSpacing: -4}}>
          <span>The art of capturing</span><span style={{color: mid}}>every emotion.</span>
        </div>
      </div>
      <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 20, letterSpacing: 4, color: mid, borderTop: '1px solid #333', paddingTop: 26}}>
        <span>WEDDINGS · PRE-WEDDING · BABY SHOWER · FILMS</span><span>CHECK YOUR DATE →</span>
      </div>
    </div>,
    size,
  );
}
