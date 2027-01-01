import { longestRun, recent } from './activity.js';
import { rankFor, ranks } from './heroes.js';
import { classes, dress, hairs, keepLook, liveries, skins, styles } from './looks.js';
import { activityColors, realmNames } from './realms.js';

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat();
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDay = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const plural = (n, one, many = one + 's') => `${number.format(n)} ${n === 1 ? one : many}`;
const hairNames = ['Black', 'Dark brown', 'Chestnut', 'Honey', 'Pale blond', 'Silver', 'Copper', 'Blue'];
const daylight = ['knight', 'paladin'];
const pageNames = ['stats', 'class', 'activity', 'xp'];
let model = null, scene = null;

export const hex = color => '#' + (color & 0xffffff).toString(16).padStart(6, '0');

/** A hero's full title, such as “Systems Knight of the Kernel Keep”. */
export const titleOf = classKey => `${classes[classKey].name} of ${realmNames[classKey].replace(/^The/, 'the')}`;

/** Create an element. Text goes in as text, never as markup. */
function make(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key.startsWith('--')) node.style.setProperty(key, value);
        else if (key.includes('-') || key === 'role') node.setAttribute(key, value);
        else node[key] = value;
    }
    node.append(...children.filter(child => child !== null));
    return node;
}
/** Fill whole blocks only: the exact number is always printed beside a meter. */
const blocks = value => Math.min(100, Math.max(value > 0 ? 5 : 0, Math.round(value / 5) * 5));
const meter = value => make('span', { className: 'meter', '--value': blocks(value), 'aria-hidden': 'true' });

