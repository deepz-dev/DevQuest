import { blend, dice, lit, Sculpture } from './voxel.js';

export const skins = [0xf6d3b8, 0xeab58c, 0xcf9160, 0xa66a42, 0x7c4a30, 0x573325];
export const hairs = [0x2b2430, 0x54301f, 0x96502a, 0xd69a45, 0xefdcb2, 0xa9adb8, 0xc04a30, 0x3d6f8f];

/** Four hand-picked dyes per class, so no two colors in a figure ever clash by accident. */
export const liveries = {
    mage: [
        { name: 'Dusk', cloth: 0x5145c4, deep: 0x2f2683, pale: 0xffc7a3, glow: 0xff86c0 },
        { name: 'Coral', cloth: 0xe05a6c, deep: 0x98324e, pale: 0xffe6bd, glow: 0x73e2ff },
        { name: 'Lagoon', cloth: 0x1c8d97, deep: 0x115565, pale: 0xf7e2b2, glow: 0xffc65c },
        { name: 'Orchid', cloth: 0x9144a8, deep: 0x592770, pale: 0xcdf3e2, glow: 0x8dffc9 }
    ],
    warrior: [
        { name: 'Ember', cloth: 0xb9382b, deep: 0x6d1d1f, pale: 0xf2b54c, glow: 0xff7a26 },
        { name: 'Moss', cloth: 0x64803a, deep: 0x3a4d24, pale: 0xe9d08b, glow: 0xffa32b },
        { name: 'Cobalt', cloth: 0x2f62ad, deep: 0x1c3a6e, pale: 0xf0d9a6, glow: 0xff8a3a },
        { name: 'Ochre', cloth: 0xc98d29, deep: 0x7e5118, pale: 0x5f2c2a, glow: 0xff6a3a }
    ],
    knight: [
        { name: 'Azure', cloth: 0x2f74d8, deep: 0x1b4587, pale: 0xf4f0e2, glow: 0x66e4ff },
        { name: 'Crimson', cloth: 0xbc3448, deep: 0x75202f, pale: 0xf6dfae, glow: 0xffb84a },
        { name: 'Verdigris', cloth: 0x2b9580, deep: 0x19594f, pale: 0xf3ead2, glow: 0x8dffd8 },
        { name: 'Violet', cloth: 0x6f50bd, deep: 0x432f79, pale: 0xf2e6f5, glow: 0xd39bff }
    ],
    shaman: [
        { name: 'Fern', cloth: 0x3f9150, deep: 0x235636, pale: 0xd6e487, glow: 0x7dffb0 },
        { name: 'Marsh', cloth: 0x2d8288, deep: 0x1a4e56, pale: 0xf0d58c, glow: 0x6ff0ff },
        { name: 'Berry', cloth: 0x99406d, deep: 0x5b2443, pale: 0xf6c08f, glow: 0xff9be0 },
        { name: 'Autumn', cloth: 0xcc7a2b, deep: 0x7d4519, pale: 0xf7dd90, glow: 0xffe066 }
    ],
    paladin: [
        { name: 'Harbor', cloth: 0x1f7fae, deep: 0x134f70, pale: 0xf7ecd2, glow: 0x3fe08a, crate: 0xe0592e },
        { name: 'Scarlet', cloth: 0xc63c3c, deep: 0x7c2329, pale: 0xf9ecd0, glow: 0x46e09a, crate: 0x2a8f9c },
        { name: 'Pine', cloth: 0x2f8053, deep: 0x1c4d35, pale: 0xf6ecd2, glow: 0x9dff6a, crate: 0xe7a92f },
        { name: 'Royal', cloth: 0x5b4cc0, deep: 0x362c7a, pale: 0xf5ead9, glow: 0x5ce6ff, crate: 0xd8456a }
    ],
    wanderer: [
        { name: 'Canyon', cloth: 0xc9573f, deep: 0x7e2f2a, pale: 0xf0ad43, third: 0x2d7378, glow: 0xffc457 },
        { name: 'Meadow', cloth: 0x5f9140, deep: 0x37572a, pale: 0xefdc93, third: 0x8a5632, glow: 0xffd766 },
        { name: 'Market', cloth: 0x3f449b, deep: 0x272a63, pale: 0xe0638f, third: 0xf3c65d, glow: 0xffb35c },
        { name: 'Coast', cloth: 0x2a83a6, deep: 0x19506a, pale: 0xf4efe0, third: 0xe2765c, glow: 0xffcf70 }
    ]
};

/** Three heads per class. A style lists only the choices that stay visible under it. */
export const styles = {
    mage: [{ name: 'Short hair' }, { name: 'Long hair' }, { name: 'Pigtails' }],
    warrior: [{ name: 'Mohawk' }, { name: 'Braids' }, { name: 'Goggles' }],
    knight: [{ name: 'Closed visor', hides: ['skin', 'hair'] }, { name: 'Open visor' }, { name: 'No helmet' }],
    shaman: [{ name: 'Carved mask' }, { name: 'Painted face' }, { name: 'Shadow hood', hides: ['hair'] }],
    paladin: [{ name: 'Long braid' }, { name: 'Full beard' }, { name: 'Cropped' }],
    wanderer: [{ name: 'Clean-shaven' }, { name: 'Bearded' }, { name: 'Scarf up' }]
};

/** Armour trim improves with level, so a figure shows its progress without a number. */
export const ranks = [
    { name: 'Iron', from: 1, metal: 0x8a94a2, dark: 0x545c69, shine: 0xc2cad4 },
    { name: 'Bronze', from: 5, metal: 0xbd7c43, dark: 0x7c4b28, shine: 0xeab27a },
    { name: 'Silver', from: 10, metal: 0xccd5df, dark: 0x8390a0, shine: 0xffffff },
    { name: 'Gold', from: 15, metal: 0xe8b13c, dark: 0xa06f1f, shine: 0xffe08a }
];
export const rankFor = level => ranks.findLast(rank => level >= rank.from) || ranks[0];

const steel = 0xa7b7ca, steelDark = 0x66758a, steelPale = 0xdbe5ef, under = 0x262c3b;
const leather = 0x6e4630, leatherDark = 0x44291e, wood = 0x8a5a3a, woodDark = 0x5b3825, bone = 0xe9ddc2;
const iron = 0x4d5563, ironDark = 0x2f3541, chassis = 0x272c38, night = 0x171a24;

/** Joints form a tree: each hangs from its parent and carries one sculpture. */
function skeleton() {
    const joints = [], names = new Map();
    return {
        joints,
        add(name, parent, at, shape = null, turn = [0, 0, 0], free = false) {
            names.set(name, joints.length);
            joints.push({ name, parent: parent ? names.get(parent) : -1, at, turn, free, mesh: shape && shape.mesh() });
            return this;
        },
        /** Something held: it follows the hand but keeps its own angle to the ground. */
        hold(name, hand, at, shape, turn) { return this.add(name, hand, at, shape, turn, true); }
    };
}

/** Dark eyes vanish into deep skin, so those faces get a column of white beside each one. */
const deepSkin = skin => (skin >> 16 & 255) < 0xb0;
function eyesOn(head, skin, y, z, tall, eyes = 0x231c2b) {
    if (deepSkin(skin)) head.box(-5, y, z, -5, y + tall, z, lit(0xf4ece4, .14)).box(4, y, z, 4, y + tall, z, lit(0xf4ece4, .14));
    head.box(-4, y, z, -3, y + tall, z, eyes).put(-4, y + tall, z, lit(0xffffff, .35));
    head.box(2, y, z, 3, y + tall, z, eyes).put(2, y + tall, z, lit(0xffffff, .35));
}

/** A friendly rounded head facing +z, 12 wide and 11 tall, with a separate pair of eyelids. */
function face(look, { eyes = 0x231c2b, brow = look.hair, smile = true } = {}) {
    const skin = look.skin, shade = blend(skin, 0x8a3b3b, .28), s = new Sculpture();
    s.box(-6, 0, -5, 5, 10, 5, skin, 2);
    s.box(-7, 4, -1, -7, 6, 0, shade);
    eyesOn(s, skin, 4, 5, 2, eyes);
    s.box(6, 4, -1, 6, 6, 0, shade);
    if (brow) s.box(-5, 8, 5, -3, 8, 5, brow).box(2, 8, 5, 4, 8, 5, brow);
    s.box(-1, 3, 6, 0, 3, 6, blend(skin, 0xffffff, .12));
    s.put(-5, 3, 5, shade).put(4, 3, 5, shade);
    if (smile) s.box(-1, 1, 5, 0, 1, 5, blend(shade, 0x4a1020, .5)).put(-2, 2, 5, blend(shade, 0x4a1020, .5)).put(1, 2, 5, blend(shade, 0x4a1020, .5));
    return s;
}

