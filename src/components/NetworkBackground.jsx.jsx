import React, { useMemo } from 'react';

export default function NetworkBackground() {
    // Diagnostic mode: Pure CSS squares to force rendering
    const dots = useMemo(() => {
        return Array.from({ length: 50 }).map((_, i) => ({
            id: i,
            top: Math.random() * 100 + '%',
            left: Math.random() * 100 + '%',
            size: Math.random() * 4 + 2 + 'px'
        }));
    }, []);

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            // Forçamos o zIndex mais baixo possível e uma cor de fundo explícita
            zIndex: -9999, 
            backgroundColor: '#050505',
            overflow: 'hidden',
            pointerEvents: 'none' // Garante que não bloqueia cliques na UI
        }}>
            {dots.map(dot => (
                <div
                    key={dot.id}
                    style={{
                        position: 'absolute',
                        top: dot.top,
                        left: dot.left,
                        width: dot.size,
                        height: dot.size,
                        backgroundColor: '#00FF41',
                        boxShadow: '0 0 10px #00FF41', // Efeito neon simples
                        borderRadius: '2px',
                        opacity: 0.8
                    }}
                />
            ))}
        </div>
    );
}