import { blend, dice, lit, Sculpture } from './voxel.js';

/** Convert 0xRRGGBB to the linear light the renderer works in. */
const tone = (color, power = 1) => [16, 8, 0].map(shift => (((color >> shift) & 255) / 255) ** 2.2 * power);

const half = 36; // Each realm is one square plot, 72 units wide.
const steel = 0xa7b7ca, iron = 0x4d5563, chassis = 0x272c38, night = 0x171a24, wood = 0x8a5a3a, woodDark = 0x5b3825;

/** Remember random numbers once so scattered effects follow smooth, repeatable paths. */
function scatter(count, seed, each) {
    const roll = dice(seed), bits = Array.from({ length: count }, () => Array.from({ length: 6 }, roll));
    return (time, add) => bits.forEach((bit, i) => each(time, add, bit, i));
}

/** Nothing should drift across the hero's face. */
const crossing = (x, z) => Math.abs(x) < 9 && z > 3;

/** Embers and motes that float upward. `clear` keeps a column around the hero free of them. */
const rise = (colors, { count = 46, wide = 60, tall = 70, speed = 7, size = .9, glow = 2.4, at = [0, 0, 0], clear = 0 } = {}) =>
    scatter(count, 11, (t, add, [a, b, c, d, e], i) => {
        const part = (t * speed * (.5 + a) / tall + b) % 1, x = (c - .5) * wide + Math.sin(t * .7 + d * 9) * 3, z = (e - .5) * wide + Math.cos(t * .6 + a * 9) * 3;
        if (clear && Math.abs(x) < clear && z > -10 || !at[2] && crossing(x, z)) return;
        add(at[0] + x, at[1] + part * tall, at[2] + z,
            size * (.4 + d) * Math.min(1, part * 6, (1 - part) * 4), colors[i % colors.length], glow);
    });

const fall = (color, { count = 150, wide = 110, tall = 90, speed = 9, size = .9 } = {}) =>
    scatter(count, 23, (t, add, [a, b, c, d, e]) => {
        const part = (t * speed * (.6 + a * .6) / tall + b) % 1, x = (c - .5) * wide + Math.sin(t * .5 + d * 9) * 5, z = (e - .5) * wide + Math.cos(t * .4 + a * 9) * 4;
        if (!crossing(x, z)) add(x, tall * (1 - part) - 12, z, size * (.4 + d * .8), color, .12);
    });

const wander = (colors, { count = 40, wide = 62, tall = 40, size = .85, glow = 3.2 } = {}) =>
    scatter(count, 31, (t, add, [a, b, c, d, e, f], i) => {
        const pulse = Math.max(0, Math.sin(t * (.8 + a) + f * 9)), x = (b - .5) * wide + Math.sin(t * .31 + c * 9) * 7, z = (e - .5) * wide + Math.cos(t * .27 + f * 9) * 7;
        if (!crossing(x, z)) add(x, 4 + d * tall + Math.sin(t * .43 + a * 9) * 4, z, size * (.35 + .65 * pulse), colors[i % colors.length], glow * pulse);
    });

/** Voxel flames: cubes that leave a wide bed, draw in to a tip, redden and vanish. */
const flames = ([x, y, z], size, colors, heat = () => 1, tint = () => null, count = 40) =>
    scatter(count, 47, (t, add, [a, b, c, d, e]) => {
        const power = heat(), life = (t * (.55 + a * .5) + b) % 1, spread = Math.sqrt(c), swirl = d * Math.PI * 2 + t * .8 + life * 1.6, hue = tint();
        const reach = size * .4 * spread * (1 - life) ** .8, climb = (1.75 - spread * .75) * (.75 + e * .4);
        const color = colors[Math.min(3, Math.floor(life * 2.7 + spread * 1.1))];
        add(x + Math.cos(swirl) * reach, y + life * climb * size * power, z + Math.sin(swirl) * reach,
            size * .2 * Math.sin(Math.min(1, life * .78 + .24) * Math.PI) * Math.sqrt(power), hue === null ? color : blend(color, hue, .72), (1.45 - life * .6) * Math.min(power, 1.3));
    });
const fireColors = [0xfff0b8, 0xffc24d, 0xff7d28, 0xd43a1e];

/** A square of land in two-unit cells. `cover` picks each surface color; `soil` colors the cut sides from top to bottom. */
function plot(cover, soil, { bumps = () => 0, seed = 5, scale = 2 } = {}) {
    const s = new Sculpture(), roll = dice(seed), edge = half / scale;
    for (let x = -edge; x < edge; x++) for (let z = -edge; z < edge; z++) {
        const rim = Math.min(x + edge, edge - 1 - x, z + edge, edge - 1 - z), top = bumps(x * scale, z * scale), deep = -soil.length - (rim > 3 ? 2 : rim > 0 ? 1 : 0) + (roll() > .7 ? 1 : 0);
        for (let y = -1 + top; y >= deep; y--) {
            const layer = Math.min(-1 - y, soil.length - 1);
            s.put(x, y, z, y === -1 + top ? cover(x * scale, z * scale, roll) : soil[Math.max(layer, 0)]);
        }
    }
    return { mesh: s.mesh(), at: [0, 0, 0], grow: scale };
}

/** Seven weeks by seven days under the hero's feet, lit wherever there was public activity. */
function plaza(levels, colors) {
    const s = new Sculpture();
    for (let week = 0; week < 7; week++) for (let day = 0; day < 7; day++) {
        const level = levels[week * 7 + day] ?? 0, x = week * 5 - 17, z = day * 5 - 17;
        s.box(x, 0, z, x + 3, 0, z + 3, level ? lit(colors[level], .1 + level * .13) : colors[0]);
    }
    return { mesh: s.mesh(), at: [0, 0, 0] };
}

/** The rest of the graph: other people's squares, fading into the distance. */
function neighbours(colors, seed) {
    const roll = dice(seed), tile = new Sculpture().box(-2, -1, -2, 1, -1, 1, 0xffffff).mesh(), props = [];
    for (let gx = -5; gx <= 5; gx++) for (let gz = -5; gz <= 5; gz++) {
        const away = Math.hypot(gx, gz);
        if (away < .5 || away > 5.4) continue;
        const level = Math.floor(roll() ** 1.4 * colors.length), drop = 66 + roll() * 46 + away * 7;
        props.push({ mesh: tile, at: [gx * 94, -drop, gz * 94], grow: 18, casts: false, tint: [...tone(colors[level], 1), 1] });
    }
    return props;
}