const lids = ({ skin }) => {
    const color = blend(skin, 0x8a3b3b, .16), wide = deepSkin(skin) ? 1 : 0;
    return new Sculpture().box(-4 - wide, 0, 0, -3, 2, 0, color).box(2, 0, 0, 3 + wide, 2, 0, color);
};

/** Shared idle: breathing, a glance toward the pointer and the occasional blink. */
function idle(j, t, mood, { pace = 1.7, bob = .28, neck = .16 } = {}) {
    const breath = Math.sin(t * pace);
    j.body.at[1] = breath * bob;
    j.head.at[1] = breath * neck;
    j.head.turn[1] = mood.look[0] + Math.sin(t * .43) * .07 + mood.shake * Math.sin(t * 15) * .4;
    j.head.turn[0] = mood.look[1] + Math.sin(t * .61 + 1) * .03;
    if (j.lids) j.lids.grow[1] = (t * .27) % 1 > .965 || (t * .27 + .42) % 1 > .98 ? 1 : 0;
    if (j.cape) j.cape.turn[0] = .06 + Math.sin(t * 1.1) * .045 + mood.act * .25;
    return breath;
}

/** Rise quickly, hold, settle: turns 0–1 progress into the weight of a signature move. */
const swell = (p, rise = .25, fall = .6) => p <= 0 || p >= 1 ? 0
    : p < rise ? 1 - (1 - p / rise) ** 3 : p > fall ? 1 - ((p - fall) / (1 - fall)) ** 2 : 1;

/** One whole turn over a move, so whatever spins ends where it began. */
const whirl = p => p * p * (3 - 2 * p) * Math.PI * 2;

function mage(look) {
    const { cloth, deep, pale, glow } = look.livery, { metal } = look.rank, rig = skeleton();
    const primaries = [0xff5d73, 0xffc94d, 0x4fd6a2, 0x57b6ff];

    const robe = new Sculpture();
    for (let y = 0; y <= 13; y++) {
        const wide = 9.2 - y * .34;
        robe.disc(0, y, 0, wide, wide * .84, (x, _, z) => {
            const spoke = Math.floor((Math.atan2(x + .5, z + .5) + Math.PI) * 3.5);
            if (y === 0 || y === 3) return pale;
            if (y < 3) return y === 1 || (spoke & 1) ? primaries[spoke % 4] : deep;
            return spoke % 4 === 0 ? deep : cloth;
        });
    }
    robe.box(-2, 3, 5, 1, 13, 8, (x, y, z) => robe.has(x, y, z) ? pale : null);
    robe.box(-5, 0, 6, -3, 1, 9, leatherDark).box(2, 0, 6, 4, 1, 9, leatherDark);
    rig.add('robe', null, [0, 0, 0], robe);

    const body = new Sculpture().box(-5, 0, -4, 4, 8, 3, cloth, 1);
    body.box(-5, 0, -4, 4, 1, 3, leather).box(-2, 0, 4, 1, 1, 4, metal);
    body.disc(0, 7, 0, 8.2, 6.6, deep).disc(0, 8, 0, 7.4, 6, pale);
    body.box(-1, 5, 5, 0, 6, 6, lit(glow, .9)).box(-2, 4, 4, 1, 7, 5, (x, y, z) => body.has(x, y, z) ? null : metal);
    rig.add('body', null, [0, 13, 0], body);

    const sleeve = new Sculpture();
    for (let y = 0; y >= -9; y--) sleeve.disc(-1.5, y, 0, 2.3 - y * .2, 2.3 - y * .2, y === -9 ? metal : y === -8 ? deep : cloth);
    sleeve.box(-3, -12, -2, 0, -10, 1, look.skin, 1);
    rig.add('armR', 'body', [-5.5, 7, 0], sleeve, [-.6, -.5, -.62]);
    rig.add('armL', 'body', [5.5, 7, 0], sleeve.flipped(), [-1.3, .85, .5]);

    const head = face(look);
    const wisps = look.style === 1;
    head.box(-7, wisps ? -5 : 0, -6, 6, 11, 0, look.hair, 2).box(-7, wisps ? -6 : -1, 0, -6, 8, 3, look.hair).box(6, wisps ? -6 : -1, 0, 6, 8, 3, look.hair).box(5, 7, 0, 5, 8, 4, look.hair);
    if (wisps) head.box(-7, -7, -9, 6, 2, -5, look.hair, 1);
    head.box(-6, 8, 4, 5, 10, 6, look.hair).cut(-3, 8, 5, -2, 8, 6).cut(1, 8, 5, 1, 8, 6);
    if (look.style === 2) head.box(-9, -6, -2, -7, 3, 1, look.hair, 1).box(6, -6, -2, 8, 3, 1, look.hair, 1).box(-9, 1, -2, -7, 1, 1, pale).box(6, 1, -2, 8, 1, 1, pale);
    rig.add('head', 'body', [0, 9, 0], head).add('lids', 'head', [0, 4, 5.15], lids(look));

    const hat = new Sculpture();
    hat.disc(0, 0, 0, 13.2, 12.6, cloth).disc(0, -1, 0, 13.6, 13, deep, .84);
    hat.disc(0, 1, 0, 7.8, 7.6, pale).disc(0, 2, 0, 7.6, 7.4, pale);
    for (let y = 3; y <= 19; y++) {
        const up = (y - 3) / 16;
        hat.disc(up ** 2 * 7, y, -up * 3, 7.3 - up * 5.9, 7.1 - up * 5.7, y === 8 || y === 13 ? deep : cloth);
    }
    hat.box(8, 18, -4, 11, 20, -2, cloth, 1).box(10, 15, -4, 12, 18, -2, cloth, 1);
    hat.box(-2, 1, 7, 1, 4, 7, metal).box(-1, 2, 8, 0, 3, 8, lit(glow, .9));
    rig.add('hat', 'head', [0, 9, -.5], hat, [-.1, 0, .07]);
    rig.add('bobble', 'hat', [11.5, 14.6, -2.5], new Sculpture().box(-2, -4, -2, 1, -1, 1, lit(0xffd75e, .8)));

    const staff = new Sculpture().box(-1, -13, -1, 0, 17, 0, wood);
    for (const y of [-12, -3, 3, 15]) staff.box(-2, y, -2, 1, y, 1, metal);
    // A pointer arrow: every front-end spell starts with a click.
    staff.stamp([
        '#..........', '##.........', '#o#........', '#oo#.......', '#ooo#......', '#oooo#.....', '#ooooo#....',
        '#oooooo#...', '#ooooooo#..', '#oooo#####.', '#oo#oo#....', '#o#.#oo#...', '##..#oo#...', '#....#oo#..', '.....###...'
    ], -6, 32, -1, { '#': 0xfdf6ea, o: lit(glow, .8) }, 2);
    rig.hold('staff', 'armR', [-1.5, -11, 1], staff, [0, .12, .05]);

    const window_ = (rows, colors) => new Sculpture()
        .box(-6, -5, 0, 5, 4, 0, lit(0xfff8ee, .28)).box(-5, -4, 0, 4, 1, 0, deep)
        .stamp(['.rag'], -5, 3, 1, { r: lit(0xff5d73, .5), a: lit(0xffc94d, .5), g: lit(0x4fd6a2, .5) })
        .stamp(rows, -4, 1, 1, colors);
    const ink = { a: lit(glow, .8), b: lit(0xfff8ee, .6), c: lit(0x57b6ff, .8), d: lit(0xffc94d, .8), e: lit(0x4fd6a2, .8) };
    rig.add('pane0', null, [17, 32, 8], window_(['bbbbb...', 'aaa.....', '........', 'cccc.dd.', 'bbbbbb..'], ink));
    rig.add('pane1', null, [17, 32, 8], window_(['......dd', '..e...dd', '.eee.e..', 'eeeeeeee', 'cccccccc'], ink));
    rig.add('pane2', null, [17, 32, 8], window_(['.aa..aa.', 'aaaaaaaa', 'aaaaaaaa', '..aaaa..', '...aa...'], ink));

    return {
        joints: rig.joints, height: 50, spark: [glow, ...primaries], strike: [15, 36, 7],
        move(j, t, mood) {
            const act = swell(mood.act);
            const breath = idle(j, t, mood);
            j.robe.turn[1] = Math.sin(t * .8) * .03;
            j.hat.turn[2] = Math.sin(t * 1.1) * .03 - act * .12;
            j.bobble.turn[2] = Math.sin(t * 1.9) * .22;
            j.armR.turn[0] = breath * .03 - act * .9;
            j.staff.turn[0] = act * .18;
            j.staff.turn[2] = act * -.12;
            j.armL.turn[0] = Math.sin(t * 1.3) * .06 - act * .3;
            for (let i = 0; i < 3; i++) {
                const angle = t * .55 + whirl(mood.act) + i * Math.PI * 2 / 3, wide = 7.5 + act * 9;
                const pane = j['pane' + i];
                // The windows circle the mage on a tilt: low in front, so they never cover the face.
                pane.at = [Math.sin(angle) * wide + act * -16, Math.sin(t * 1.4 + i * 2) * 1.2 + (i - 1) * 3 * (1 - act) + act * (2 - 15 * Math.cos(angle)), Math.cos(angle) * (4.5 + act * 14) - act * 5];
                pane.turn[1] = Math.sin(angle) * .5;
                pane.turn[2] = Math.sin(t + i) * .08;
                pane.grow.fill(.82 + act * .3);
            }
        }
    };
}

