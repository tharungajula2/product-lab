import { ImageResponse } from 'next/og';
import { MARK_AI, MARK_HI, MARK_VIEWBOX } from '@/components/site/Logo';

// Home-screen icon (PNG). Browser tabs use app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#FAF8F3' }}>
        <svg width={136} height={136} viewBox={MARK_VIEWBOX} fill="none" strokeWidth={3}>
          <path d={MARK_HI} stroke="#16140F" />
          <path d={MARK_AI} stroke="#B07D1F" />
        </svg>
      </div>
    ),
    size,
  );
}