function pine(tall, wide, colors, seed, snow = null) {
    const s = new Sculpture(), roll = dice(seed), tiers = Math.max(3, Math.round(tall / 6));
    s.box(-2, 0, -2, 1, Math.round(tall * .3), 1, woodDark);
    for (let tier = 0; tier < tiers; tier++) {
        const base = Math.round(tall * .16 + tier * (tall * .78 / tiers)), reach = wide * (1 - tier / (tiers + .4));
        for (let y = 0; y < Math.ceil(tall / tiers) + 1; y++) {
            const r = reach * (1 - y / (tall / tiers + 3)) + .6;
            s.disc(0, base + y, 0, r, r, (x, _, z) => {
                const ring = Math.hypot(x + .5, z + .5) / r;
                if (ring > .8 && roll() > .72) return null;
                return snow && ring > .55 && y > 0 && roll() > .25 ? snow : colors[ring > .72 ? 1 : 0];
            });
        }
    }
    s.box(-1, Math.round(tall * .95), -1, 0, tall, 0, snow || colors[1]);
    return s.mesh();
}

/** A distant tree in few, large blocks. */
function fir(tall, colors) {
    const s = new Sculpture().box(0, 0, 0, 0, 3, 0, woodDark);
    for (let y = 2; y <= tall; y++) {
        const down = tall - y, r = .55 + down * .17 + down % 3 * .62;
        s.disc(.5, y, .5, r, r, (x, _, z) => Math.hypot(x, z) > r - .9 ? colors[1] : colors[0]);
    }
    return s.mesh();
}

function rack(leds, seed) {
    const s = new Sculpture(), roll = dice(seed);
    s.box(-9, 0, -6, 8, 41, 5, chassis, 1).box(-9, 0, -6, 8, 1, 5, iron).box(-9, 40, -6, 8, 41, 5, iron).box(-7, 42, -4, 6, 42, 3, lit(leds[0], .7));
    for (let y = 3; y < 39; y += 4) {
        s.box(-7, y, 6, 6, y + 2, 6, iron).box(-3, y, 7, 5, y + 1, 7, (x, py) => (x + py) & 1 ? night : null);
        for (let x = -7; x < -3; x++) if (roll() > .3) s.put(x, y + (roll() > .5 ? 1 : 0), 7, lit(leds[Math.floor(roll() * leds.length)], 1));
    }
    return s.mesh();
}

function crate(color, wide = 22, tall = 11, deep = 11) {
    const dark = blend(color, 0x1a1420, .35), w = wide / 2, d = Math.floor(deep / 2);
    return new Sculpture().box(-w, 0, -d, w - 1, tall - 1, d, (x, y, z) => {
        const rim = y === 0 || y === tall - 1, corner = x < -w + 2 || x > w - 3;
        if ((z === -d || z === d) && !rim && !corner && x & 1) return null;
        if (corner && (y < 2 || y > tall - 3) && Math.abs(z) > d - 2) return iron;
        return rim ? dark : x & 1 ? dark : color;
    }).mesh();
}

function cloud(seed, colors) {
    const s = new Sculpture(), roll = dice(seed);
    for (let i = 0; i < 6; i++) s.ball((i - 2.5) * 3.6 + roll() * 2, roll() * 1.5, (roll() - .5) * 5, 3.4 + roll() * 2, 2 + roll() * 1.8, 3 + roll() * 1.6, (x, y) => y < 0 ? colors[1] : colors[0]);
    return s.mesh();
}

function mushroom(tall, wide, cap, spot, gill) {
    const s = new Sculpture(), stem = Math.max(1, Math.round(wide * .26));
    s.box(-stem, 0, -stem, stem - 1, tall, stem - 1, (x, y) => y % 5 === 4 ? 0xcdbf9f : 0xe9dfc6, 1);
    s.ball(0, tall, 0, wide, wide * .66, wide, (x, y, z) => y < tall ? null : (x * 7 + z * 13 + y * 5 + 400) % 11 < 2 ? lit(spot, .75) : y === tall ? blend(cap, 0x000000, .25) : cap);
    s.disc(0, tall - 1, 0, wide - 1.2, wide - 1.2, gill);
    return s.mesh();
}

/** Work out the lit tiles, flowers and other small ground cover in one-unit cells. */
function sprinkle(count, seed, place) {
    const s = new Sculpture(), roll = dice(seed);
    for (let i = 0; i < count; i++) {
        const x = Math.round((roll() - .5) * (half * 2 - 6)), z = Math.round((roll() - .5) * (half * 2 - 6));
        if (Math.max(Math.abs(x), Math.abs(z)) > 19) place(s, x, z, roll);
    }
    return { mesh: s.mesh(), at: [0, 0, 0] };
}

/** Activity colors from quiet to busy. The floor under each hero and the page's activity grid share them. */
export const activityColors = {
    mage: [0xcbb2ee, 0xf6a3c4, 0xff86b0, 0xff6aa0, 0xff4f92],
    warrior: [0x4a4048, 0x8f4a30, 0xc85a2a, 0xf0742a, 0xff9a3c],
    knight: [0xbccbdc, 0x9cc6ef, 0x67a9ee, 0x3f8ce8, 0x2f74d8],
    shaman: [0x3d5a50, 0x2f8a5f, 0x3fb070, 0x58d488, 0x86f5a8],
    paladin: [0xd9d0bf, 0xa9dcc0, 0x74cf9f, 0x44bf7f, 0x24a865],
    wanderer: [0xcf8a58, 0xf0b04a, 0xf79a35, 0xff8428, 0xff6a24]
};