function warrior(look) {
    const { cloth, deep, pale, glow } = look.livery, { metal, dark, shine } = look.rank, { skin, hair } = look, rig = skeleton();
    const muscle = blend(skin, 0x8a3b3b, .16), tan = blend(skin, 0xffffff, .1), fur = 0xc9b391, furDark = 0x967c5b, roll = dice(77);

    const leg = new Sculpture().box(-4, -6, -3, 2, 0, 3, deep, 1);
    leg.box(-4, -9, -3, 2, -5, 3, leather).box(-4, -9, 4, 2, -8, 6, iron, 0).box(-3, -7, 4, 1, -7, 5, iron);
    leg.box(-5, -5, -4, 3, -4, 4, (x, y, z) => (x + z + y) & 1 ? fur : furDark, 1);
    rig.add('legR', null, [-5, 9, 0], leg).add('legL', null, [5, 9, 0], leg.flipped());

    const body = new Sculpture();
    body.box(-7, 0, -4, 6, 5, 4, skin, 1).box(-10, 4, -5, 9, 14, 4, skin, 2);
    body.box(-8, 8, 5, -2, 12, 5, tan, 1).box(1, 8, 5, 7, 12, 5, tan, 1);
    body.box(-1, 2, 4, 0, 13, 4, muscle).paint(-5, 4, 4, 4, 4, 4, muscle).paint(-5, 6, 4, 4, 6, 4, muscle);
    for (const lean of [1, -1]) for (let y = 3; y <= 14; y++) {
        const x = Math.round(lean * (y - 8) * 1.15);
        body.box(x - 1, y, 5, x + 1, y, 6, leather).box(x - 1, y, -6, x + 1, y, -5, leather);
    }
    body.box(-2, 6, 6, 1, 9, 7, metal, 1).box(-1, 7, 7, 0, 8, 7, lit(glow, .9));
    body.box(-8, -1, -5, 7, 1, 5, leatherDark).box(-3, -2, 6, 2, 2, 6, metal).box(-2, -1, 6, 1, 1, 6, ironDark).box(-1, 0, 7, 0, 0, 7, shine);
    for (let y = -2; y >= -6; y--) {
        const wide = 8 + Math.floor((-2 - y) / 2);
        body.box(-wide, y, -5, wide - 1, y, 5, (x, _, z) => Math.abs(x + .5) < 4 && z > 0 ? null : ((x + 40) % 4 === 0 ? deep : y === -6 ? pale : cloth), 0);
        body.cut(-wide + 1, y, -4, wide - 2, y, 4);
    }
    body.box(-4, -8, 5, 3, -2, 5, (x, y) => y === -8 ? (x & 1 ? pale : null) : y === -7 || x === -4 || x === 3 ? pale : cloth);
    for (let i = 0; i < 190; i++) {
        const angle = roll() * Math.PI * 2, r = .72 + roll() * .34;
        const x = Math.round(Math.cos(angle) * 9.5 * r - .5), z = Math.round(Math.sin(angle) * 6.6 * r - .5);
        body.box(x, 13, z, x, 14 + Math.round(roll() * 1.6), z, roll() > .4 ? fur : furDark);
    }
    rig.add('body', null, [0, 9, 0], body);

    const arm = new Sculpture().ball(-2.5, -1, 0, 4.7, 4.6, 4.7, skin).box(-5, -7, -3, 0, -1, 2, skin, 1).paint(-6, -3, 3, 1, -2, 5, tan);
    arm.box(-6, -5, -4, 1, -4, 3, (x, y, z) => arm.has(x, y, z) ? cloth : null);
    arm.box(-6, -12, -4, 1, -7, 3, leather, 1).box(-6, -12, -4, 1, -11, 3, metal, 1).box(-6, -8, -4, 1, -8, 3, metal, 1);
    arm.box(-5, -16, -3, 0, -12, 2, skin, 1).paint(-5, -14, 2, 0, -14, 2, muscle);
    rig.add('armR', 'body', [-9.5, 11, 0], arm, [-.72, -.35, -.42]);

    const gauntlet = new Sculpture().box(-6, -8, -3, 0, -1, 2, under, 1).box(-8, -14, -5, 1, -5, 4, iron, 2);
    gauntlet.box(-8, -7, -5, 1, -6, 4, (x, y, z) => gauntlet.has(x, y, z) ? metal : null).box(-8, -13, -5, 1, -13, 4, (x, y, z) => gauntlet.has(x, y, z) ? metal : null);
    for (const y of [-9, -11]) gauntlet.paint(-6, y, 4, -1, y, 4, lit(glow, 1)).paint(-8, y, -2, -8, y, 1, lit(glow, 1));
    gauntlet.box(-7, -18, -4, 0, -14, 3, ironDark, 1).paint(-5, -18, 3, -5, -15, 3, night).paint(-2, -18, 3, -2, -15, 3, night);
    gauntlet.ball(-3, .5, 0, 7, 6, 7, iron).cut(-11, -7, -8, 5, -4, 8).box(-6, -8, -3, 0, -4, 2, under, 1);
    gauntlet.ball(-3, -2.2, 0, 7.4, 1.4, 7.4, metal);
    for (const [x, z] of [[-9, -3], [-9, 2], [-5, 5], [-2, 5]]) gauntlet.box(x, 1, z, x, 1, z, shine);
    gauntlet.box(-7, 5, -1, -6, 8, 0, bone).box(-9, 3, -1, -8, 6, 0, bone).box(-7, 9, -1, -7, 9, -1, bone);
    rig.add('armL', 'body', [9.5, 11, 0], gauntlet.flipped(), [-.12, 0, .22]);

    const head = new Sculpture().box(-5, 0, -5, 4, 9, 4, skin, 2);
    head.box(-6, 3, -1, -6, 5, 0, muscle).box(5, 3, -1, 5, 5, 0, muscle);
    eyesOn(head, skin, 4, 4, 1);
    head.box(-5, 7, 5, -2, 7, 5, hair).put(-2, 6, 5, hair).box(1, 7, 5, 4, 7, 5, hair).put(1, 6, 5, hair).box(-1, 2, 5, 0, 5, 5, tan);
    head.paint(-5, 6, -5, 4, 9, 3, (x, y, z) => blend(skin, hair, .4));
    if (look.style === 1) { // Braids and war paint instead of a beard.
        head.box(-5, 9, -5, 4, 11, 3, hair, 2).box(-6, 3, -5, 5, 10, -1, hair, 1).paint(-5, 6, 4, 4, 7, 4, skin).box(-5, 7, 5, -2, 7, 5, hair).box(1, 7, 5, 4, 7, 5, hair);
        for (const x of [-8, 5]) for (let y = 4; y >= -9; y--) head.box(x, y, 1, x + 2, y, 3, y === -7 || y === -1 ? metal : (y & 1 ? hair : blend(hair, 0xffffff, .12)));
        head.paint(-5, 2, 4, -2, 3, 4, cloth).paint(1, 2, 4, 4, 3, 4, cloth).box(-1, 1, 4, 0, 1, 4, blend(muscle, 0x4a1020, .5));
    } else {
        const lock = (x, y) => (x * 3 + y * 5 + 60) % 7 < 2 ? blend(hair, 0xffffff, .16) : hair;
        head.box(-6, -4, 1, 5, 3, 6, lock, 1).box(-5, -6, 2, 4, -4, 6, lock, 1).box(-3, -8, 3, 2, -6, 6, lock, 1);
        head.box(-2, 1, 5, 1, 1, 6, blend(muscle, 0x4a1020, .55)).box(-4, 2, 6, 3, 2, 7, lock).cut(-1, 2, 7, 0, 2, 7);
        for (const x of [-5, 3]) head.box(x, -9, 4, x + 1, -5, 5, hair).box(x, -8, 4, x + 1, -8, 6, metal);
        if (look.style === 2) { // A smith: bald, with goggles pushed up.
            head.box(-6, 7, -6, 5, 8, 5, (x, y, z) => x === -6 || x === 5 || z === -6 || z === 5 ? leatherDark : null).paint(-5, 9, -5, 4, 9, 4, skin);
            for (const x of [-5, 1]) head.box(x, 7, 5, x + 3, 10, 7, metal, 1).box(x + 1, 8, 8, x + 2, 9, 8, lit(glow, .8));
        } else for (let z = -7; z <= 3; z++) {
            const top = 12 + Math.round(3 * Math.sin((z + 8) / 11 * Math.PI));
            head.box(-2, 9, z, 1, top - 1, z, hair).box(-1, top, z, 0, top + (z & 1), z, blend(hair, 0xffffff, .16));
        }
        if (look.style !== 2) head.box(-2, 4, -8, 1, 11, -6, hair);
    }
    rig.add('head', 'body', [0, 13, 2], head).add('lids', 'head', [0, 3, 4.15], lids(look));

    // A rack-mounted blade server, sharpened.
    const blade = new Sculpture().box(-1, -5, -1, 0, 5, 0, (x, y) => y & 1 ? cloth : deep).box(-2, -8, -2, 1, -6, 1, metal, 1);
    blade.box(-7, 6, -3, 6, 8, 2, iron, 1).box(-8, 5, -2, -7, 9, 1, metal).box(6, 5, -2, 7, 9, 1, metal);
    blade.box(-5, 9, -2, 4, 42, 1, (x, y) => {
        if (y > 35 && x < -5 + (y - 35) * 1.6) return null;
        const row = (y - 9) % 6;
        if (row === 5) return night;
        if (x === -5 || x === 4) return iron;
        return row === 1 || row === 3 ? (x > -2 ? night : chassis) : chassis;
    });
    blade.box(5, 9, -1, 6, 43, 0, (x, y) => x === 6 && y > 41 ? null : steelPale).box(7, 10, -1, 7, 40, 0, 0xffffff);
    for (let y = 9; y <= 33; y += 6) blade.box(1, y + 4, 2, 3, y + 4, 2, pale).box(1, y + 4, -3, 3, y + 4, -3, pale);
    const leds = phase => {
        const s = new Sculpture();
        for (let i = phase, y = 9; y <= 33; y += 6, i++) {
            const color = i % 3 === 0 ? lit(0xffb13b) : lit(0x4dff9a);
            for (const z of [2, -3]) s.put(-4 + (i & 1), y + 1 + (i & 1) * 2, z, color).put(-4, y + 3 - (i & 1) * 2, z, color);
        }
        return s;
    };
    rig.hold('blade', 'armR', [-2.5, -14, 0], blade, [-.1, .28, .2]).add('ledsA', 'blade', [0, 0, 0], leds(0)).add('ledsB', 'blade', [1, 0, 0], leds(1));

    return {
        joints: rig.joints, height: 48, spark: [glow, 0xffd27a, 0xfff2cf], strike: [-10, 1, 16], heavy: true,
        move(j, t, mood) {
            const breath = idle(j, t, mood, { pace: 1.35, bob: .34, neck: .1 });
            const lift = mood.act < .4 ? swell(mood.act, .36, .99) : Math.max(0, 1 - (mood.act - .4) / .09), slam = mood.act > .4 ? swell((mood.act - .4) / .6, .14, .5) : 0;
            j.armR.turn[0] = breath * .025 - lift * 1.7 + slam * .1;
            j.armR.turn[2] = -lift * .1;
            j.blade.turn[0] = breath * .012 - lift * .75 + slam * 1.5;
            j.blade.turn[2] = -(lift + slam) * .16;
            j.armL.turn[0] = -breath * .04 - lift * .4;
            j.armL.turn[2] = breath * .02 + lift * .2;
            j.body.turn[0] = -lift * .12 + slam * .22;
            j.body.at[1] -= slam * 1.2;
            j.ledsA.tint = [1, 1, 1, Math.sin(t * 5.3) > -.2 ? 3.2 : .15];
            j.ledsB.tint = [1, 1, 1, Math.sin(t * 7.9 + 2) > .1 ? 3.2 : .15];
        }
    };
}

