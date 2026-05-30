export function generateAvatar(username, classInfo) {
    let hash = 5381;
    for (let i = 0; i < username.length; i++) {
        hash = ((hash << 5) + hash) + username.charCodeAt(i);
    }
    
    // Normalize hash colors
    const r = Math.max(50, (hash & 0xFF0000) >> 16);
    const g = Math.max(50, (hash & 0x00FF00) >> 8);
    const b = Math.max(50, hash & 0x0000FF);
    const personalColor = `rgb(${r}, ${g}, ${b})`;
    const classColor = classInfo.accentColor || '#6b5c73';
    
    const key = classInfo.classKey;
    let innerSvg = '';

    if (key === 'mage') {
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Ethereal Eye / Portal -->
            <path d="M10 50 Q50 10 90 50 Q50 90 10 50 Z" fill="none" stroke="${classColor}" stroke-width="2" opacity="0.4" filter="url(#glow)"/>
            <circle cx="50" cy="50" r="35" fill="none" stroke="${classColor}" stroke-width="1" opacity="0.6" stroke-dasharray="8 4"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Swirling Arcane Energy -->
            <path d="M50 20 C 70 20, 80 40, 70 60 C 60 80, 40 80, 30 60 C 20 40, 30 20, 50 20 Z" fill="url(#magical-grad)" opacity="0.9"/>
            <circle cx="50" cy="50" r="15" fill="${personalColor}" filter="drop-shadow(0 0 10px ${classColor})"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Glowing Core -->
            <circle cx="50" cy="50" r="6" fill="#fff" filter="drop-shadow(0 0 8px #fff)"/>
            <path d="M50 35 L50 65 M35 50 L65 50 M40 40 L60 60 M40 60 L60 40" stroke="#fff" stroke-width="1.5" opacity="0.8"/>
        </g>`;
    } else if (key === 'warrior') {
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Blood Ritual Circle -->
            <circle cx="50" cy="50" r="42" fill="none" stroke="${classColor}" stroke-width="3" opacity="0.5" filter="url(#glow)"/>
            <polygon points="50,15 80,80 20,80" fill="none" stroke="${classColor}" stroke-width="1.5" opacity="0.4"/>
            <polygon points="50,85 80,20 20,20" fill="none" stroke="${classColor}" stroke-width="1.5" opacity="0.4"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Flaming Skull / Helmet Silhouette -->
            <path d="M30 40 Q50 10 70 40 L70 60 Q50 90 30 60 Z" fill="url(#magical-grad)" stroke="${classColor}" stroke-width="2"/>
            <path d="M35 60 L65 60" stroke="#000" stroke-width="3"/>
            <path d="M40 70 L60 70" stroke="#000" stroke-width="3"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Piercing Eyes -->
            <path d="M40 45 L45 50 L40 50 Z" fill="${personalColor}" filter="drop-shadow(0 0 5px ${personalColor})"/>
            <path d="M60 45 L55 50 L60 50 Z" fill="${personalColor}" filter="drop-shadow(0 0 5px ${personalColor})"/>
        </g>`;
    } else if (key === 'knight') {
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Shield Aura -->
            <path d="M20 20 L80 20 Q80 80 50 95 Q20 80 20 20 Z" fill="none" stroke="${classColor}" stroke-width="3" opacity="0.5" filter="url(#glow)"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Metallic Inner Shield -->
            <path d="M30 30 L70 30 Q70 70 50 85 Q30 70 30 30 Z" fill="#111" stroke="${classColor}" stroke-width="3"/>
            <path d="M50 30 L50 85" stroke="url(#magical-grad)" stroke-width="10" opacity="0.9"/>
            <path d="M30 50 L70 50" stroke="url(#magical-grad)" stroke-width="10" opacity="0.9"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Holy Diamond Core -->
            <polygon points="50,40 60,50 50,60 40,50" fill="${personalColor}" filter="drop-shadow(0 0 8px #fff)"/>
        </g>`;
    } else if (key === 'shaman') {
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Ethereal Roots / Vines -->
            <path d="M20 20 Q50 50 80 20" fill="none" stroke="${classColor}" stroke-width="2" opacity="0.5"/>
            <path d="M20 80 Q50 50 80 80" fill="none" stroke="${classColor}" stroke-width="2" opacity="0.5"/>
            <circle cx="50" cy="50" r="40" fill="none" stroke="${personalColor}" stroke-width="1" opacity="0.4" stroke-dasharray="4 6"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Tribal Spirit Mask -->
            <path d="M35 25 L65 25 Q75 50 50 80 Q25 50 35 25 Z" fill="url(#magical-grad)" stroke="${classColor}" stroke-width="2"/>
            <circle cx="50" cy="50" r="18" fill="#000"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Soul Flame -->
            <path d="M50 35 Q60 50 50 65 Q40 50 50 35 Z" fill="${personalColor}" filter="drop-shadow(0 0 10px ${personalColor})"/>
            <circle cx="50" cy="55" r="3" fill="#fff"/>
        </g>`;
    } else if (key === 'paladin') {
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Angelic Wings Outline -->
            <path d="M50 50 Q80 20 90 40 Q70 60 50 70" fill="none" stroke="${classColor}" stroke-width="3" opacity="0.6" filter="url(#glow)"/>
            <path d="M50 50 Q20 20 10 40 Q30 60 50 70" fill="none" stroke="${classColor}" stroke-width="3" opacity="0.6" filter="url(#glow)"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Holy Chalice / Sword Hilt -->
            <path d="M40 20 L60 20 L55 40 L45 40 Z" fill="url(#magical-grad)"/>
            <path d="M45 40 L55 40 L55 80 L45 80 Z" fill="${personalColor}"/>
            <path d="M30 40 L70 40 L70 45 L30 45 Z" fill="url(#magical-grad)"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Light Burst -->
            <circle cx="50" cy="25" r="8" fill="#fff" filter="drop-shadow(0 0 15px ${classColor})"/>
            <path d="M50 10 L50 40 M35 25 L65 25" stroke="#fff" stroke-width="2" opacity="0.8"/>
        </g>`;
    } else {
        // Wanderer
        innerSvg = `
        <g id="layer-base" style="transition-delay: 0ms">
            <!-- Celestial Compass -->
            <circle cx="50" cy="50" r="42" fill="none" stroke="${classColor}" stroke-width="2" opacity="0.4" stroke-dasharray="15 5"/>
            <path d="M50 5 L50 95 M5 50 L95 50" stroke="${classColor}" stroke-width="1" opacity="0.5"/>
            <path d="M18 18 L82 82 M18 82 L82 18" stroke="${classColor}" stroke-width="1" opacity="0.3"/>
        </g>
        <g id="layer-mid" style="transition-delay: 200ms">
            <!-- Hooded Void -->
            <path d="M30 30 Q50 10 70 30 L75 75 Q50 90 25 75 Z" fill="url(#magical-grad)" opacity="0.9"/>
            <circle cx="50" cy="50" r="18" fill="#050505" stroke="${classColor}" stroke-width="2"/>
        </g>
        <g id="layer-top" style="transition-delay: 400ms">
            <!-- Star / Ember -->
            <polygon points="50,42 53,48 59,48 54,52 56,58 50,54 44,58 46,52 41,48 47,48" fill="${personalColor}" filter="drop-shadow(0 0 8px ${personalColor})"/>
        </g>`;
    }

    return `
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="opacity: 1;">
        <defs>
            <radialGradient id="magical-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="${classColor}" stop-opacity="0.8" />
                <stop offset="100%" stop-color="#000" stop-opacity="0.4" />
            </radialGradient>
            <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                </feMerge>
            </filter>
        </defs>
        ${innerSvg}
    </svg>
    `;
}
