import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Gerzat Live — Horaires Temps Réel Bus T2C Ligne E1 & Trains TER SNCF';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '64px',
                    backgroundColor: '#050505',
                    backgroundImage:
                        'radial-gradient(circle at 18% 15%, rgba(250, 204, 21, 0.22), transparent 38%), radial-gradient(circle at 85% 20%, rgba(16, 185, 129, 0.2), transparent 36%), radial-gradient(circle at 75% 85%, rgba(59, 130, 246, 0.18), transparent 40%)',
                    color: '#ffffff',
                    fontFamily: 'sans-serif',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div
                        style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '9999px',
                            backgroundColor: '#10b981',
                        }}
                    />
                    <span
                        style={{
                            fontSize: '22px',
                            fontWeight: 800,
                            letterSpacing: '0.2em',
                            textTransform: 'uppercase',
                            color: '#fde047',
                        }}
                    >
                        GERZAT · PUY-DE-DÔME (63360)
                    </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div
                        style={{
                            fontSize: '84px',
                            fontWeight: 900,
                            lineHeight: 1.05,
                            letterSpacing: '-0.03em',
                            display: 'flex',
                        }}
                    >
                        <span>Gerzat</span>
                        <span style={{ color: '#facc15', marginLeft: '14px' }}>Live</span>
                    </div>
                    <div
                        style={{
                            fontSize: '34px',
                            fontWeight: 600,
                            lineHeight: 1.35,
                            color: '#d4d4d8',
                            maxWidth: '940px',
                        }}
                    >
                        Horaires en temps réel des bus T2C (Ligne E1) et trains TER SNCF en gare de Gerzat.
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                    <div
                        style={{
                            padding: '14px 24px',
                            borderRadius: '16px',
                            backgroundColor: '#facc15',
                            color: '#000000',
                            fontSize: '24px',
                            fontWeight: 800,
                        }}
                    >
                        Bus T2C E1
                    </div>
                    <div
                        style={{
                            padding: '14px 24px',
                            borderRadius: '16px',
                            backgroundColor: 'rgba(59, 130, 246, 0.22)',
                            border: '2px solid rgba(59, 130, 246, 0.5)',
                            color: '#93c5fd',
                            fontSize: '24px',
                            fontWeight: 800,
                        }}
                    >
                        TER SNCF
                    </div>
                    <div
                        style={{
                            padding: '14px 24px',
                            borderRadius: '16px',
                            backgroundColor: 'rgba(16, 185, 129, 0.2)',
                            border: '2px solid rgba(16, 185, 129, 0.45)',
                            color: '#6ee7b7',
                            fontSize: '24px',
                            fontWeight: 800,
                        }}
                    >
                        Carte Live
                    </div>
                </div>
            </div>
        ),
        { ...size }
    );
}