function knight(look) {
    const { cloth, deep, pale, glow } = look.livery, { metal, dark, shine } = look.rank, rig = skeleton();

    const leg = new Sculpture().box(-3, -9, -3, 1, 0, 2, under).box(-3, -8, -3, 1, -5, 3, steel, 1);
    leg.box(-4, -9, -3, 2, -8, 5, steelDark, 1).box(-3, -7, 3, 1, -7, 4, steelDark).box(-3, -4, -2, 1, -3, 3, metal, 1).box(-3, -2, -3, 1, -1, 3, steel, 1);
    rig.add('legR', null, [-4, 9, 0], leg).add('legL', null, [4, 9, 0], leg.flipped());

    const body = new Sculpture().box(-7, 0, -5, 6, 12, 4, steel, 2).box(-6, 0, -4, 5, 1, 3, under);
    body.box(-7, -1, -5, 6, 1, 4, leatherDark, 1).box(-8, -5, -4, -5, -1, 3, steel, 1).box(4, -5, -4, 7, -1, 3, steel, 1).paint(-8, -5, -5, 7, -5, 4, metal);
    body.box(-4, -7, 5, 3, 10, 5, (x, y) => y === -7 ? (x === -4 || x === 3 ? null : pale) : x === -4 || x === 3 || y === -6 ? pale : cloth);
    body.box(-4, -7, -6, 3, 10, -6, cloth).box(-5, -1, 5, 4, 1, 6, leatherDark).box(-2, -2, 6, 1, 2, 7, metal, 1);
    body.stamp(['.g..g.', 'gssssg', '.sggs.', '.sggs.', 'gssssg', '.g..g.'], -3, 9, 6, { g: metal, s: pale });
    body.box(-5, 12, -4, 4, 13, 3, metal, 1);
    rig.add('body', null, [0, 9, 0], body);
    const cape = new Sculpture();
    for (let y = 0; y >= -18; y--) {
        const wide = 6 + Math.floor(-y / 6);
        cape.box(-wide, y, -1, wide - 1, y, 0, (x, _, z) => (((x + 40) >> 1) % 3 === 0) === (z === 0) ? null : y < -16 ? pale : ((x + 40) >> 1) % 3 === 0 ? deep : cloth);
    }
    rig.add('cape', 'body', [0, 11, -5.5], cape);

    const arm = new Sculpture().box(-4, -9, -3, 0, 0, 2, under, 1).box(-4, -9, -3, 0, -4, 2, steel, 1).box(-5, -6, -4, 1, -5, 3, metal, 1);
    arm.box(-5, -12, -3, 1, -9, 2, steelDark, 1).ball(-2.5, .5, -.5, 5.6, 5, 5.6, steel).cut(-9, -6, -7, 4, -3, 6);
    arm.box(-4, -9, -3, 0, -3, 2, (x, y, z) => arm.has(x, y, z) ? null : under).ball(-2.5, -1.9, -.5, 6, 1.2, 6, metal).ball(-2.5, 4.6, -.5, 2.4, 1.3, 2.4, metal);
    rig.add('armR', 'body', [-6.5, 10, 0], arm, [-.78, -.35, -.5]).add('armL', 'body', [6.5, 10, 0], arm.flipped(), [-.8, .55, .5]);

    const head = new Sculpture(), plume = new Sculpture(), { hair } = look;
    if (look.style === 2) { // Bare-headed, hair tied back.
        head.add(face(look)).box(-7, 3, -6, 6, 12, 1, hair, 2).box(-6, 9, 1, 5, 12, 5, hair, 1).box(-7, 6, 1, -7, 9, 3, hair).box(6, 6, 1, 6, 9, 3, hair);
        head.box(-6, 9, 6, 1, 10, 6, hair).box(-6, 8, 6, -4, 8, 6, hair).box(-7, 0, -6, 6, 0, 5, metal).box(-7, -1, -6, 6, -1, 5, steel);
        for (let i = 0; i < 17; i++) {
            const y = 0 - Math.max(0, i - 4), z = -6 - Math.min(i, 5), wide = i > 13 ? 1 : 2;
            plume.box(-wide, y - 2, z - 1, wide - 1, y, z + 1, i === 4 ? metal : i & 1 ? hair : blend(hair, 0xffffff, .12));
        }
    } else {
        head.box(-7, 0, -6, 6, 13, 6, steel, 2);
        if (look.style === 1) { // Visor up.
            head.cut(-5, 1, 0, 4, 9, 6).add(face(look).cut(-7, 0, -5, -6, 10, 5).cut(5, 0, -5, 6, 10, 5)).box(-5, 9, 4, 4, 9, 6, hair).box(-5, 8, 6, -2, 8, 6, hair);
            head.box(-8, 10, 2, 7, 13, 8, steel, 1).box(-7, 10, 8, 6, 10, 9, metal).box(-5, 12, 9, 4, 12, 9, night).box(-1, 11, 9, 0, 13, 9, metal);
            head.box(-8, 8, -1, -8, 10, 1, metal).box(7, 8, -1, 7, 10, 1, metal).box(-6, 0, 7, 5, 0, 7, metal);
        } else {
            head.cut(-5, 6, 6, 4, 8, 6).box(-6, 6, 5, 5, 8, 5, night).box(-4, 6, 5, -3, 7, 5, lit(glow, 1)).box(2, 6, 5, 3, 7, 5, lit(glow, 1));
            head.box(-7, 9, 7, 6, 10, 7, metal, 0).cut(-7, 9, 7, -6, 10, 7).cut(5, 9, 7, 6, 10, 7).box(-8, 9, -5, -8, 10, 5, metal).box(7, 9, -5, 7, 10, 5, metal).box(-1, 1, 7, 0, 12, 7, metal);
            for (const [x, y] of [[-4, 4], [-3, 2], [2, 4], [3, 2], [-4, 0], [3, 0]]) head.paint(x, y, 6, x, y, 6, night);
        }
        head.paint(-7, 0, -6, 6, 0, 6, metal).paint(-7, 1, -6, 6, 1, 5, steelDark).box(-2, 14, -5, 1, 14, 4, metal);
        for (let y = -14; y <= 8; y++) for (let z = -14; z <= 13; z++) {
            const r = Math.hypot(y + 7, z + .5), angle = Math.atan2(z + .5, y + 7);
            if (r < 7.6 || r > 13.4 + Math.sin(angle * 9) * .5 || angle > .85 || angle < -2.2) continue;
            const wide = r > 12 ? 1 : 2;
            plume.box(-wide, y, z, wide - 1, y, z, Math.floor((angle + 4) * 5) % 2 ? cloth : blend(cloth, 0xffffff, .18));
        }
    }
    rig.add('head', 'body', [0, 13, 0], head);
    if (look.style) rig.add('lids', 'head', [0, 4, 5.15], lids(look));
    rig.add('plume', 'head', [0, 14, 0], plume);

    // The shield is a processor: gold pins, green board, heat spreader, live die.
    const shield = new Sculpture().box(-8, -8, 0, 7, 7, 1, dark, 1).box(-8, -8, 2, 7, 7, 2, 0x17594a, 1);
    for (let i = -7; i <= 6; i += 2) for (const [x, y] of [[i, 8], [i, -9], [8, i], [-9, i]]) shield.box(x, y, 0, x, y, 1, metal);
    for (const i of [-6, -3, 0, 2, 5]) shield.box(i, 5, 3, i, 6, 3, metal).box(i, -7, 3, i, -6, 3, metal).box(5, i, 3, 6, i, 3, metal).box(-7, i, 3, -6, i, 3, metal);
    shield.box(-5, -5, 3, 4, 4, 3, steelPale, 0).box(-5, -5, 3, 4, -5, 3, steel).box(4, -5, 3, 4, 4, 3, steel).box(-4, -4, 4, 3, 3, 4, 0xf4f8fc, 1);
    shield.put(-5, 4, 4, metal).put(-4, 4, 4, metal).put(-5, 3, 4, metal).box(-2, -2, 5, 1, 1, 5, lit(glow, 1), 0);
    shield.stamp(['####', '#..#', '#..#', '####'], -2, 1, 5, { '#': metal });
    rig.hold('shield', 'armL', [2, -9, 3.5], shield, [0, .22, -.04]);

    const sword = new Sculpture().box(-1, -4, -1, 0, 2, 0, leather).box(-2, -6, -2, 1, -5, 1, metal, 1).box(-5, 3, -1, 4, 4, 0, metal).box(-6, 4, -1, -6, 5, 0, metal).box(5, 4, -1, 5, 5, 0, metal);
    sword.box(-2, 5, -1, 1, 31, 0, (x, y) => (y > 29 && (x === -2 || x === 1)) ? null : x === -2 ? steelPale : x === 1 ? 0xffffff : steel);
    for (let y = 6; y <= 27; y++) sword.box(y % 8 < 4 ? -1 : 0, y, -1, y % 8 < 4 ? -1 : 0, y, 0, lit(glow, .9));
    rig.hold('sword', 'armR', [-2, -10.5, 0], sword, [.04, .15, .24]);

    return {
        joints: rig.joints, height: 46, spark: [glow, 0xffffff, metal], strike: [6, 18, 16],
        move(j, t, mood) {
            const breath = idle(j, t, mood, { pace: 1.5, bob: .22 });
            const act = swell(mood.act, .2, .62);
            j.plume.turn[0] = Math.sin(t * 1.2) * .035 - act * .12;
            j.armR.turn[0] = breath * .02 - act * 1.25;
            j.armR.turn[2] = -act * .35;
            j.sword.turn[0] = act * .3;
            j.sword.turn[2] = breath * .01 + act * .3;
            j.armL.turn[0] = breath * .025 - act * .55;
            j.shield.turn[1] = -act * .22;
            j.shield.at[2] = act * 2;
            j.shield.tint = [1, 1, 1, 2.2 + Math.sin(t * 2.4) * .7 + act * 5];
            j.sword.tint = [1, 1, 1, 2 + Math.sin(t * 2.4 + 1) * .5 + act * 4];
            j.body.turn[1] = act * .22;
        }
    };
}