const realms = {
    mage(livery) {
        const rgb = [0xff5d73, 0x4fd6a2, 0x57b6ff, 0xffc94d], cream = 0xfff4e4;
        const portal = new Sculpture().box(-25, 0, -2, 24, 47, 2, 0x3d3178, 1).box(-24, 38, 2, 23, 46, 2, 0x4c3f92).cut(-22, 0, -2, 21, 36, 2);
        portal.box(-22, 0, -1, 21, 36, -1, (x, y) => {
            if (Math.max(Math.abs(x - 8), Math.abs(y - 21)) < 6) return lit(0xfff3c4, .8);
            if (y < 8 + Math.sin(x * .21) * 4) return lit(0x5a3aa8, .3);
            if (y < 13 + Math.sin(x * .13 + 2) * 5) return lit(0x9a55c8, .34);
            return lit(blend(0xe8759f, 0xffc98a, Math.max(0, 1 - Math.floor(y / 4) * 4 / 34)), .3);
        });
        [rgb[0], rgb[3], rgb[1]].forEach((color, i) => portal.box(-21 + i * 6, 40, 3, -18 + i * 6, 43, 3, lit(color, .5)));
        portal.box(0, 40, 3, 20, 43, 3, 0x2c2360).box(1, 41, 4, 9, 42, 4, 0x8f7fd6);
        const pencil = new Sculpture().ball(0, 1, 0, 1.2, 2, 1.2, 0x3a3444);
        for (let y = 2; y < 9; y++) pencil.disc(0, y, 0, .8 + (y - 2) * .5, .8 + (y - 2) * .5, y < 4 ? 0x3a3444 : 0xf0cfa0);
        pencil.box(-4, 9, -4, 3, 36, 3, (x, y, z) => x === -4 || x === 3 ? 0xe39a24 : z === 3 ? 0xffc94d : 0xf5b535, 1).box(-4, 37, -4, 3, 40, 3, (x, y) => y & 1 ? 0xb9c4d0 : 0x8e9aa8, 1).box(-4, 41, -4, 3, 46, 3, 0xff8fa8, 1);
        const boxes = new Sculpture().box(-8, 0, -7, 7, 8, 6, 0xe0567a, 1).box(-6, 9, -5, 5, 16, 5, 0x2f9fb0, 1).box(-4, 17, -4, 3, 22, 3, 0xffc94d, 1);
        boxes.box(-6, 2, 7, 5, 6, 7, 0xff9fb6).box(-4, 11, 6, 3, 14, 6, 0x8fe0e4).box(-2, 19, 4, 1, 20, 4, 0xfff0b8);
        return {
            title: 'The Viewport', sky: { top: tone(0x4c3f9e), mid: tone(0xe793bd), low: tone(0xffd9b0), horizon: .62, softness: .5, stars: .5, disc: { x: .1, y: .84, size: .055, halo: .24, color: tone(0xfff1ea, 2.4) } },
            sun: { from: [-.5, .8, .62], color: tone(0xffe2c4, 1.75) }, ambient: { sky: tone(0xb7a6ea, .62), ground: tone(0xd98aa8, .32) }, rim: { from: [.7, .4, -.7], color: tone(0xffa9c9, 1.1) },
            fog: { color: tone(0xe39abf), near: 40, far: 420 }, graph: [0x8f7bd0, 0xb48ade, 0xdc98cf, 0xf3aabc],
            // The third lamp reaches under the hat's brim, which shades the face from the sun.
            lamps: [{ at: [0, 22, -18], color: tone(0xffb6a8, 1.1), reach: 52 }, { at: [16, 30, 14], color: tone(livery.glow, .5), reach: 30 }, { at: [1, 24, 16], color: tone(0xffe3cf, 2.4), reach: 24 }],
            ground: plot((x, z, roll) => roll() > .82 ? 0xb793e6 : roll() > .5 ? 0xa987de : 0xa07dd6, [0x8a63c4, 0x6d4bab, 0x6d4bab, 0x553a91, 0x44307a]),
            props: [
                { mesh: portal.mesh(), at: [0, 0, -29] }, { mesh: pencil.mesh(), at: [29, -2, -10], turn: [.1, .4, -.24] }, { mesh: boxes.mesh(), at: [-27, 0, -13], turn: [0, .3, 0] },
                sprinkle(70, 8, (s, x, z, roll) => { const y = roll() > .6 ? 2 : 1; s.box(x, 0, z, x, y, z, 0x5fb98a).put(x, y + 1, z, lit(rgb[Math.floor(roll() * 4)], .25)); })
            ],
            air: [rise([...rgb, cream], { count: 34, speed: 4, size: 1.1, glow: .9 })], bloom: .3
        };
    },
    warrior(livery) {
        const roll = dice(3), veins = Array.from({ length: 5 }, () => [roll() * 6, roll() * .1 + .05, roll() * 40 - 20, roll() * 6]);
        const cracked = (x, z) => veins.some(([phase, rate, offset, lean]) => Math.abs(Math.sin(x * rate + phase) * 14 + offset + x * (lean - 3) * .15 - z) < 1.2) && Math.max(Math.abs(x), Math.abs(z)) > 17;
        const furnace = new Sculpture().box(-13, 0, -7, 12, 27, 6, (x, y) => (Math.floor(y / 3) * 3 + x + 60) % 6 === 0 || y % 3 === 0 ? 0x2c2329 : 0x4a3a40, 1);
        furnace.box(-14, 26, -8, 13, 28, 7, iron, 1).box(-6, 28, -5, 5, 50, 4, (x, y) => y % 3 === 0 ? 0x2c2329 : 0x43353b, 1).box(-7, 49, -6, 6, 52, 5, iron, 1);
        furnace.cut(-7, 2, 3, 6, 16, 6).cut(-5, 17, 3, 4, 18, 6).box(-7, 2, 2, 6, 18, 2, (x, y) => lit(y < 7 ? 0xffd36a : y < 12 ? 0xff9a35 : 0xff5a22, 1)).box(-9, 0, 7, 8, 1, 9, iron);
        for (const x of [-8, 7]) furnace.box(x, 2, 7, x, 18, 7, iron);
        const anvil = new Sculpture().box(-4, 0, -3, 3, 1, 2, iron, 0).box(-2, 2, -2, 1, 5, 1, iron).box(-7, 6, -3, 6, 9, 2, 0x657083).box(-10, 7, -2, -8, 9, 1, 0x657083).box(-2, 10, -1, 4, 11, 0, lit(0xff8a3a, 1));
        const ingots = new Sculpture();
        for (const [x, y, z, hot] of [[-7, 0, -4, 0], [1, 0, -4, 0], [-7, 0, 1, 0], [1, 0, 1, 0], [-3, 3, -2, .5], [-3, 6, -1, 1]]) ingots.box(x, y, z, x + 6, y + 2, z + 3, hot ? lit(0xf0601a, hot * .6) : 0x7b8798);
        const cable = (from, to, color) => { const s = new Sculpture(); let last = from; for (let i = 1; i <= 14; i++) { const p = i / 14, next = [from[0] + (to[0] - from[0]) * p, from[1] * (1 - p) ** 3, from[2] + (to[2] - from[2]) * p + Math.sin(p * Math.PI) * 6].map(Math.round); s.line(...last, ...next, color, 2); last = next; } return { mesh: s.mesh(), at: [0, 0, 0] }; };
        return {
            title: 'The Server Forge', sky: { top: tone(0x150d16), mid: tone(0x5e2321), low: tone(0xf07a34), horizon: .6, softness: .62, stars: .25, disc: null },
            sun: { from: [-.5, .8, .62], color: tone(0xffd3a6, 1.5) }, ambient: { sky: tone(0x9a6d72, .5), ground: tone(0xff6a2a, .28) }, rim: { from: [.6, .3, -.75], color: tone(0xff7a30, 2.3) },
            fog: { color: tone(0x8a3524), near: 30, far: 360 }, graph: [0x2e2328, 0x44292a, 0x7a3526, 0xc4532a],
            lamps: [{ at: [0, 12, -14], color: tone(0xff8a35, 3.2), reach: 58, pulse: t => 1 + Math.sin(t * 9) * .08 + Math.sin(t * 5.3) * .08 }, { at: [-27, 16, 8], color: tone(0xff7a2a, 1.4), reach: 30 }],
            ground: plot((x, z, r) => cracked(x, z) ? lit(r() > .4 ? 0xff8a30 : 0xffc04d, 1) : r() > .75 ? 0x4a414b : r() > .4 ? 0x3d353f : 0x352e38, [0x2f2831, 0x2a232c, 0x251f28, 0x5a2a24, 0x2a1c22]),
            props: [
                { mesh: furnace.mesh(), at: [0, 0, -28] }, { mesh: rack([0x4dff9a, 0xffb13b, 0x4dff9a], 4), at: [-24, 0, -25], turn: [0, .16, 0] }, { mesh: rack([0xffb13b, 0x4dff9a, 0xff5d4d], 9), at: [24, 0, -25], turn: [0, -.16, 0] },
                { mesh: anvil.mesh(), at: [-27, 0, 3], turn: [0, .5, 0] }, { mesh: ingots.mesh(), at: [28, 0, 1], turn: [0, -.4, 0] },
                cable([-20, 10, -18], [-19, 0, 24], 0xd8453a), cable([-23, 8, -18], [-31, 0, 26], 0x3a8fd8), cable([21, 10, -18], [20, 0, 26], 0xe0a92f)
            ],
            air: [rise([0xffb04a, 0xff7a2a, 0xffe08a], { count: 60, speed: 13, size: .7, glow: 2.6, clear: 15 }), rise([0xffb04a, 0xff7a2a], { count: 26, wide: 9, tall: 46, speed: 18, size: .8, glow: 3.4, at: [0, 50, -28] })], bloom: .42
        };
    },
    knight(livery) {
        const stone = 0x93a1b6, stoneDark = 0x76849a, snow = 0xf4f8ff, trace = lit(livery.glow, .62);
        const brick = (x, y, z) => (y % 4 === 0 || (x + z + (Math.floor(y / 4) & 1) * 4 + 80) % 8 === 0) ? stoneDark : stone;
        const wall = new Sculpture().box(-35, 0, -3, 34, 20, 3, brick);
        for (let x = -35; x < 34; x += 7) wall.box(x, 21, -3, x + 3, 24, 3, brick).box(x, 25, -3, x + 3, 25, 3, snow);
        wall.box(-35, 21, -2, 34, 21, 2, (x, y, z) => wall.has(x, y, z) ? null : snow).cut(-9, 0, -3, 8, 14, 3).cut(-7, 15, -3, 6, 16, 3);
        wall.box(-9, 0, -2, 8, 16, -2, lit(blend(livery.glow, 0x0c1830, .62), .5)).box(-11, 0, 4, -10, 16, 4, steel).box(9, 0, 4, 10, 16, 4, steel).box(-10, 17, 4, 9, 18, 4, steel);
        for (let x = -7; x <= 6; x += 3) wall.box(x, 0, 0, x, 16, 0, iron);
        for (let y = 3; y <= 14; y += 4) wall.box(-9, y, 0, 8, y, 0, iron);
        const tower = new Sculpture();
        for (let y = 0; y <= 34; y++) tower.disc(0, y, 0, 9, 9, (x, _, z) => (y % 4 === 0 || (Math.round(Math.atan2(z + .5, x + .5) * 6) + (Math.floor(y / 4) & 1) + 40) % 4 === 0) ? stoneDark : stone);
        for (let y = 35; y <= 38; y++) tower.disc(0, y, 0, 10.4, 10.4, (x, _, z) => y > 36 && Math.round(Math.atan2(z + .5, x + .5) * 3.2 + 40) & 1 ? null : y === 38 ? snow : stone, y > 35 ? .78 : 0);
        for (let y = 36; y <= 54; y++) tower.disc(0, y, 0, 8 * (1 - (y - 36) / 19) + .7, 8 * (1 - (y - 36) / 19) + .7, (x, _, z) => (x * 3 + z * 5 + y * 2 + 90) % 9 < 2 ? snow : y & 1 ? livery.cloth : livery.deep);
        tower.box(-4, 10, 9, 3, 28, 9, (x, y) => y < 13 && Math.abs(x + .5) > (y - 9.5) ? null : x === -4 || x === 3 || y > 26 ? livery.pale : livery.cloth);
        tower.stamp(['.g..g.', 'gssssg', '.sggs.', '.sggs.', 'gssssg', '.g..g.'], -3, 24, 10, { g: 0xe8b13c, s: livery.pale });
        const lines = new Sculpture(), pad = (x, z) => lines.box(x - 1, 0, z - 1, x + 1, 0, z + 1, trace).cut(x, 0, z);
        for (const side of [1, -1]) {
            lines.line(side * 19, 0, -4, side * 27, 0, -4, trace).line(side * 27, 0, -4, side * 31, 0, -8, trace).line(side * 31, 0, -8, side * 31, 0, -16, trace);
            lines.line(side * 19, 0, 6, side * 24, 0, 6, trace).line(side * 24, 0, 6, side * 30, 0, 12, trace).line(side * 30, 0, 12, side * 30, 0, 26, trace);
            lines.line(side * 7, 0, 19, side * 7, 0, 24, trace).line(side * 7, 0, 24, side * 14, 0, 31, trace).line(side * 4, 0, -19, side * 4, 0, -25, trace);
            pad(side * 30, 28); pad(side * 16, 32);
        }
        const brazier = new Sculpture().box(-1, 0, -1, 0, 8, 0, iron).box(-3, 0, -3, 2, 0, 2, iron).box(-3, 9, -3, 2, 10, 2, iron, 1).box(-2, 11, -2, 1, 11, 1, lit(livery.glow, 1)).mesh();
        const firs = [0x2f6a5c, 0x3f8270];
        return {
            title: 'The Kernel Keep', sky: { top: tone(0x5f9bdc), mid: tone(0xbcdcf4), low: tone(0xfff0e4), horizon: .66, softness: .5, stars: 0, disc: { x: .43, y: .87, size: .045, halo: .16, color: tone(0xf4fbff, 3.4) } },
            sun: { from: [-.5, .78, .64], color: tone(0xfff0da, 1.75) }, ambient: { sky: tone(0xa6c8f2, .68), ground: tone(0x9fb4d6, .32) }, rim: { from: [.7, .4, -.7], color: tone(0xc4e6ff, 1.1) },
            fog: { color: tone(0xc4def2), near: 40, far: 400 }, graph: [0xb6cde4, 0x9fc0e2, 0xd2e2f0, 0x84aede],
            lamps: [{ at: [-22, 16, -13], color: tone(livery.glow, .9), reach: 26 }, { at: [22, 16, -13], color: tone(livery.glow, .9), reach: 26 }],
            ground: plot((x, z, roll) => roll() > .8 ? 0xe3ecf8 : snow, [0xd9e5f4, 0x9aa9be, 0x8594aa, 0x718098, 0x5f6e86], { bumps: (x, z) => Math.abs(x) > 26 && z > -20 && Math.sin(x * .4 + z * .31) > .55 ? 1 : 0 }),
            props: [
                { mesh: wall.mesh(), at: [0, 0, -30] }, { mesh: tower.mesh(), at: [-28, 0, -27] }, { mesh: tower.mesh(), at: [28, 0, -27] }, { mesh: lines.mesh(), at: [0, 0, 0] },
                { mesh: brazier, at: [-21, 0, -15] }, { mesh: brazier, at: [21, 0, -15] },
                { mesh: pine(30, 9, firs, 5, snow), at: [-29, 0, 0] }, { mesh: pine(21, 7, firs, 8, snow), at: [30, 0, 3] }, { mesh: pine(15, 5, firs, 12, snow), at: [-30, 0, 18] }
            ],
            air: [fall(0xffffff), ...[-21, 21].map(x => flames([x, 11, -15], 6, [0xffffff, livery.glow, livery.glow, livery.cloth], undefined, undefined, 16))], bloom: .28
        };
    },
    shaman(livery) {
        const bark = 0x5a4334, barkDark = 0x3f2f27, leaf = [0x1f5a4a, 0x2a7358, 0x17453f], glow = livery.glow, roll = dice(6);
        const tree = new Sculpture();
        for (let y = 0; y <= 24; y++) tree.disc(Math.sin(y * .16) * 1.6, y, 0, 8.4 - y * .19 + Math.max(0, 4 - y) * .9, 7.6 - y * .17 + Math.max(0, 4 - y) * .8, (x, _, z) => (x * 5 + z * 3 + 90) % 7 < 2 ? barkDark : bark);
        const limbs = [[[0, 22, 0], [-13, 34, -2]], [[2, 22, 0], [14, 33, -1]], [[-13, 34, -2], [-24, 40, 2]], [[-13, 34, -2], [-9, 47, -4]], [[14, 33, -1], [25, 38, 3]], [[14, 33, -1], [12, 47, -3]]];
        limbs.forEach(([from, to], i) => tree.line(...from, ...to, i & 1 ? bark : barkDark, i < 2 ? 5 : 3));
        for (const [x, y, z, r] of [[-25, 43, 2, 9], [-9, 51, -4, 11], [26, 41, 3, 9], [12, 51, -3, 11], [1, 46, -3, 10]]) tree.ball(x, y, z, r * 1.15, r * .72, r, () => roll() > .93 ? lit(glow, .5) : leaf[Math.floor(roll() * 3)]);
        tree.box(-3, 5, 5, 2, 14, 8, (x, y, z) => tree.has(x, y, z) ? (Math.abs(x + .5) + Math.abs(y - 9) * .6 > 4 ? null : lit(glow, .85)) : null);
        for (let i = 0; i < 9; i++) { const x = Math.round(-26 + i * 6.4 + roll() * 2), y = 38 + Math.round(roll() * 4), long = 4 + Math.round(roll() * 9); tree.box(x, y - long, 4, x, y, 4, 0x3d8a5a).box(x, y - long - 1, 4, x, y - long - 1, 4, lit(glow, 1)); }
        const stones = [7, 12, 10, 17, 23].map((tall, i) => {
            const s = new Sculpture().box(-3, 0, -2, 2, tall, 2, (x, y) => (x * 7 + y * 3 + 30) % 11 === 0 ? 0x5d6f6a : 0x74877f, 1);
            s.box(-3, tall - 2, -2, 2, tall - 1, 2, (x, y, z) => s.has(x, y, z) ? lit(glow, .7) : null);
            s.stamp(i & 1 ? ['##', '.#', '.#', '.#'] : ['###', '#.#', '#.#', '###'], i & 1 ? -1 : -2, tall - 4, 3, { '#': lit(glow, .5) });
            return { mesh: s.mesh(), at: [-32 + i * 3.4, 0, 16 - i * 8.4], turn: [0, .5, (i % 3 - 1) * .05] };
        });
        const pond = (x, z) => Math.hypot((x - 25) / 9, (z - 21) / 10) < 1;
        const pads = new Sculpture();
        for (const [x, z, r] of [[22, 18, 2.4], [28, 24, 2.8], [25, 27, 1.8]]) pads.disc(x, 0, z, r, r, 0x4fa35f);
        pads.box(27, 1, 23, 28, 1, 24, lit(0xffb0e0, .4));
        return {
            title: 'The Data Grove', sky: { top: tone(0x07171f), mid: tone(0x12474a), low: tone(0x3f9468), horizon: .62, softness: .6, stars: .9, disc: { x: .17, y: .84, size: .06, halo: .6, color: tone(0xd9ffe6, 1.1) } },
            sun: { from: [-.45, .8, .62], color: tone(0xd4f2dd, 1.15) }, ambient: { sky: tone(0x5fa8a0, .55), ground: tone(0x2f7a58, .36) }, rim: { from: [.65, .4, -.72], color: tone(glow, 1.2) },
            fog: { color: tone(0x1d5a52), near: 26, far: 330 }, graph: [0x173c38, 0x1d5148, 0x2b6f55, 0x3f9468],
            lamps: [{ at: [0, 14, -16], color: tone(glow, 1.6), reach: 46, pulse: t => 1 + Math.sin(t * 1.4) * .15 }, { at: [25, 18, -6], color: tone(0xff9be0, 1), reach: 32 }, { at: [2, 34, 18], color: tone(0xffe2b8, .7), reach: 46 }],
            ground: plot((x, z, r) => pond(x, z) ? lit(r() > .7 ? 0x3fb8b0 : 0x2a8f92, .3) : r() > .8 ? 0x4f8a4a : r() > .4 ? 0x3d7442 : 0x35683d, [0x2f4a34, 0x4a3a2e, 0x3f3128, 0x34292a, 0x2a2226], { bumps: (x, z) => pond(x, z) ? -1 : 0 }),
            props: [
                { mesh: tree.mesh(), at: [2, 0, -27] }, ...stones, { mesh: pads.mesh(), at: [0, -2, 0] },
                { mesh: mushroom(19, 9, 0xb8486f, 0xffc6ea, 0xf3c9b4), at: [28, 0, -9] }, { mesh: mushroom(11, 6, 0x9a4aa0, 0xffc6ea, 0xf3c9b4), at: [21, 0, -3] }, { mesh: mushroom(7, 4, 0xb8486f, 0xffc6ea, 0xf3c9b4), at: [31, 0, 3] },
                sprinkle(80, 14, (s, x, z, r) => { if (!pond(x, z)) s.box(x, 0, z, x, 1 + Math.floor(r() * 3), z, r() > .5 ? 0x5fa052 : 0x4a8a4c); })
            ],
            air: [wander([glow, 0xfff0a0, glow]), wander([glow], { count: 14, wide: 90, tall: 60, size: 1.2 })], bloom: .42
        };
    },
    paladin(livery) {
        const marble = 0xf3ede0, gold = 0xe8b13c, white = 0xffffff;
        const column = tall => {
            const s = new Sculpture().box(-5, 0, -5, 4, 2, 4, marble).box(-5, tall - 3, -5, 4, tall, 4, marble).box(-4, tall - 5, -4, 3, tall - 4, 3, gold, 1).box(-4, 3, -4, 3, 3, 3, gold, 1);
            for (let y = 4; y < tall - 5; y++) s.disc(0, y, 0, 3.8, 3.8, (x, _, z) => (x + z) & 1 ? 0xe2d9c8 : marble);
            return s.mesh();
        };
        const crane = new Sculpture().box(-3, 0, -3, 2, 3, 2, iron);
        for (let y = 4; y <= 74; y++) for (const [x, z] of [[-2, -2], [1, -2], [-2, 1], [1, 1]]) crane.put(x, y, z, 0xf2b53a);
        for (let y = 6; y <= 72; y += 4) crane.box(-2, y, -2, 1, y, 1, (x, _, z) => x === -2 || x === 1 || z === -2 || z === 1 ? 0xd18f22 : null);
        crane.box(-10, 73, -2, 58, 73, 1, (x, y, z) => z === -2 || z === 1 || x % 4 === 0 ? 0xf2b53a : null).box(-10, 76, -1, 58, 76, 0, 0xd18f22);
        for (let x = -10; x <= 58; x += 4) crane.box(x, 74, -1, x, 75, 0, 0xd18f22);
        crane.box(-11, 68, -3, -7, 73, 2, iron, 1).box(-3, 63, 2, 4, 70, 5, livery.cloth, 1).box(-2, 65, 6, 3, 68, 6, lit(0xc8f2ff, .3));
        const load = new Sculpture().box(-1, 11, 0, -1, 33, 0, iron).line(-9, 11, 0, -1, 15, 0, iron).line(8, 11, 0, -1, 15, 0, iron).mesh();
        const sway = t => ({ at: [Math.sin(t * .7) * 1.4, Math.sin(t * .5) * .6, 0], turn: [0, Math.sin(t * .4) * .14, Math.sin(t * .7) * .04] });
        const puff = [lit(white, .22), lit(0xc9e2f6, .16)], clouds = [cloud(3, puff), cloud(8, puff), cloud(15, puff)];
        const drifting = (at, i, grow) => ({ mesh: clouds[i % 3], at, grow, casts: false, move: t => ({ at: [Math.sin(t * .12 + i) * 5, Math.sin(t * .3 + i * 2) * 1, 0] }) });
        return {
            title: 'The Cloud Docks', sky: { top: tone(0x3f97e0), mid: tone(0xb5e2f6), low: tone(0xfff3d6), horizon: .66, softness: .55, stars: 0, disc: { x: .1, y: .84, size: .055, halo: .2, color: tone(0xfffae6, 4) } },
            sun: { from: [-.5, .8, .62], color: tone(0xfff0cf, 1.8) }, ambient: { sky: tone(0xb0d8f5, .66), ground: tone(0xf0d8a8, .3) }, rim: { from: [.7, .4, -.7], color: tone(0xffe6ae, 1.2) },
            fog: { color: tone(0xd2ecf6), near: 40, far: 420 }, graph: [0xe4f0f6, 0xcfe4f0, 0xf6e9c8, 0xaed4ec],
            lamps: [],
            ground: plot((x, z, roll) => { const r = Math.max(Math.abs(x + 1), Math.abs(z + 1)); return r > 20 && r < 23 || r > 33 ? gold : ((x >> 2) + (z >> 2)) & 1 ? marble : roll() > .5 ? 0xe6decd : 0xeae2d2; }, [0xe0d6c3, 0xcfc4b0, gold, 0xbfb39e, 0xa89c88]),
            props: [
                { mesh: crate(livery.crate), at: [-22, 0, -27], turn: [0, .05, 0] }, { mesh: crate(livery.cloth), at: [-21, 11, -28], turn: [0, -.06, 0] }, { mesh: crate(0xf0e2c4), at: [-24, 22, -27], turn: [0, .1, 0] }, { mesh: crate(0x35507a), at: [-28, 0, -13], turn: [0, 1.48, 0] },
                { mesh: crane.mesh(), at: [-31, 0, -31] }, { mesh: load, at: [22, 40, -31], move: sway }, { mesh: crate(livery.crate, 18, 10, 9), at: [22, 40, -31], move: sway },
                { mesh: column(26), at: [29, 0, -8] }, { mesh: column(14), at: [30, 0, 14] }, { mesh: column(9), at: [-30, 0, 16] },
                drifting([-58, -20, -10], 0, 1.9), drifting([60, -16, -22], 1, 2.2), drifting([-46, -28, 34], 2, 1.7), drifting([52, -30, 36], 3, 1.8), drifting([-8, -34, 50], 4, 1.9), drifting([-92, 26, -120], 5, 2.6), drifting([84, 44, -140], 6, 3), drifting([-30, 74, -170], 7, 2.4)
            ],
            air: [rise([0xfff3c0, white], { count: 26, speed: 3, size: .7, glow: .9 })], bloom: .24
        };
    },
    wanderer(livery) {
        const sand = 0xe59a5c, rock = [0xc4583a, 0xd97548, 0xa9442f, 0xe8935c];
        const road = (x, z) => Math.abs(x + 1 + Math.sin(z * .12) * 2) < 5 || Math.abs(z + 1 + Math.sin(x * .1) * 2) < 5;
        const sign = new Sculpture().box(-2, 0, -2, 1, 43, 1, wood, 1).box(-3, 43, -3, 2, 44, 2, woodDark);
        [[36, 1, livery.cloth], [29, -1, livery.third], [22, 1, livery.pale], [15, -1, 0x6f9a4a]].forEach(([y, side, color]) => {
            for (let i = 0; i < 17; i++) { const tall = i > 12 ? 2 - Math.floor((i - 12) / 2) : 2; sign.box(side * (i - 3), y - tall, 2, side * (i - 3), y + tall, 3, i % 9 === 0 ? blend(color, 0x2a1a1a, .3) : color); }
            sign.box(Math.min(side * 1, side * 8), y, 4, Math.max(side * 1, side * 8), y, 4, blend(color, 0xffffff, .6));
        });
        const tent = new Sculpture();
        for (let z = -11; z <= 11; z++) for (let y = 0; y <= 18; y++) {
            const w = Math.round((18 - y) * .74);
            for (const x of [-w - 1, w]) tent.box(x, y, z, x + (x < 0 ? 1 : 0), y, z, Math.floor((z + 22) / 4) & 1 ? livery.cloth : 0xf6e7cc);
            if (z === -11) tent.box(-w, y, z, w - 1, y, z, livery.deep);
        }
        tent.box(-1, 18, -12, 0, 20, 12, woodDark).box(-5, 0, 2, 4, 1, 8, livery.third);
        const cactus = (tall, arms) => { const s = new Sculpture().box(-2, 0, -2, 1, tall, 1, (x, y, z) => (x + z) & 1 ? 0x4f8f55 : 0x5fa564, 1); if (arms) s.box(-7, tall * .5 | 0, -1, -3, (tall * .5 | 0) + 2, 1, 0x4f8f55).box(-7, tall * .5 | 0, -1, -5, tall * .8 | 0, 1, 0x5fa564).box(2, tall * .35 | 0, -1, 6, (tall * .35 | 0) + 2, 1, 0x4f8f55).box(4, tall * .35 | 0, -1, 6, tall * .66 | 0, 1, 0x5fa564); return s.box(-1, tall + 1, -1, 0, tall + 1, 0, 0xff8fae).mesh(); };
        const mesa = new Sculpture(), roll = dice(9);
        for (let y = 0; y <= 34; y++) { const band = rock[Math.floor(y / 4) % 4], w = 9 - Math.sin(y * .3) * 1.2; mesa.ball(-13, y, 0, w, 1, 7, band); if (y < 30) mesa.ball(13, y, 0, w * .8, 1, 6, band); if (y > 25) mesa.box(-14, y, -5 + (y & 1), 14, y, 4, band); }
        for (let i = 0; i < 40; i++) mesa.put(Math.round(roll() * 44 - 22), Math.round(roll() * 3), Math.round(roll() * 12 - 2), rock[i % 4]);
        const pit = new Sculpture();
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; pit.box(Math.round(Math.cos(a) * 5), 0, Math.round(Math.sin(a) * 5), Math.round(Math.cos(a) * 5) + 1, 1, Math.round(Math.sin(a) * 5) + 1, 0x8d7a74); }
        pit.line(-4, 1, -2, 3, 1, 2, woodDark, 2).line(3, 1, -3, -3, 1, 3, wood, 2);
        return {
            title: 'The Crossroads', sky: { top: tone(0x54307a), mid: tone(0xf0745e), low: tone(0xffd98a), horizon: .64, softness: .5, stars: .35, disc: { x: .19, y: .72, size: .1, halo: .9, color: tone(0xffe6a0, 1.6) } },
            sun: { from: [-.52, .72, .66], color: tone(0xffd5a0, 1.85) }, ambient: { sky: tone(0xd49ac0, .52), ground: tone(0xf08a50, .32) }, rim: { from: [.7, .35, -.72], color: tone(0xff9a5e, 1.7) },
            fog: { color: tone(0xf29a70), near: 40, far: 400 }, graph: [0xb55a4a, 0xd77a4e, 0xe89a5c, 0x8f4668],
            lamps: [{ at: [-27, 9, 12], color: tone(0xff9a40, 2.2), reach: 30, pulse: t => 1 + Math.sin(t * 10) * .12 }, { at: [-22, 30, 12], color: tone(livery.glow, .8), reach: 26 }],
            ground: plot((x, z, r) => road(x, z) ? (r() > .7 ? 0xf6c98a : 0xf2be7c) : r() > .82 ? 0xd58648 : r() > .4 ? sand : 0xdc8f52, [0xcf7f48, 0xb8603c, 0xa24c36, 0x8c3e34, 0x733440], { bumps: (x, z) => !road(x, z) && Math.abs(x) > 24 && Math.abs(z) > 22 ? 1 : 0 }),
            props: [
                { mesh: sign.mesh(), at: [27, 0, -15], turn: [0, -.12, 0] }, { mesh: tent.mesh(), at: [-24, 0, -22], turn: [0, .42, 0] }, { mesh: mesa.mesh(), at: [6, 0, -30] },
                { mesh: cactus(19, true), at: [30, 0, 8], turn: [0, .4, 0] }, { mesh: cactus(9, false), at: [-32, 0, -4] }, { mesh: cactus(7, false), at: [24, 0, 25] }, { mesh: pit.mesh(), at: [-27, 0, 12] },
                sprinkle(46, 21, (s, x, z, r) => { if (!road(x, z)) s.box(x, 0, z, x, Math.floor(r() * 2), z, r() > .5 ? 0xb8a24a : 0xc98a4a); })
            ],
            air: [rise([0xffe0a0, 0xffb070], { count: 34, speed: 3, size: .7, glow: .8 }), flames([-27, 2, 12], 9, fireColors, undefined, undefined, 30)], bloom: .3
        };
    }
};

