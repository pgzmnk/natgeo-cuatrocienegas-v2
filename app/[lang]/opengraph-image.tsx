import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#0a1628',
                    fontFamily: 'sans-serif',
                }}
            >
                <div style={{ color: '#F5E642', fontSize: 22, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 24 }}>
                    National Geographic
                </div>
                <div style={{ color: '#ffffff', fontSize: 72, fontWeight: 700, textAlign: 'center' }}>
                    Cuatro Ciénegas
                </div>
                <div style={{ color: '#a0b4cc', fontSize: 24, marginTop: 20, textAlign: 'center', maxWidth: 700 }}>
                    Explore the ancient ecosystem of Mexico&apos;s Cuatro Ciénegas basin
                </div>
            </div>
        ),
        { ...size },
    );
}