function shaman(look) {
    const { cloth, deep, pale, glow } = look.livery, { metal } = look.rank, rig = skeleton(), roll = dice(19);
    const shadow = blend(deep, 0x0b0e14, .45);

    const robe = new Sculpture().box(-5, 1, -4, 4, 15, 4, shadow, 1);
    for (let y = 1; y <= 19; y++) {
        const layer = Math.floor((y - 1) / 4), within = (y - 1) % 4, wide = 10.6 - layer * 1.15 - within * .42;
        const tip = layer === 0 ? pale : blend(cloth, pale, .32);
        robe.disc(0, y, -.5, wide, wide * .86, (x, _, z) => {
            const spoke = Math.floor((Math.atan2(x + .5, z + 1) + Math.PI) * 4.2 + layer * .5);
            if (z > 0 && Math.abs(x + .5) < 3.6 - y * .09) return null;
            if (within === 0) return spoke & 1 ? tip : null;
            return within === 1 && spoke & 1 ? tip : within === 1 ? cloth : within === 2 ? blend(cloth, deep, .5) : deep;
        }, .55);
    }
    for (const [x, start] of [[-3, 0], [-1, 1], [0, 1], [2, 0]]) for (let y = 13 - start; y >= 4 + start; y--) {
        robe.put(x, y, 5, y % 3 === 0 ? (x === -1 || x === 0 ? lit(glow, .8) : metal) : bone);
    }
    robe.box(-6, 0, 3, -2, 1, 8, look.skin, 1).box(1, 0, 3, 5, 1, 8, look.skin, 1).box(-6, 1, 3, -2, 2, 4, bone).box(1, 1, 3, 5, 2, 4, bone);
    rig.add('robe', null, [0, 0, 0], robe);

    const body = new Sculpture();
    for (let y = 0; y <= 4; y++) body.disc(0, y, 0, 9.6 - y * .8, 8 - y * .7, (x, _, z) => y === 0 && (x + z) & 1 ? null : y < 2 ? bone : y === 2 ? 0xc7b48e : deep);
    for (let i = 0; i < 26; i++) {
        const angle = i / 26 * Math.PI * 2, x = Math.round(Math.cos(angle) * 9 - .5), z = Math.round(Math.sin(angle) * 7.4 - .5);
        body.box(x, -3 + (i & 1), z, x, 0, z, i % 3 === 0 ? pale : bone);
    }
    rig.add('body', null, [0, 18, 0], body);

    const arm = new Sculpture().box(-4, -8, -2, -1, 0, 1, look.skin, 1).box(-4, -4, -2, -1, -3, 1, bone).box(-5, -9, -3, 0, -8, 2, bone, 1).box(-5, -7, -3, 0, -7, 2, metal, 1).box(-4, -12, -2, -1, -9, 1, look.skin, 1);
    rig.add('armR', 'body', [-6, 1, 1], arm, [-.75, -.55, -.75]).add('armL', 'body', [6, 1, 1], arm.flipped(), [-1.35, .85, .5]);

    const head = new Sculpture().box(-6, 0, -6, 5, 12, 3, look.hair, 2);
    for (let i = 0; i < 44; i++) { // A mane of leaves and hair behind the mask.
        const angle = -.6 + roll() * (Math.PI + 1.2), r = 7 + roll() * 2.4, x = Math.round(Math.cos(angle) * r * 1.05 - .5), y = Math.round(6 + Math.sin(angle) * r);
        head.line(Math.round(x * .6), Math.round(6 + (y - 6) * .6), 0, x, y, -1 - Math.round(roll() * 3), roll() > .3 ? look.hair : cloth);
    }
    if (look.style === 1) { // Unmasked, with luminous paint and a bone circlet.
        head.add(face(look, { brow: null })).box(-7, 2, -6, -7, 11, 2, look.hair).box(6, 2, -6, 6, 11, 2, look.hair).box(-6, 10, -5, 5, 12, 5, look.hair, 1);
        head.box(-7, 8, -6, 6, 9, 6, (x, y, z) => x === -7 || x === 6 || z === -6 || z === 6 ? ((x + z + 40) % 4 === 0 ? pale : bone) : null).box(-1, 7, 7, 0, 10, 7, lit(glow, 1)).box(-2, 8, 7, 1, 9, 7, lit(glow, .8));
        for (const x of [-5, 2]) head.paint(x, 2, 5, x + 2, 2, 5, lit(glow, .55)).put(x + 1, 0, 5, lit(glow, .55));
        for (const x of [-8, 7]) for (let y = 3; y >= -8; y--) head.box(x, y, 2, x, y, 3, y % 4 === 0 ? metal : look.hair);
    } else if (look.style === 2) { // A deep hood with nothing in it but eyes.
        head.box(-8, -3, -7, 7, 13, 6, cloth, 3).box(-7, -3, -7, 6, -2, 5, deep, 1).box(-3, 12, -10, 2, 15, -4, cloth, 1).box(-2, 14, -13, 1, 16, -8, deep, 1);
        head.box(-6, -1, 5, 5, 11, 7, pale, 2).cut(-5, 0, 1, 4, 9, 7).box(-5, 0, 0, 4, 9, 0, 0x0d1118);
        for (const [x, y] of [[-4, 4], [2, 4], [-1, 7]]) head.box(x, y, 1, x + 1, y + 1, 1, lit(glow, 1));
    } else {
        head.box(-8, -4, 4, 7, 14, 5, wood, 3).box(-6, -3, 6, 5, 13, 6, 0xb77f4e, 2).box(-1, 3, 7, 0, 9, 7, 0xd79a62).box(-2, 2, 7, 1, 3, 7, 0xd79a62);
        head.paint(-6, 13, 6, 5, 13, 6, pale).paint(-6, 1, 6, -4, 1, 6, cloth).paint(3, 1, 6, 5, 1, 6, cloth).paint(-6, 3, 6, -5, 3, 6, pale).paint(4, 3, 6, 5, 3, 6, pale);
        for (const x of [-6, 1]) head.box(x, 5, 7, x + 4, 8, 7, woodDark).box(x + 1, 6, 7, x + 3, 7, 7, lit(glow, 1));
        head.box(-2, 10, 7, 1, 12, 7, woodDark).box(-1, 10, 7, 0, 12, 7, lit(glow, 1)).box(-4, -2, 7, 3, 0, 7, (x, y) => y === -1 ? woodDark : x & 1 ? bone : woodDark);
    }
    rig.add('head', 'body', [0, 3, 2], head, [.1, 0, 0]);
    if (look.style === 1) rig.add('lids', 'head', [0, 4, 5.15], lids(look));

    // Antlers that branch like a decision tree; exactly one path is taken.
    const antlers = new Sculpture(), taken = new Sculpture();
    const branch = [[[-3, 0, 0], [-6, 5, -1]], [[-6, 5, -1], [-12, 7, -1]], [[-6, 5, -1], [-6, 12, -2]], [[-12, 7, -1], [-17, 9, 0]], [[-12, 7, -1], [-13, 13, -1]], [[-6, 12, -2], [-10, 17, -2]], [[-6, 12, -2], [-3, 17, -2]]];
    for (const [from, to] of branch) antlers.line(...from, ...to, bone, 2);
    for (const [x, y, z] of [[-18, 9, -1], [-14, 13, -2], [-11, 17, -3], [-4, 17, -3]]) antlers.box(x, y, z + 1, x + 2, y + 2, z + 2, blend(glow, 0x4a5a55, .7));
    antlers.mirror();
    for (const [x0, y0, z0, x1, y1, z1] of [[2, 0, 1, 5, 5, 0], [5, 5, 0, 11, 7, 0], [11, 7, 0, 12, 13, 0]]) taken.line(x0, y0, z0, x1, y1, z1, lit(glow, .75), 2);
    taken.box(11, 13, -2, 13, 15, 0, lit(glow, 1)).box(10, 12, -3, 14, 16, 1, (x, y, z) => taken.has(x, y, z) || (Math.abs(x - 12) + Math.abs(y - 14) + Math.abs(z + 1) > 3) ? null : lit(glow, .9));
    rig.add('antlers', 'head', [0, 12, 0], antlers).add('taken', 'antlers', [0, 0, 0], taken);

    // An abacus on a pole, the oldest data tool there is.
    const staff = new Sculpture();
    for (let y = -14; y <= 15; y++) staff.box(-1 + (y % 11 === 0 ? 1 : 0), y, -1, y % 13 === 0 ? 1 : 0, y, 0, y % 7 === 0 ? woodDark : wood);
    staff.box(-9, 15, -2, 8, 16, 1, woodDark).box(-9, 31, -2, 8, 32, 1, woodDark).box(-9, 15, -2, -8, 32, 1, wood).box(7, 15, -2, 8, 32, 1, wood);
    for (const y of [19, 24, 29]) staff.box(-7, y, -1, 6, y, -1, metal);
    staff.box(-10, 32, -2, -8, 34, 1, bone).box(7, 32, -2, 9, 34, 1, bone).box(-2, 13, -2, 1, 15, 1, metal);
    rig.hold('staff', 'armR', [-2.5, -10.5, 0], staff, [0, .25, .15]);
    const dyes = [lit(glow, .7), blend(cloth, 0xffffff, .22), pale];
    [[-7, -4, -1], [-7, -4, 1, 4], [-7, 1, 4]].forEach((row, i) => {
        const string = new Sculpture();
        row.forEach((x, n) => string.box(x, -1, -2, x + 1, 1, 1, dyes[(i + (n > 1 ? 1 : 0)) % 3], 0));
        rig.add('beads' + i, 'staff', [0, 19 + i * 5, 0], string);
    });
    for (let i = 0; i < 3; i++) rig.add('spirit' + i, null, [0, 26, 0], new Sculpture().box(-1, -1, -1, 0, 0, 0, lit(glow, 1)).box(-2, -1, -1, 1, 0, 0, lit(glow, .5)).box(-1, -2, -1, 0, 1, 0, lit(glow, .5)));

    return {
        joints: rig.joints, height: 51, spark: [glow, pale, 0xffffff], strike: [0, 40, 6],
        move(j, t, mood) {
            const breath = idle(j, t, mood, { pace: 1.2, bob: .3, neck: .3 });
            const act = swell(mood.act, .3, .65);
            j.head.turn[2] = Math.sin(t * .9) * .06 + act * Math.sin(t * 14) * .08;
            j.robe.turn[1] = Math.sin(t * .6) * .03;
            j.armR.turn[0] = breath * .03 - act * .5;
            j.staff.turn[2] = act * -.1;
            j.armL.turn[0] = Math.sin(t * 1.1) * .08 - act * .9;
            j.taken.tint = [1, 1, 1, 2 + Math.sin(t * 2.1) + act * 6];
            [5, 1, 1].forEach((reach, i) => { j['beads' + i].at[0] = Math.round((Math.sin(t * (.7 + i * .23) + i + whirl(mood.act) * 2) * .5 + .5) * reach); });
            for (let i = 0; i < 3; i++) {
                const angle = t * .5 + whirl(mood.act) + i * 2.1, wide = 17 + Math.sin(t * .7 + i) * 2;
                j['spirit' + i].at = [Math.cos(angle) * wide, Math.sin(t * 1.1 + i * 2) * 5 + act * 8, Math.sin(angle) * wide * .7];
                j['spirit' + i].turn = [t, t * 1.3 + i, 0];
            }
        }
    };
}

