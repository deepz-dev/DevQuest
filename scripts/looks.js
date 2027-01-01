import { hairs, liveries, rankFor, skins, styles } from './heroes.js';

/** Everything the page says about a class. Its figure lives in heroes.js and its home in realms.js. */
export const classes = {
    mage: {
        name: 'Frontend Mage', languages: 'JavaScript, TypeScript, CSS, HTML', move: 'Hot reload',
        rule: 'One of JavaScript, TypeScript, CSS or HTML leads with more than 40% of repositories.',
        gear: [
            { name: 'Cursor staff', note: 'Every spell starts with a click.', joints: ['staff'] },
            { name: 'Floating panes', note: 'Three browser windows, always open.', joints: ['pane0'] }
        ]
    },
    warrior: {
        name: 'Backend Warrior', languages: 'Python, Go, Java, Ruby, C#, PHP', move: 'Force push',
        rule: 'One of Python, Go, Java, Ruby, C# or PHP leads with more than 35% of repositories.',
        gear: [
            { name: 'Blade server', note: 'Five units tall, hot-swappable, very sharp.', joints: ['blade', 'ledsA', 'ledsB'] },
            { name: 'Forge gauntlet', note: 'Safe to touch production with.', joints: ['armL'] }
        ]
    },
    shaman: {
        name: 'Data Shaman', languages: 'Python, with a data or ML repository', move: 'Train the model',
        rule: 'Python leads with more than 35% of repositories, and at least one has “data” or “ml” in its name.',
        gear: [
            { name: 'Abacus staff', note: 'The original data tool. Still accurate.', joints: ['staff', 'beads0', 'beads1', 'beads2'] },
            { name: 'Decision-tree antlers', note: 'Many branches. Only one is lit.', joints: ['antlers', 'taken'] }
        ]
    },
    knight: {
        name: 'Systems Knight', languages: 'Rust, C, C++', move: 'Overclock',
        rule: 'One of Rust, C or C++ leads with more than 25% of repositories.',
        gear: [
            { name: 'Processor shield', note: 'Stops anything that fits in a register.', joints: ['shield'] },
            { name: 'Trace sword', note: 'Copper on one side, consequences on the other.', joints: ['sword'] }
        ]
    },
    paladin: {
        name: 'DevOps Paladin', languages: 'Shell, Makefile, Dockerfile, HCL', move: 'Ship it',
        rule: 'One of Shell, Makefile, Dockerfile or HCL leads the repositories.',
        gear: [
            { name: 'Container hammer', note: 'Lands the same way on every machine.', joints: ['hammer'] },
            { name: 'Pipeline halo', note: 'All green, with one job still running.', joints: ['halo', 'runner'] }
        ]
    },
    wanderer: {
        name: 'Fullstack Wanderer', languages: 'A mix with no single specialty', move: 'Context switch',
        rule: 'No single specialty leads by enough, so the whole map is home.',
        gear: [
            { name: 'Full-stack pack', note: 'Database, server and browser, strapped on in order.', joints: ['pack', 'flag'] },
            { name: 'Trail lantern', note: 'For reading code nobody documented.', joints: ['lantern'] }
        ]
    }
};

/** Turn a username into a stable number, so the same person always meets the same hero. */
export function seedOf(username) {
    let seed = 2166136261;
    for (const letter of username.toLowerCase()) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
    // Mix the high bits down: short names otherwise differ mostly at one end.
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    return (seed ^ (seed >>> 13)) >>> 0;
}

/** Four digits describe a look: skin, hair color, style and dye. */
export const isLook = code => /^[0-5][0-7][0-2][0-3]$/.test(code || '');

export function lookFor(username) {
    const seed = seedOf(username);
    return [seed % skins.length, (seed >>> 6) % hairs.length, [0, 1, 2, 0][(seed >>> 12) & 3], (seed >>> 18) % 4].join('');
}

/** Resolve a look code into the colors and armor a sculptor needs. */
export function dress(code, classKey, level) {
    const [skin, hair, style, dye] = [...code].map(Number);
    return { skin: skins[skin], hair: hairs[hair], style, livery: liveries[classKey][dye], rank: rankFor(level) };
}

const shelf = login => 'devquest:look:' + login.toLowerCase();

/** Prefer the look in a shared link, then one chosen earlier in this browser. */
export function savedLook(login) {
    const shared = new URL(location.href).searchParams.get('look');
    if (isLook(shared)) return shared;
    try {
        const kept = localStorage.getItem(shelf(login));
        if (isLook(kept)) return kept;
    } catch { /* Storage is optional. */ }
    return null;
}

/** Put a look in the address, so a copied link carries it. */
export function shareLook(code) {
    const url = new URL(location.href);
    if (code) url.searchParams.set('look', code);
    else url.searchParams.delete('look');
    history.replaceState(history.state, '', url);
}

/** Keep a chosen look in the address and this browser. Null goes back to the original. */
export function keepLook(login, code) {
    shareLook(code);
    try {
        if (code) localStorage.setItem(shelf(login), code);
        else localStorage.removeItem(shelf(login));
    } catch { /* Storage is optional. */ }
}

export { hairs, liveries, skins, styles };
