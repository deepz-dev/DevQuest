const classHues = { mage: 263, warrior: 14, knight: 208, shaman: 147, paladin: 44, wanderer: 313 };

/** Derive a repeatable class palette and embroidery pattern from the canonical login. */
export function characterPalette(username, classKey) {
    let seed = 2166136261;
    for (const letter of username.toLowerCase()) {
        seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
    }
    const hue = ((classHues[classKey] ?? 250) + seed % 65 - 32 + 360) % 360;
    const second = (hue + 44 + (seed >>> 8) % 56) % 360;
    const saturation = 65 + (seed >>> 16) % 26;
    return {
        seed, hue,
        accent: `hsl(${hue}, ${saturation}%, 80%)`,
        thread: `hsl(${second}, 85%, 76%)`,
        backdrop: `hsl(${hue}, 36%, 7%)`,
        panel: `hsl(${hue}, 31%, 13%)`,
        deep: `hsl(${hue}, 35%, 10%)`,
        raised: `hsl(${hue}, 27%, 20%)`,
        track: `hsl(${hue}, 23%, 29%)`,
        line: `hsl(${hue}, 22%, 32%)`
    };
}

/** Equipment shown on the sheet corresponds to the pieces drawn on each figure. */
export const loadouts = {
    mage: ['Prism staff', 'Astral mantle'],
    warrior: ['Cinder cleaver', 'Furnace pauldrons'],
    knight: ['Ward shield', 'Oathblade'],
    shaman: ['Branch totem', 'Antler crown'],
    paladin: ['Dawn hammer', 'Sunplate'],
    wanderer: ['Crescent bow', 'Pathfinder hood']
};

const ink = '#181724', steel = 'url(#steel)', cloth = 'url(#cloth)', gold = 'url(#gilt)';
const path = (d, fill, stroke = ink, width = 1.7) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const line = (d, color, width = 1.4) => path(d, 'none', color, width);

function head(skin, hair) {
    return path('M83 44Q96 31 113 47L114 62 107 75 98 81 89 75 83 65 80 58Z', skin)
        + path('M81 59Q74 33 95 31 114 26 118 44L114 60 108 47 98 52 100 46 86 55 85 67Z', hair)
        + line('M89 58l7-1m6-1 7-2', ink, 2)
        + path('M91 60h3v2h-3zm13-3h3v2h-3z', '#f6e5bd', 'none')
        + line('m99 60-1 6 3 1m-7 5 7-1', '#714958', 1.2);
}

function costume(key, trim) {
    const armored = ['warrior','paladin','knight'].includes(key);
    const robe = ['mage','shaman'].includes(key);
    const cape = path(robe ? 'M80 81Q60 106 60 139L41 186 63 178 57 196 80 185 96 193 111 177 137 182 129 162 148 169Q126 125 118 85Z' :
        'M78 80 65 101 68 128 48 165 68 157 64 173 89 157 115 162 137 149 122 125 116 84Z', cloth)
        + line('M79 93q-1 42-15 72m55-59 9 46', trim);
    let torso = path('M79 81 91 76 100 83 109 75 119 81 129 94 119 117 114 138 96 146 76 136 79 109 70 98Z', armored ? steel : cloth);
    if (armored) {
        torso += path('M76 83 91 81 101 90 116 79 125 87 120 102 99 115 80 103Z', key === 'paladin' ? gold : steel)
            + path('m80 105 19 12 20-12-3 12-17 9-18-10z', steel)
            + line('m82 91 17 12 16-11m-15 12-1 8',trim,2);
    } else torso += path('M87 77 99 83 112 76 109 90 98 98 82 88Z',trim)
        + path('m79 94 9-5 24 38-8 5z', '#59404b')
        + line('m83 94 23 33',gold,2);
    torso += path('m77 130 36-2 4 8-39 5z','#483747') + path('m93 130 9-1 2 8-10 1z',gold);
    torso += robe ? path('m81 139 30-2 14 36 12 14-23-2-16-24-7 25-22 6 5-30z',cloth)
        + line('m85 145-7 36m30-37 12 31',trim,2) : path('m78 139 17-1-7 23-15 4zm20-1 17-2 9 19-14 6z',armored ? steel : cloth);
    return { cape, torso };
}