function paladin(look) {
    const { cloth, deep, pale, glow, crate } = look.livery, { metal, dark, shine } = look.rank, rig = skeleton();
    const ivory = 0xf3ebdc, ivoryShade = 0xcdbfa8;

    const leg = new Sculpture().box(-3, -11, -3, 1, 0, 2, ivoryShade).box(-3, -9, -3, 1, -5, 3, ivory, 1).box(-4, -11, -3, 2, -10, 5, metal, 1).box(-3, -9, 3, 1, -9, 4, metal);
    leg.box(-3, -4, -2, 1, -3, 3, metal, 1).box(-3, -2, -3, 1, 0, 3, ivory, 1);
    rig.add('legR', null, [-4, 11, 0], leg).add('legL', null, [4, 11, 0], leg.flipped());

    const body = new Sculpture().box(-6, 0, -4, 5, 12, 3, ivory, 1).box(-7, 6, -5, 6, 12, 4, ivory, 2);
    body.box(-6, 0, -4, 5, 2, 4, leather).box(-3, -1, 4, 2, 3, 5, metal, 1);
    body.box(-6, 5, 5, 5, 5, 5, metal).box(-6, 11, 5, 5, 11, 5, metal).box(-6, 6, 5, 5, 10, 5, 0xfbf6ec);
    // Build, test, ship, repeat.
    body.stamp(['.##..##.', '#..##..#', '#..##..#', '.##..##.'], -4, 10, 6, { '#': lit(glow, .85) });
    body.box(-4, -10, 4, 3, -1, 4, (x, y) => y === -10 ? (x & 1 ? metal : null) : y === -9 || x === -4 || x === 3 ? metal : cloth).box(-4, -10, -5, 3, -1, -5, cloth);
    body.box(-8, -5, -4, -5, 0, 3, ivory, 1).box(4, -5, -4, 7, 0, 3, ivory, 1).paint(-8, -5, -4, 7, -5, 3, metal).box(-5, 12, -4, 4, 13, 3, metal, 1);
    rig.add('body', null, [0, 11, 0], body);
    const cape = new Sculpture();
    for (let y = 0; y >= -22; y--) {
        const wide = 6 + Math.floor(-y / 5);
        cape.box(-wide, y, -1, wide - 1, y, 0, (x, _, z) => (((x + 40) >> 1) % 3 === 0) === (z === 0) ? null : y < -20 ? metal : ((x + 40) >> 1) % 3 === 0 ? deep : cloth);
    }
    rig.add('cape', 'body', [0, 12, -5.5], cape);

    const arm = new Sculpture().box(-4, -10, -3, 0, 0, 2, ivoryShade, 1).box(-5, -10, -3, 1, -5, 2, ivory, 1).box(-5, -10, -4, 1, -9, 3, metal, 1).box(-4, -13, -2, 0, -10, 1, look.skin, 1);
    arm.ball(-2.5, 1, -.5, 5.8, 4.6, 5.6, ivory).cut(-9, -6, -7, 4, -2, 6).box(-4, -10, -3, 0, -2, 2, (x, y, z) => arm.has(x, y, z) ? null : ivoryShade).ball(-2.5, -1.2, -.5, 6.3, 1.3, 6, metal);
    for (let i = 0; i < 4; i++) arm.line(-6 - i, 2 + i, 1 - i, -9 - i, 6 + i * 2, -2 - i, i & 1 ? 0xffffff : ivory, 2);
    rig.add('armR', 'body', [-6.5, 10, 0], arm, [-1.05, -.7, -.55]).add('armL', 'body', [6.5, 10, 0], arm.flipped(), [-.2, 0, .24]);

    const head = face(look), { hair } = look, bright = blend(hair, 0xffffff, .14);
    head.box(-7, 2, -6, 6, 12, 1, hair, 2).box(-6, 9, 2, 5, 12, 5, hair, 1).box(-7, 5, 1, -7, 9, 3, hair).box(6, 5, 1, 6, 9, 3, hair).box(-6, 9, 6, 0, 10, 6, hair).put(-6, 8, 6, hair);
    if (look.style === 1) head.box(-6, -1, 1, 5, 2, 5, hair, 1).box(-2, 1, 6, 1, 1, 6, blend(look.skin, 0x6a2030, .5)).paint(-4, 3, 5, 3, 3, 5, look.skin).box(-7, -6, -6, 6, 4, -3, hair, 1); // Bearded, long hair.
    else if (look.style === 2) head.cut(-7, 2, -6, 6, 4, -4).box(-6, 0, -5, 5, 4, -5, look.skin); // Cropped.
    else for (let i = 0; i < 13; i++) { // A long braid over one shoulder.
        const y = 3 - i, x = 5 + Math.round(Math.sin(i * .28) * 2), z = -4 + Math.min(i, 9);
        head.box(x, y, z, x + 2 - (i > 10 ? 1 : 0), y, z + 2, i === 11 ? metal : i & 1 ? hair : bright);
    }
    head.box(-7, 8, -6, 6, 8, 6, (x, y, z) => x === -7 || x === 6 || z === -6 || z === 6 ? metal : null).box(-1, 7, 7, 0, 9, 7, lit(glow, .9));
    rig.add('head', 'body', [0, 13, 0], head).add('lids', 'head', [0, 4, 5.15], lids(look));

    // The halo is a build pipeline: green stages, with one amber job running round it.
    const ring = new Sculpture(), runner = new Sculpture();
    for (let x = -15; x <= 14; x++) for (let y = -15; y <= 14; y++) {
        const r = Math.hypot(x + .5, y + .5), turn = (Math.atan2(y + .5, x + .5) / Math.PI / 2 + 1) * 12 % 1;
        if (r > 11.6 && r < 14.4) {
            if (turn > .16 && turn < .84) ring.put(x, y, 0, lit(glow, .8));
            else ring.put(x, y, -1, metal);
        }
        const near = Math.atan2(y + .5, x + .5) / Math.PI / 2 * 12;
        if (r > 11 && r < 15 && near > .1 && near < .9) runner.box(x, y, 0, x, y, 1, lit(0xffb52e, 1));
    }
    rig.add('halo', 'head', [0, 8, -8], ring).add('runner', 'halo', [0, 0, .3], runner);

    // A shipping container on a stick. Deliveries are heavy.
    const hammer = new Sculpture().box(-1, -9, -1, 0, 6, 0, wood).box(-2, 5, -2, 1, 7, 1, metal, 1);
    for (const y of [-6, 0]) hammer.box(-2, y, -2, 1, y + 1, 1, metal);
    const crateDark = blend(crate, 0x1a1420, .35), crateLight = blend(crate, 0xffffff, .16), floor = -20, lid = -9;
    hammer.box(-10, floor, -6, 9, lid, 5, (x, y, z) => {
        const rim = y === floor || y === lid, corner = x < -8 || x > 7;
        if ((z === -6 || z === 5) && !rim && !corner && x & 1) return null;
        if (corner && (y < floor + 2 || y > lid - 2) && (z < -4 || z > 3)) return iron;
        if (rim) return y === lid && x & 1 ? crateLight : crateDark;
        return x & 1 ? crateDark : crate;
    });
    for (const z of [-4, -2, 1, 3]) hammer.box(-11, floor + 1, z, -11, lid - 1, z, steelPale).box(10, floor + 1, z, 10, lid - 1, z, steelPale);
    hammer.box(-2, floor, -7, 1, lid + 1, 6, (x, y, z) => y === lid + 1 || z === -7 || z === 6 ? metal : null);
    hammer.stamp(['#....', '.#...', '..#..', '.#...', '#..##'], 3, lid - 3, 6, { '#': pale });
    rig.hold('hammer', 'armR', [-2, -11.5, 0], hammer, [0, -.32, 0]);

    return {
        joints: rig.joints, height: 56, spark: [glow, 0xffd76a, 0xffffff], strike: [0, 46, 4],
        move(j, t, mood) {
            const breath = idle(j, t, mood, { pace: 1.4, bob: .24 });
            const act = swell(mood.act, .3, .6);
            j.runner.turn[2] = Math.floor(t * 1.6 + whirl(mood.act) / Math.PI * 12) * Math.PI / 6;
            j.halo.tint = [1, 1, 1, 2.1 + Math.sin(t * 1.7) * .3 + act * 3];
            j.halo.grow.fill(1 + act * .18);
            j.armR.turn[0] = -act * 1.5;
            j.hammer.turn[0] = -act * 2.75;
            j.armL.turn[0] = breath * .03 - act * .5;
            j.armL.turn[2] = act * .5;
        }
    };
}