function luminance(color) {
    const [r, g, b] = [16, 8, 0].map(shift => { const n = (color >> shift & 255) / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b;
}

/** Color the page to match a realm and its hero's dye. */
export function applyRealm(classKey, livery) {
    const { body } = document, light = daylight.includes(classKey);
    body.dataset.realm = classKey || 'camp';
    const onWhite = livery && 1.05 / (luminance(livery.cloth) + .05) >= 4.5;
    const colors = !livery ? {} : light
        ? { '--accent': livery.cloth, '--primary': onWhite ? livery.cloth : livery.deep, '--on-primary': 0xffffff, '--mark': livery.deep }
        : { '--accent': livery.glow, '--primary': livery.glow, '--on-primary': 0x17101c, '--mark': livery.glow };
    for (const name of ['--accent', '--primary', '--on-primary', '--mark']) {
        if (name in colors) body.style.setProperty(name, hex(colors[name]));
        else body.style.removeProperty(name);
    }
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(body).getPropertyValue('--sky').trim();
}

/** The five attributes with the evidence behind each and the way it is scored. */
export function attributes(s) {
    return [
        ['Strength', s.statSTR, `${plural(s.pushes, 'push', 'pushes')}, ${plural(s.originalRepoCount, 'original repository', 'original repositories')}`,
            'Pushes give up to 70 points and original repositories up to 30. The first few count the most, and they top out at 60 pushes and 24 repositories.'],
        ['Intelligence', s.statINT, s.uniqueLanguages ? `${plural(s.uniqueLanguages, 'language')} across original repositories` : 'No languages recorded yet',
            `The number of languages gives up to 60 points, and an even spread across them up to 40.${s.uniqueLanguages > 1 ? ` This mix is as varied as ${s.diversity.toFixed(1)} equally used languages.` : ''}`],
        ['Wisdom', s.statWIS, s.known ? `${number.format(s.merged)} of ${plural(s.known, 'closed pull request')} merged` : 'No closed pull requests in the sample',
            'Everyone starts at 50. The score moves toward the merge rate as pull requests close. GitHub does not always say how one ended, and those are left out.'],
        ['Agility', s.statAGI, `${plural(s.activeDays, 'active day')} in the last 30, ${plural(s.reviews, 'review')}, ${plural(s.issues, 'issue')} closed`,
            'Active days give up to 75 points and top out at 20 days. Reviews and closed issues give up to 25.'],
        ['Charisma', s.statCHA, `${plural(s.totalStars, 'star')}, ${plural(s.forks, 'fork')}, ${plural(s.followers, 'follower')}`,
            'Stars, followers and forks are added up, with forks counted twice. The scale is logarithmic and tops out at 5,000.']
    ];
}

function statsPage({ stats }) {
    return attributes(stats).map(([name, score, evidence, how]) => make('details', { className: 'stat' },
        make('summary', {}, make('b', { textContent: name }), make('strong', { textContent: score }), meter(score), make('small', { textContent: evidence })),
        make('p', { textContent: how })));
}

function classPage({ info, stats }) {
    const about = classes[info.classKey], languages = info.topLanguages || [], total = info.languageCount || 0;
    const [leader] = languages;
    const reason = leader
        ? `${leader[0]} is the main language in ${number.format(leader[1])} of ${plural(total, 'original repository', 'original repositories')}. ${about.rule}`
        : 'None of the original repositories list a main language, so no specialty could be picked.';
    const gear = make('ul', { className: 'gear', id: 'gear' });
    return [
        make('h3', { textContent: `Why a ${about.name}?` }), make('p', { textContent: reason }),
        languages.length ? make('div', { className: 'shares' }, ...languages.map(([name, count]) => make('div', {},
            make('b', { textContent: name }), make('span', { textContent: plural(count, 'repository', 'repositories') }), meter(count / total * 100)))) : null,
        stats.uniqueLanguages > 3 ? make('p', { className: 'note', textContent: `And ${plural(stats.uniqueLanguages - 3, 'more language')}.` }) : null,
        make('h3', { textContent: 'Gear' }), gear
    ];
}

/** Render each piece of gear from the hero's own model, a frame at a time. */
function drawGear() {
    const list = byId('gear'), owner = model;
    if (!list || !owner) return;
    const items = classes[owner.info.classKey].gear, backing = Number('0x' + getComputedStyle(document.body).getPropertyValue('--tile').trim().slice(1));
    list.replaceChildren(...items.map(item => make('li', {}, make('canvas', { width: 160, height: 160, 'aria-hidden': 'true' }),
        make('div', {}, make('b', { textContent: item.name }), make('span', { textContent: item.note })))));
    items.forEach((item, i) => setTimeout(() => {
        if (model !== owner) return;
        const target = list.children[i]?.querySelector('canvas');
        target?.getContext('2d').drawImage(scene.icon(item, 160, backing), 0, 0);
    }, 60 + i * 60));
}

function activityPage({ info, days, events }) {
    const ramp = activityColors[info.classKey], seen = days.filter(entry => !entry.later), active = seen.filter(entry => entry.count);
    const grid = make('div', { className: 'week-grid', role: 'img', 'aria-label': `Active on ${active.length} of the last ${seen.length} days.` },
        ...days.map(({ date, count, level, later }) => make('i', { ...(level ? { '--level': hex(ramp[level]) } : {}), title: `${count ? plural(count, 'event') : 'No events'} on ${fullDay.format(date)}`, ...(later ? { 'data-later': '' } : {}) })));
    const entries = recent(events);
    return [
        make('h3', { textContent: 'Last seven weeks' }),
        make('p', { textContent: 'The tiles under this hero’s feet are these same days.' }),
        make('div', { className: 'days' }, grid, make('dl', {},
            make('div', {}, make('dt', { textContent: 'days with activity' }), make('dd', { textContent: number.format(active.length) })),
            make('div', {}, make('dt', { textContent: 'longest run of days' }), make('dd', { textContent: number.format(longestRun(days)) })),
            make('div', {}, make('dt', { textContent: 'public events' }), make('dd', { textContent: number.format(events.length) })))),
        events.length >= 90 ? make('p', { className: 'note', textContent: 'GitHub shares only the latest 100 events, so a busy week can use up the whole sample.' }) : null,
        make('h3', { textContent: 'Recent quests' }),
        entries.length ? make('ol', { className: 'log' }, ...entries.map(entry => make('li', {},
            make('b', { textContent: entry.times > 1 ? `${entry.what}, ${entry.times} times` : entry.what }),
            make('time', { dateTime: entry.day, textContent: day.format(new Date(entry.day)) }), make('span', { textContent: entry.where }))))
            : make('p', { textContent: 'No public events in the last few months.' })
    ];
}

function xpPage({ user, stats, savedAt }) {
    const sources = [
        ['Building', stats.buildXP, '24 for each original repository, 12 for each push'],
        ['Teamwork', stats.teamXP, '55 for each merged pull request, 22 for each review, 18 for each closed issue'],
        ['Exploration', stats.fieldXP, '35 for each active day, 30 for each language'],
        ['Renown', stats.renownXP, 'Grows with stars, forks and followers, more slowly as they add up']
    ];
    // Give out exactly 100 squares, largest remainders first.
    const shares = sources.map(([, xp]) => xp / Math.max(stats.totalXP, 1) * 100), squares = shares.map(Math.floor);
    shares.map((share, i) => [share % 1, i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - squares.reduce((a, b) => a + b, 0)).forEach(([, i]) => squares[i]++);
    const rank = rankFor(stats.level), next = ranks[ranks.indexOf(rank) + 1];
    const saved = savedAt && new Date(savedAt).toLocaleDateString(undefined, { dateStyle: 'long' });
    return [
        make('h3', { textContent: `${number.format(stats.totalXP)} XP` }), make('p', { textContent: 'Each square is one percent of the total.' }),
        make('div', { className: 'waffle', 'aria-hidden': 'true' }, ...squares.flatMap((count, i) => Array.from({ length: count }, () => make('i', { '--tone': `var(--chart-${i + 1})` })))),
        make('dl', { className: 'ledger' }, ...sources.map(([name, xp, how], i) => make('div', {},
            make('i', { '--tone': `var(--chart-${i + 1})`, 'aria-hidden': 'true' }), make('dt', { textContent: name }), make('dd', { textContent: number.format(xp) }), make('dd', { textContent: how })))),
        make('h3', { textContent: 'Record' }),
        make('dl', { className: 'record' }, ...[
            ['Followers', number.format(stats.followers)], ['Public repositories', number.format(user.public_repos)],
            ['Years on GitHub', stats.yearsOnGitHub.toFixed(1)], ['Armor trim', next ? `${rank.name}, then ${next.name} at level ${next.from}` : rank.name]
        ].flatMap(([label, value]) => [make('dt', { textContent: label }), make('dd', { textContent: value })])),
        make('p', { className: 'note', textContent: saved ? `GitHub couldn’t be reached, so this is an example saved on ${saved}.` : 'Based on up to 100 public repositories and the latest 100 public events.' })
    ];
}

/** Build the sheet's edge from the last seven weeks: each day pushes its blocks out into the realm. */
function drawSkyline({ info, days }) {
    const ramp = activityColors[info.classKey], upright = [], level = [];
    days.forEach((entry, i) => {
        for (let k = 0; k < entry.level; k++) {
            const fill = hex(ramp[k + 1]);
            upright.push([3 - k, i, fill]);
            level.push([i, 3 - k, fill]);
        }
    });
    for (const [name, squares] of [['upright', upright], ['level', level]]) {
        document.querySelector('.skyline.' + name).replaceChildren(...squares.map(([x, y, fill]) => {
            const square = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            for (const [key, value] of Object.entries({ x: x + .07, y: y + .07, width: .86, height: .86, fill })) square.setAttribute(key, value);
            return square;
        }));
    }
}

/** Show one page of the sheet. */
export function openPage(name, focus = false) {
    for (const key of pageNames) {
        const tab = byId('tab-' + key), active = key === name;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        byId('page-' + key).hidden = !active;
        if (active) { byId('page-' + key).scrollTop = 0; if (focus) tab.focus({ preventScroll: true }); }
    }
    // On small screens the whole panel scrolls; bring the new page up to the pinned tabs.
    const panel = byId('panel');
    panel.scrollTop = Math.min(panel.scrollTop, byId('book').offsetTop);
}

function choice(title, name, options, selected) {
    return make('fieldset', { className: 'choice' }, make('legend', { textContent: title }), make('div', {}, ...options.map((option, i) => {
        const input = make('input', { type: 'radio', name, value: String(i), checked: i === selected, 'aria-label': option.label });
        const face = option.color !== undefined
            ? make('span', { className: 'swatch', '--dye': hex(option.color) })
            : make('span', { className: 'word' }, option.dye ? make('i', { '--dye': hex(option.dye[0]), '--dye2': hex(option.dye[1]) }) : null, option.label);
        return make('label', { title: option.label }, input, face);
    })));
}

function lookOptions() {
    const { classKey } = model.info, [skin, hair, style, dye] = [...model.code].map(Number), hidden = styles[classKey][style].hides || [];
    byId('look-options').replaceChildren(
        choice('Dye', 'dye', liveries[classKey].map(({ name, cloth, glow }) => ({ label: name, dye: [cloth, glow] })), dye),
        choice('Style', 'style', styles[classKey].map(({ name }) => ({ label: name })), style),
        ...(hidden.includes('skin') ? [] : [choice('Skin', 'skin', skins.map((color, i) => ({ label: `Skin tone ${i + 1} of ${skins.length}`, color })), skin)]),
        ...(hidden.includes('hair') ? [] : [choice('Hair', 'hair', hairs.map((color, i) => ({ label: hairNames[i], color })), hair)]));
    byId('look-reset').disabled = model.code === model.original;
}

/** Swap between the sheet's pages and the look editor. */
export function openLook(open) {
    byId('book').hidden = open;
    byId('look-editor').hidden = !open;
    document.querySelector('.foot-main').hidden = open;
    document.querySelector('.foot-look').hidden = !open;
    byId('look-btn').setAttribute('aria-expanded', String(open));
    if (open) { lookOptions(); byId('look-title').focus({ preventScroll: true }); byId('look-editor').scrollIntoView({ block: 'nearest' }); }
}

function wearLook(code) {
    const { info, stats, user } = model, look = dress(code, info.classKey, stats.level);
    Object.assign(model, { code, look });
    keepLook(user.login, code === model.original ? null : code);
    applyRealm(info.classKey, look.livery);
    scene.restyle(look);
}

/** Fill the sheet for one character. */
export function renderSheet(next) {
    model = next;
    const { user, stats, info, look } = model, { level } = stats, name = byId('card-name');
    applyRealm(info.classKey, look.livery);
    name.textContent = user.login;
    name.classList.toggle('long', user.login.length > 13);
    byId('class-name').textContent = titleOf(info.classKey);
    byId('level').textContent = level;
    const full = level === 100;
    byId('xp-meter').style.setProperty('--value', full ? 100 : blocks(stats.xpIntoLevel / stats.xpForNextLevel * 100));
    byId('xp-text').textContent = full ? `Highest level, ${number.format(stats.totalXP)} XP` : `${number.format(stats.xpForNextLevel - stats.xpIntoLevel)} XP to level ${level + 1}`;
    byId('move-name').textContent = classes[info.classKey].move;
    byId('handle').setAttribute('aria-label', `${user.login}’s ${classes[info.classKey].name}. Press Enter for the signature move, or the left and right arrow keys to turn.`);
    drawSkyline(model);
    byId('page-stats').replaceChildren(...statsPage(model));
    byId('page-class').replaceChildren(...classPage(model).filter(Boolean));
    byId('page-activity').replaceChildren(...activityPage(model).filter(Boolean));
    byId('page-xp').replaceChildren(...xpPage(model));
    openPage('stats');
    openLook(false);
    byId('panel').scrollTop = 0;
}

/** Draw the parts of the sheet that need the hero to be on stage. */
export const finishSheet = drawGear;

/** Connect the sheet's own controls. */
export function bindSheet(world, { onPage, onLook }) {
    scene = world;
    const tabs = pageNames.map(name => byId('tab-' + name));
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => { openPage(pageNames[i]); onPage(); });
        tab.addEventListener('keydown', event => {
            const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
            if (to === undefined) return;
            event.preventDefault();
            openPage(pageNames[(to + tabs.length) % tabs.length], true);
            onPage();
        });
    });
    byId('look-btn').addEventListener('click', () => openLook(byId('look-editor').hidden));
    byId('look-done').addEventListener('click', () => { openLook(false); drawGear(); byId('look-btn').focus(); });
    byId('look-reset').addEventListener('click', () => { wearLook(model.original); lookOptions(); onLook(); byId('look-title').focus({ preventScroll: true }); });
    byId('look-options').addEventListener('change', event => {
        const place = ['skin', 'hair', 'style', 'dye'].indexOf(event.target.name), digits = [...model.code];
        digits[place] = event.target.value;
        wearLook(digits.join(''));
        onLook();
        if (event.target.name === 'style') {
            // Some styles cover the face, so the available choices can change.
            const { value } = event.target;
            lookOptions();
            byId('look-options').querySelector(`[name="style"][value="${value}"]`).focus();
        } else byId('look-reset').disabled = model.code === model.original;
    });
}