function regalia(key, trim, seed) {
    const badge = path('m91 89 5-4 5 3-5 8z', trim) + line('m94 89 2 2 2-3',ink,.8);
    const clasp = path('m85 131 6-1 1 7-6 1zm19-2 5-1 1 7-5 1z',gold);
    // Each character carries a short, seeded run of embroidery on their gear.
    const embroidery = Array.from({length: 6}, (_,i) => {
        const x = 79 + i * 5;
        return line(`M${x} 134l2 ${(seed >>> i) & 1 ? -2 : 2}`, trim, 1);
    }).join('');
    let detail;
    switch (key) {
    case 'mage':
        detail = path('m80 102-10 17 9 2 7-15z',cloth)
            + path('m68 125 13 4-5 18-14-4z',gold) + path('m68 126 11 4-5 14-10-3z','#52436d')
            + line('m68 135 7-3-4 7z',trim); break;
    case 'warrior':
        detail = path('m79 78 10 5-2 8-6-3-1 6-5-5-6 7-2-6-8 4 3-11z','#a88879')
            + path('m97 137 15-3 8 18-10 8-12-7z',cloth) + line('m105 139 5 13 4-6',gold); break;
    case 'knight':
        detail = path('m87 138 21-1-1 26-10 8-9-6z',cloth)
            + line('m91 143 12-2m-9 4 4 12 4-13',trim); break;
    case 'shaman':
        detail = path('m70 83 13-8 6 6-4 7-1-4-7 9 1-6-10 6z','#87976b')
            + path('m95 91 6 3 6-6-2 12-6 6z',gold)
            + line('m77 144-2 21m9-23-2 18',gold) + path('m75 160-5 11 6-2 2-7zm7-4-4 12 7-5z',trim); break;
    case 'paladin':
        detail = path('m87 139 23-3 3 29-11 5-12-6z',cloth)
            + path('m101 143 2 7 6 2-6 2-2 9-2-8-6-2 6-3z',gold); break;
    default:
        detail = path('m75 82 17 5 16-6-2 10-15 8-15-5-12 11 3-12-13 2z',cloth)
            + path('m75 133 13-2 2 13-14 3-5-6z','#926b51') + line('m75 136 11-2',gold);
    }
    return detail + badge + clasp + embroidery;
}

function headwear(key, trim) {
    switch (key) {
    case 'mage': return path('M62 53q11-9 20-12L92 20 116 8 107 26 115 40l17 7-20 5-21-3-17 8Z',cloth)
        + path('m85 39 25-7 5 9-34 8z',gold) + path('m99 37 4-5 4 4-4 7z',trim);
    case 'warrior': return path('m79 52 1-18 10-10 1 6 14-10-2 8 14-4-2 11 9 2-12 13-7-6-16 6z','#503946')
        + path('m82 52 30-9 2 5-30 9z',trim);
    case 'knight': return path('M80 61 77 46 82 32 96 24 112 29 120 44 116 63 101 79 89 73Z',steel)
        + path('m80 51 31-7 7 3-4 9-27 5z',ink) + line('m87 54 22-5',trim,2.4)
        + path('m98 57 12-4 2 12-12 10z',steel)
        + path('m88 32 8-12 17-7 18 5-15 2-10 10z',trim);
    case 'shaman': return line('m87 48-17-15-3-17m5 19-14-5-5-10m24 19-1-19m33 22 16-17 1-18m-1 20 12-6 6-13m-24 25 1-15','#473340',5)
        + line('m87 46-16-14-4-16m41 26 16-17 2-16','#dbc59f',2.6)
        + path('m80 47 11-10 11 4 11-7 4 10-17 9z',gold) + path('m94 44 6-6 5 5-5 12z',trim);
    case 'paladin': return path('m78 51-9-21 12 8-1-12 14 13 10-4 17-16-3 14 10-6-9 19-20 6z',gold)
        + path('m91 43 7-8 8 5-6 12z',trim);
    default: return path('M77 59Q72 41 83 29l15-8 16 8 10 26-12 10 1-15-13-9-17 12 3 14z',cloth)
        + line('m80 53 19-17 17 15',trim)
        + path('m83 64 15 5 16-11-5 15-11 9-11-7z',cloth);
    }
}