function wanderer(look) {
    const { cloth, deep, pale, third, glow } = look.livery, { metal, dark } = look.rank, rig = skeleton();

    const leg = new Sculpture().box(-3, -8, -2, 1, 0, 2, 0x4a4256).box(-3, -8, -3, 1, -4, 2, leather, 1).box(-4, -8, -3, 2, -7, 4, leatherDark, 1).box(-3, -5, -3, 1, -5, 3, bone);
    rig.add('legR', null, [-3.5, 8, 0], leg).add('legL', null, [3.5, 8, 0], leg.flipped());

    // Three woven bands: front end, back end, data.
    const body = new Sculpture().box(-5, 0, -4, 4, 10, 3, deep, 1);
    for (let y = -2; y <= 11; y++) {
        const wide = 9.8 - (y + 2) * .36, band = y < 2 ? third : y < 6 ? pale : cloth;
        body.disc(0, y, 0, wide, wide * .8, (x, _, z) => {
            const spoke = Math.floor((Math.atan2(x + .5, z + .5) + Math.PI) * 5);
            if (y === -2) return spoke & 1 ? null : band;
            if (y === 2 || y === 6) return deep;
            return (y === 4 || y === 9 || y === 0) && spoke & 1 ? blend(band, 0xffffff, .32) : band;
        }, y < 9 ? .45 : 0);
    }
    for (let y = 1; y <= 11; y++) body.box(-6, y, 5, -4, y, 8, (x, _, z) => body.has(x, y, z - 1) && !body.has(x, y, z) ? leather : null).box(3, y, 5, 5, y, 8, (x, _, z) => body.has(x, y, z - 1) && !body.has(x, y, z) ? leather : null);
    body.disc(0, 11, 0, 7.2, 6.2, pale).disc(0, 12, 0, 6.6, 5.8, blend(pale, 0xffffff, .2)).disc(0, 13, 0, 6, 5.2, pale);
    rig.add('body', null, [0, 8, 0], body);
    const tail = new Sculpture();
    for (let y = 0; y >= -13; y--) tail.box(-2, y, 0, 1, y, 0, y < -11 ? (x => x & 1 ? null : cloth) : y % 4 === 0 ? cloth : pale);
    rig.add('scarf', 'body', [4, 12, 5.5], tail, [-.12, .2, .12]);

    const arm = new Sculpture().box(-4, -8, -2, -1, 0, 1, cloth, 1).box(-4, -9, -2, -1, -6, 1, pale, 1).box(-4, -11, -2, -1, -9, 1, look.skin, 1);
    rig.add('armR', 'body', [-5, 9, 1], arm, [-.8, -.5, -.62]).add('armL', 'body', [5, 9, 1], arm.flipped(), [-1.2, 0, -.18]);

    const head = face(look);
    head.box(-7, -1, -7, 6, 12, 2, cloth, 2).box(-7, 0, 2, -6, 10, 4, cloth).box(5, 0, 2, 6, 10, 4, cloth).box(-6, 10, 2, 5, 12, 5, cloth, 1).box(-3, 11, -9, 2, 14, -4, cloth, 1).box(-2, 13, -12, 1, 15, -7, cloth, 1);
    head.paint(-7, 0, 4, -6, 10, 4, pale).paint(5, 0, 4, 6, 10, 4, pale).box(-6, 11, 5, 5, 11, 5, pale).box(-5, 8, 5, 4, 9, 6, look.hair).cut(-1, 8, 6, 1, 8, 6);
    if (look.style === 1) head.box(-5, -1, 3, 4, 1, 6, look.hair, 1).box(-1, 1, 6, 0, 1, 6, blend(look.skin, 0x4a1020, .5));
    if (look.style === 2) head.box(-6, 0, 5, 5, 2, 6, third).box(-5, 1, 6, 4, 1, 6, blend(third, 0xffffff, .3));
    for (const x of [-6, 1]) head.box(x, 11, 5, x + 4, 14, 7, metal, 1).box(x + 1, 12, 8, x + 3, 13, 8, lit(glow, .55));
    head.box(-7, 12, -2, -7, 13, 5, leatherDark).box(6, 12, -2, 6, 13, 5, leatherDark).box(-1, 12, 6, 0, 12, 7, metal);
    rig.add('head', 'body', [0, 12, 0], head).add('lids', 'head', [0, 4, 5.15], lids(look));

    // The pack is a literal full stack: database, server, browser.
    const pack = new Sculpture();
    for (let y = -5; y <= 8; y++) pack.disc(0, y, -8, 8, 6.6, (y + 5) % 5 === 4 ? night : (y + 5) % 5 === 3 ? 0x8fc0e8 : 0x4a86bf);
    for (const y of [-3, 2, 7]) pack.box(6, y, -5, 8, y, -4, (x, _, z) => pack.has(x, y, z) ? lit(0x4dff9a, 1) : null).box(-9, y, -5, -7, y, -4, (x, _, z) => pack.has(x, y, z) ? lit(0x4dff9a, 1) : null);
    pack.box(-8, 9, -14, 7, 19, -2, (x, y, z) => (y - 9) % 4 === 3 ? night : x === -8 || x === 7 ? (z & 1 ? iron : chassis) : chassis, 1);
    for (const y of [10, 14, 18]) for (const x of [-9, 8]) pack.put(x, y, -4, lit(0xffb13b)).put(x, y, -6, lit(0x4dff9a)).put(x, y, -8, lit(0x4dff9a));
    pack.box(-10, 20, -8, 9, 36, -7, 0xfff8ee, 0).box(-9, 21, -6, 8, 32, -6, 0x3a4a6b).box(-9, 21, -9, 8, 32, -9, 0x3a4a6b);
    pack.stamp(['r.a.g'], -9, 34, -6, { r: 0xff5d73, a: 0xffc94d, g: 0x4fd6a2 }).box(0, 34, -6, 8, 34, -6, 0xd8d2c4);
    pack.stamp(['aaaaaaa....bbbb', 'aaaaa......bbbb', '...........bbbb', 'cccccccc.......', 'cccccc...dddddd'], -8, 31, -5, { a: lit(glow, .5), b: lit(0x57b6ff, .5), c: lit(0xfff8ee, .35), d: lit(0x4fd6a2, .5) });
    pack.box(-9, 8, -15, 8, 9, -14, leather).box(-6, -5, -15, -5, 20, -15, leather).box(4, -5, -15, 5, 20, -15, leather);
    for (let x = -12; x <= 11; x++) pack.ball(x + .5, 21.5, -12, .6, 2.6, 2.6, x === -12 || x === 11 ? pale : ((x + 40) >> 1) & 1 ? third : cloth);
    pack.line(-12, 2, -8, -16, 24, -10, 0xf4e6c8, 3).box(-17, 24, -11, -14, 25, -8, woodDark).box(-14, 10, -9, -11, 11, -6, third);
    pack.box(9, 3, -10, 9, 9, -10, iron).box(9, -3, -13, 10, 3, -7, iron, 1);
    rig.add('pack', 'body', [0, 0, 0], pack);
    const flag = new Sculpture().box(0, 0, 0, 0, 13, 0, wood);
    for (let x = 1; x <= 9; x++) flag.box(x, 7 + Math.floor(x / 3), 0, x, 13 - Math.floor(x / 3), 0, x < 3 ? pale : cloth);
    rig.add('flag', 'pack', [8.5, 36, -8], flag);

    const staff = new Sculpture().box(-1, -13, -1, 0, 22, 0, wood).box(-3, 22, -1, 0, 24, 0, wood).box(-9, 24, -1, -2, 25, 0, wood).box(-10, 22, -1, -9, 24, 0, woodDark).box(-2, 3, -2, 1, 5, 1, leather).box(-2, -2, -2, 1, -1, 1, leather);
    rig.hold('staff', 'armR', [-2.5, -10, 0], staff, [0, .1, .03]);
    const lantern = new Sculpture().box(-1, -1, -1, 0, 0, 0, dark).box(-3, -3, -3, 2, -2, 2, metal, 1).box(-2, -8, -2, 1, -4, 1, lit(glow, 1)).box(-3, -10, -3, 2, -9, 2, metal, 1);
    for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) lantern.box(x, -9, z, x, -3, z, dark);
    rig.add('lantern', 'staff', [-9, 21.5, -.5], lantern);

    return {
        joints: rig.joints, height: 60, spark: [glow, cloth, third, pale], strike: [-20, 30, 10], lamp: 'lantern',
        move(j, t, mood) {
            const breath = idle(j, t, mood, { pace: 1.6, bob: .26 });
            const act = swell(mood.act, .25, .65);
            j.pack.turn[0] = breath * .012;
            j.pack.at[1] = Math.sin(t * 1.6 - .6) * .2;
            j.flag.turn[1] = Math.sin(t * 2.2) * .22;
            j.scarf.turn[0] = Math.sin(t * 1.5) * .1 - act * .2;
            j.armR.turn[0] = breath * .025 - act * 1.1;
            j.staff.turn[2] = act * -.12;
            j.lantern.turn[2] = Math.sin(t * 1.7) * .13 + act * Math.sin(t * 9) * .3;
            j.lantern.turn[0] = Math.sin(t * 1.3 + 1) * .09;
            j.lantern.tint = [1, 1, 1, 2.6 + Math.sin(t * 7) * .25 + act * 4];
            j.armL.turn[0] = -act * 1.5;
            j.armL.turn[2] = act * (.7 + Math.sin(t * 11) * .3);
        }
    };
}

const makers = { mage, warrior, knight, shaman, paladin, wanderer };

/** Sculpt one class in a given look. */
export const sculptHero = (classKey, look) => (makers[classKey] || wanderer)(look);