/** Names and moods for each realm, without building its scenery. */
export const realmNames = { mage: 'The Viewport', warrior: 'The Server Forge', knight: 'The Kernel Keep', shaman: 'The Data Grove', paladin: 'The Cloud Docks', wanderer: 'The Crossroads' };

/** Build a hero's home. `levels` holds 49 activity levels from 0 to 4, oldest first. */
export function buildRealm(classKey, look, levels) {
    const realm = (realms[classKey] || realms.wanderer)(look.livery);
    return {
        ...realm, name: realm.title, turntable: { yaw: 0 }, cast: [], sway: .06, vignette: .34,
        sun: { span: 62, centre: [0, 14, 0], ...realm.sun }, tilt: { centre: .5, clear: .3, fade: .4, strength: .85 },
        props: [realm.ground, plaza(levels, activityColors[classKey] || activityColors.wanderer), ...realm.props, ...neighbours(realm.graph, 12)]
    };
}

/** The opening scene: six heroes around one fire, camped on the contribution graph. */
export function buildCamp() {
    const greens = [0x1d2a33, 0x17513a, 0x1c7445, 0x2f9e55, 0x57cf73], roll = dice(41);
    // Three cells of tile to one of gap: the proportions of the real graph.
    const patch = (left, right, back, front) => {
        const s = new Sculpture();
        for (let gx = left; gx <= right; gx++) for (let gz = back; gz <= front; gz++) {
            const away = Math.hypot(gx + .5, gz + .5), worn = away < 2.4;
            const level = worn ? 0 : Math.min(4, Math.floor(roll() ** 1.7 * 5.4));
            s.box(gx * 4, -2, gz * 4, gx * 4 + 3, -2, gz * 4 + 3, 0x16202a);
            s.box(gx * 4, -1, gz * 4, gx * 4 + 2, -1, gz * 4 + 2, worn ? 0x4a4038 : greens[level]);
            if (!worn && level > 2 && away > 10 && roll() > .5) s.box(gx * 4, 0, gz * 4, gx * 4 + 2, 0, gz * 4 + 2, greens[level]);
        }
        return s.mesh({ undersides: false });
    };
    const lay = (mesh, x = 0) => ({ mesh, at: [x, 0, 0], grow: 2.5, casts: false });
    const middle = patch(-19, 18, -13, 12), strip = patch(-9, 8, 13, 24), flank = patch(-34, -20, -13, 12), corner = patch(-23, -10, 13, 16);
    const props = [
        lay(middle),
        // Tall windows see further forward, short and wide ones further out to both sides.
        lay(strip), lay(flank), lay(flank, 530), lay(corner), lay(corner, 320),
        // One huge block below keeps the ground going in a window of any shape.
        { mesh: new Sculpture().box(0, 0, 0, 0, 0, 0, 0x121a22).mesh(), at: [-600, -1205.2, -600], grow: 1200, casts: false, bedrock: true }
    ];

    // Far trees are built from fewer, larger blocks: cheaper to draw, and they sit back behind the heroes.
    const needles = [[0x15403c, 0x1d5548], [0x123639, 0x194a45], [0x1a4a3c, 0x256650]];
    const firs = [fir(17, needles[0]), fir(14, needles[1]), fir(20, needles[2])];
    for (let i = 0; i < 70; i++) {
        const row = i % 3, x = -345 + i * 10 + roll() * 8, bow = Math.abs(x) / 200;
        props.push({ mesh: firs[Math.floor(roll() * 3)], at: [x, -2, -66 - row * 28 - roll() * 10 + bow * 40], turn: [0, roll() * 6, 0], grow: 2.5 + row * .4 + roll() * .6, casts: false });
    }
    const peaks = new Sculpture();
    for (let x = -56; x <= 56; x++) {
        const tall = Math.round(1.5 + 3.4 * Math.abs(Math.sin(x * .23 + 1)) + 1.8 * Math.abs(Math.sin(x * .61)) + Math.sin(x * 1.7) * .8);
        peaks.box(x, 0, 0, x, tall, 0, (_, y) => y > tall - 1 && tall > 5 ? 0x7c93c4 : 0x2a3d68);
    }
    props.push({ mesh: peaks.mesh(), at: [0, -6, -270], grow: 11, casts: false });

    const tent = (cloth, pale) => {
        const s = new Sculpture();
        for (let z = -12; z <= 12; z++) for (let y = 0; y <= 20; y++) {
            const w = Math.round((20 - y) * .74);
            for (const x of [-w - 1, w]) s.box(x, y, z, x + (x < 0 ? 1 : 0), y, z, Math.floor((z + 24) / 5) & 1 ? cloth : pale);
            if (z === 9) s.box(-w, y, z, w - 1, y, z, (x) => Math.abs(x + .5) < (14 - y) * .5 ? lit(0xffb64d, .75) : blend(cloth, 0x0b1020, .35));
        }
        return s.box(-1, 20, -13, 0, 22, 13, woodDark).mesh();
    };
    props.push({ mesh: tent(0x9a4a55, 0xd8c6a4), at: [-112, 0, -36], turn: [0, .75, 0], grow: 1.35 }, { mesh: tent(0x3f6f8f, 0xd8c6a4), at: [114, 0, -38], turn: [0, -.8, 0], grow: 1.35 });

    const pit = new Sculpture();
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.round(Math.cos(a) * 9), z = Math.round(Math.sin(a) * 9); pit.box(x - 1, 0, z - 1, x + 1, 1 + (i % 3 === 0 ? 1 : 0), z + 1, i & 1 ? 0x7d7f8c : 0x676a78, 1); }
    pit.line(-7, 1, -3, 5, 3, 2, 0x5b3825, 3).line(5, 1, -5, -5, 3, 3, 0x6e4630, 3).line(-1, 1, -7, 0, 4, 5, 0x4a2c1e, 3).disc(0, 0, 0, 6, 6, lit(0xff6a24, .6));
    props.push({ mesh: pit.mesh(), at: [0, 0, 0] });
    const log = new Sculpture();
    for (let x = -12; x <= 11; x++) log.ball(x + .5, 3, 0, .6, 3, 3, x === -12 || x === 11 ? 0xc79a68 : (x + 13) % 7 === 0 ? 0x4a3024 : 0x6b4632);
    const stump = log.mesh();
    props.push({ mesh: stump, at: [-30, 0, 27], turn: [0, .5, 0] }, { mesh: stump, at: [31, 0, 28], turn: [0, -.45, 0] });

    const camp = {
        name: 'The Campfire', sway: .05, vignette: .5, bloom: .4, exposure: 1.06, cast: [], props,
        /** Raise for a summoning, lower for an error; `tint` recolors the flames to a class. */
        heat: 1, tint: null, warmth: 1,
        sky: { top: tone(0x060a1a), mid: tone(0x15294f), low: tone(0x3b6184), horizon: .6, softness: .4, stars: 1, disc: { x: .86, y: .8, size: .06, halo: .36, color: tone(0xf1f4ff, 1.02) } },
        sun: { from: [.5, .62, -.4], color: tone(0x8fb4ff, .9), span: 120, centre: [0, 10, -10] },
        ambient: { sky: tone(0x4a6aa8, .42), ground: tone(0x2c3f6a, .24) }, rim: { from: [.1, .5, -.85], color: tone(0x86aaff, 1.25) },
        fog: { color: tone(0x1a3358), near: 20, far: 330, strength: .96 }, tilt: { centre: .3, clear: .22, fade: .4, strength: .9 },
        lamps: [{ at: [0, 34, 96], color: tone(0xffdcc0, .78), reach: 200 }, { at: [-98, 12, -16], color: tone(0xffa23c, 1.6), reach: 40 }, { at: [100, 12, -18], color: tone(0xffa23c, 1.6), reach: 40 }],
        fire(time) {
            const flicker = 1 + Math.sin(time * 11.3) * .06 + Math.sin(time * 7.1 + 1) * .07 + Math.sin(time * 23) * .03;
            const base = this.tint === null ? 0xffa860 : blend(0xffa860, this.tint, .62);
            return { at: [Math.sin(time * 6.1) * .6, 14 + Math.sin(time * 8.7) * .5, Math.cos(time * 5.3) * .6], color: tone(base, 2.5 * flicker * this.warmth) };
        }
    };
    camp.air = [
        flames([0, 2, 0], 19, fireColors, () => camp.heat, () => camp.tint, 110),
        rise([0xffb04a, 0xff7a2a, 0xffe08a], { count: 34, wide: 14, tall: 74, speed: 15, size: .8, glow: 2.6 }),
        wander([0xbfffb0, 0xfff0a0], { count: 22, wide: 200, tall: 26, size: .8, glow: 2 })
    ];
    return camp;
}