function equipment(key, trim) {
    switch (key) {
    case 'mage': return path('m141 191-4-1 8-132 5-1z','#a17c67')
        + path('m146 67-12-17 1-15 9 14 8 2 9-18 1 15-10 18z',gold)
        + path('m147 25 8 13-7 14-7-13z',trim) + line('m147 28 1 18','#fff',1.4);
    case 'shaman': return path('m138 194-5-1 6-57-4-29 9-48-15-15-4-14 10 11 11 8-1-30 6 10 2 20 11-10 5-15 1 20-16 18-12 49 4 25z','#907364')
        + path('m150 51 7 6-7 9-6-8z',trim) + line('m135 47-2 19m23-18 4 22',gold,1.8)
        + path('m131 65-4 14 8-5 1-9zm28 3 2 12 5-6-4-8z',trim);
    case 'knight': return path('m137 139-3-2 15-92 6-13 3 15-17 91z',steel)
        + path('m127 120 15 2 13 5-3 4-24-6z',gold);
    case 'warrior': return path('m139 137-6-2 5-32-8-41 10-30 17-13 1 35 7 10-8 32-15 15z',steel)
        + path('m138 95-4-35 10-22 10-10-8 39z',trim) + path('m125 108 24-3 5 7-26 4Z',gold);
    case 'paladin': return path('m138 166-6-1 12-105 6 1z',gold)
        + path('m125 43 30-5 13 9-1 18-37 5-10-10z',steel)
        + path('m125 43 7 7-2 20-10-10z',gold) + path('m139 51 6-6 7 5-7 11z',trim);
    default: return path('M145 57q33 32 8 67-7 12-19 33 31-20 37-49 7-30-26-51z',gold)
        + line('m146 60-10 94',trim,1) + line('m116 113 55-16','#d8c9a9',2)
        + path('m165 96 9-2-6 6z',steel);
    }
}

// Rig coordinates are in the portrait's 220 × 232 drawing space. Local armour
// is fitted at the hips; feet, elbows and weapon grips have independent poses.
const rigs = {
    mage: { hip:[101,130], build:[.76,1.03], tilt:-8, head:7, arms:[[50,89,34,67],[146,100,157,82]], legs:[[81,150,99,178],[122,148,113,182]], bulk:8, weapon:-14 },
    warrior: { hip:[102,149], build:[1.52,.96], tilt:-12, head:8, arms:[[40,122,24,145],[157,99,160,75]], legs:[[58,163,41,204],[151,166,159,204]], bulk:15, weapon:39 },
    knight: { hip:[108,150], build:[1.16,.88], tilt:12, head:-8, arms:[[83,107,60,105],[151,122,158,132]], legs:[[80,168,73,205],[140,172,158,205]], bulk:13, weapon:12 },
    shaman: { hip:[100,151], build:[.78,.98], tilt:24, head:-7, arms:[[86,121,59,106],[147,103,163,103]], legs:[[76,167,86,203],[119,174,134,204]], bulk:8, weapon:9 },
    paladin: { hip:[102,143], build:[1.04,1.19], tilt:-3, head:0, arms:[[65,110,79,127],[144,108,150,123]], legs:[[88,170,82,205],[114,172,119,205]], bulk:10, weapon:1 },
    wanderer: { hip:[100,148], build:[.82,.91], tilt:24, head:-16, arms:[[65,79,110,81],[146,94,175,83]], legs:[[64,164,55,203],[143,149,157,197]], bulk:9, weapon:0 }
};

function joint(rig, x, y) {
    const angle = rig.tilt * Math.PI / 180;
    const dx = (x-98)*rig.build[0], dy = (y-138)*rig.build[1];
    return [rig.hip[0]+dx*Math.cos(angle)-dy*Math.sin(angle),rig.hip[1]+dx*Math.sin(angle)+dy*Math.cos(angle)];
}

function group(transform, content) {
    return `<g transform="${transform}">${content}</g>`;
}

function segment(from, to, width, tip, fill) {
    const dx=to[0]-from[0], dy=to[1]-from[1], length=Math.hypot(dx,dy);
    const axis=Math.atan2(dy,dx)*180/Math.PI-90;
    return group(`translate(${from}) rotate(${axis})`, path(
        `M${-width},0 Q${-width*1.15},${length*.38} ${-tip},${length} L0,${length+2} ${tip},${length} Q${width*1.18},${length*.35} ${width},0Z`,fill));
}

function leg(rig, i, armored, trim) {
    const [kx,ky,fx,fy] = rig.legs[i], knee=[kx,ky], ankle=[fx,fy];
    const bulk=rig.bulk, side=i ? 1 : -1;
    return segment(joint(rig, i?109:87, 137), knee, bulk, bulk*.8,cloth)
        + segment(knee,ankle,bulk*.84,bulk*.62,armored?steel:'#554a56')
        + group(`translate(${knee})`, path(`M${-bulk} -4l${bulk} -6 ${bulk} 5 -2 9 -8 3 -7-4z`,armored?steel:trim))
        + group(`translate(${ankle}) scale(${side} 1)`,path(`M-7-6l15-1 3 7 11 4 2 5-31 1z`,'#383444'));
}

function arm(rig,i,skin,armored,trim) {
    const [ex,ey,hx,hy] = rig.arms[i], elbow=[ex,ey], hand=[hx,hy];
    return segment(joint(rig,i?118:77,88),elbow,rig.bulk*.87,rig.bulk*.65,armored?steel:cloth)
        + segment(elbow,hand,rig.bulk*.75,rig.bulk*.52,armored?gold:trim)
        + group(`translate(${hand})`,path('m-5-4 6-2 5 3-1 7-7 2-4-3z',skin));
}

/** Draw the class's articulated pose using the player's seeded livery. */
export function generateAvatar(username, classInfo, palette = characterPalette(username, classInfo.classKey)) {
    const key = Object.hasOwn(rigs, classInfo.classKey) ? classInfo.classKey : 'wanderer';
    const rig=rigs[key], trim=palette.thread;
    const skin=['#cf967f','#986b60','#dfb299','#9b7566','#b88470'][(palette.seed>>>9)%5];
    const hair=['#423348','#49362e','#b0a4b8','#343944'][(palette.seed>>>5)%4];
    const armored=['warrior','paladin','knight'].includes(key);
    const fit = `translate(${rig.hip}) rotate(${rig.tilt}) scale(${rig.build}) translate(-98 -138)`;
    const {cape,torso}=costume(key,trim);
    const neck=joint(rig,98,78), hand=rig.arms[1].slice(2), offhand=rig.arms[0].slice(2);
    const pauldrons=armored ? path('m60 96 3-13 14-8 15 8-3 12-17 7z',key==='paladin'?gold:steel)
        +path('m109 82 13-7 13 9 3 12-20 1z',steel) : '';
    let item=equipment(key,trim), shield='';
    if(key==='knight') {
        shield=group(`translate(${offhand}) scale(1.45 1.35) translate(-68 -110)`,
            path('m51 97 19-10 17 9-3 29-16 21-16-16z',gold)
        + path('m56 100 14-7 12 7-4 24-10 14-11-13z',cloth) + line('m68 99-1 30m-8-20 17 2',trim,2.6));
    }
    let grip=[145,106];
    if(key==='warrior'||key==='knight') grip=[138,128];
    if(key==='paladin') grip=[140,122];
    if(key==='wanderer') {
        grip=[155,106];
        item=path('M148 55q34 30 13 54-13 19-13 47 22-25 28-48 6-31-28-53z',gold)
            +line(`M148 55L${offhand[0]-hand[0]+155} ${offhand[1]-hand[1]+106} 148 156`,trim,1)
            +line('m93 105 96 2','#e4cea7',2)+path('m183 102 13 5-13 5z',steel);
    }
    const held=group(`translate(${hand}) rotate(${rig.weapon}) translate(${-grip[0]} ${-grip[1]})`,item);
    const spell=key==='mage' ? group(`translate(${offhand[0]} ${offhand[1]-18})`,
        `<g class="spell"><circle r="12" fill="none" stroke="${trim}" stroke-dasharray="9 4"/>${path('m0-9 6 9-6 9-6-9z',trim)}</g>`) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 220 238" class="avatar avatar-${key}" role="img" aria-label="Fantasy adventurer">
    <defs>
      <linearGradient id="cloth" x2=".85" y2="1"><stop stop-color="${palette.accent}"/><stop offset=".4" stop-color="hsl(${palette.hue},42%,45%)"/><stop offset="1" stop-color="hsl(${palette.hue},47%,19%)"/></linearGradient>
      <linearGradient id="steel" x2=".8" y2="1"><stop stop-color="#f3e8dc"/><stop offset=".42" stop-color="#a8a6bc"/><stop offset=".45" stop-color="#75778e"/><stop offset="1" stop-color="#47475b"/></linearGradient>
      <linearGradient id="gilt" x2=".6" y2="1"><stop stop-color="#f8deb0"/><stop offset=".46" stop-color="#ceb088"/><stop offset="1" stop-color="#816d70"/></linearGradient>
    </defs>
    <ellipse cx="100" cy="215" rx="55" ry="7" fill="#11101c" opacity=".55"/>
    <g class="actor"><g class="cape">${group(fit,cape)}</g>
    ${leg(rig,1,armored,trim)}${leg(rig,0,armored,trim)}
    ${arm(rig,1,skin,armored,trim)}${group(fit,torso+regalia(key,trim,palette.seed))}
    ${arm(rig,0,skin,armored,trim)}${group(fit,pauldrons)}
    ${group(`translate(${neck}) rotate(${rig.tilt+rig.head}) translate(-98 -78)`,head(skin,hair)+headwear(key,trim))}
    <g class="implement">${held}${shield}</g>${spell}</g>
    </svg>`;
}
