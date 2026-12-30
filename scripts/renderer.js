import { loadouts } from './avatarGen.js';
import { playCue, setSoundEnabled, unlockSound } from './sound.js';
import { drawRealm, makeMotes } from './realmField.js';

const byId = id => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const tokens = getComputedStyle(document.documentElement);
const duration = name => Number.parseFloat(tokens.getPropertyValue('--dur-' + name));
const easing = tokens.getPropertyValue('--ease-out').trim();
const number = new Intl.NumberFormat();
const fadeIn = [{ opacity: 0 }, { opacity: 1 }];
const fadeOut = [...fadeIn].reverse();
let character;

// A screen owns its pending transitions, delays and counter. Replacing it cancels them together.
class Timeline {
    constructor() {
        this.controller = new AbortController();
        this.animations = new Set();
    }
    get active() { return !this.controller.signal.aborted; }

    stop() {
        this.controller.abort();
        for (const animation of this.animations) animation.cancel();
    }

    async play(element, frames, time, delay = 0) {
        if (!this.active || motion.matches) return;
        const animation = element.animate(frames, { duration: time, delay, easing, fill: 'both' });
        this.animations.add(animation);
        try { await animation.finished; }
        catch (error) { if (this.active) throw error; }
        finally {
            this.animations.delete(animation);
            animation.cancel();
        }
    }

    async count(element, total, delay) {
        const time = duration('slow');
        element.textContent = number.format(total);
        if (motion.matches || !this.active) return;
        element.textContent = '0';
        await this.play(element, [], delay);
        if (!this.active) return;
        if (motion.matches) {
            element.textContent = number.format(total);
            return;
        }
        const start = performance.now();
        await new Promise(resolve => {
            let frame;
            const finish = () => {
                cancelAnimationFrame(frame);
                this.controller.signal.removeEventListener('abort', finish);
                motion.removeEventListener('change', finish);
                if (this.active) element.textContent = number.format(total);
                resolve();
            };
            const tick = now => {
                const progress = Math.max(0, (now - start) / time);
                if (progress >= 1) return finish();
                const value = number.format(Math.round(total * (1 - (1 - progress) ** 3)));
                if (element.textContent !== value) element.textContent = value;
                frame = requestAnimationFrame(tick);
            };
            this.controller.signal.addEventListener('abort', finish, { once: true });
            motion.addEventListener('change', finish, { once: true });
            frame = requestAnimationFrame(tick);
        });
    }
}
let timeline = new Timeline();
motion.addEventListener('change', () => {
    if (motion.matches) for (const animation of timeline.animations) animation.finish();
});

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}


const defaultRealm = { seed: 7289, hue: 250 };
const themeProperties = {
    '--accent': 'accent', '--thread': 'thread', '--bg': 'backdrop', '--panel': 'panel',
    '--deep': 'deep', '--raised': 'raised', '--track': 'track', '--line': 'line'
};
let setRealm = () => {};

function applyRealm(palette) {
    const root = document.documentElement;
    for (const [property, key] of Object.entries(themeProperties)) {
        if (palette) root.style.setProperty(property, palette[key]);
        else root.style.removeProperty(property);
    }
    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor.content = palette?.backdrop || '#0c0c19';
    setRealm(palette || defaultRealm);
}

function startAmbience() {
    const canvas = byId('realm-field');
    const ctx = canvas.getContext('2d');
    const parallax = document.querySelector('.relic-parallax');
    const toggle = byId('ambience');
    const pointer = { x: .5, y: .5 };
    const target = { ...pointer };
    let realm = defaultRealm, motes = [];
    let width = 0, height = 0, frame = 0, last = 0, elapsed = 0, paused = false;
    const frozen = () => paused || motion.matches;

    function paint() {
        if (ctx) drawRealm(ctx, width, height, elapsed, motes, pointer, realm.hue, document.body.dataset.screen === 'loading');
        parallax.style.setProperty('--parallax-x', ((pointer.x - .5) * 22).toFixed(2) + 'px');
        parallax.style.setProperty('--parallax-y', ((pointer.y - .5) * 15).toFixed(2) + 'px');
    }
    function tick(now) {
        if (now - last >= 32) {
            elapsed += last ? Math.min((now - last) / 1000, .065) : 0;
            last = now;
            pointer.x += (target.x - pointer.x) * .12;
            pointer.y += (target.y - pointer.y) * .12;
            paint();
        }
        frame = requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(frame);
        last = 0;
        document.body.classList.toggle('still', frozen());
        toggle.disabled = motion.matches;
        toggle.setAttribute('aria-pressed', String(frozen()));
        const label = motion.matches ? 'Reduced motion enabled' : paused ? 'Resume ambient motion' : 'Pause ambient motion';
        toggle.title = label;
        toggle.setAttribute('aria-label', label);
        toggle.firstElementChild.textContent = frozen() ? '▷' : 'Ⅱ';
        if (frozen()) Object.assign(pointer, { x: .5, y: .5 });
        paint();
        if (!frozen() && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        // Bound both the draw surface and the particle count on high-density phones.
        const scale = Math.min(devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        ctx?.setTransform(scale, 0, 0, scale, 0, 0);
        motes = makeMotes(realm.seed, width < 640 ? 44 : 84);
        paint();
    }
    setRealm = next => {
        realm = next;
        motes = makeMotes(next.seed, width < 640 ? 44 : 84);
        paint();
    };
    window.addEventListener('pointermove', event => {
        if (frozen()) return;
        target.x = event.clientX / Math.max(width, 1);
        target.y = event.clientY / Math.max(height, 1);
    }, { passive: true });
    document.addEventListener('pointerout', event => {
        if (!event.relatedTarget) Object.assign(target, { x: .5, y: .5 });
    });
    toggle.addEventListener('click', () => { paused = !paused; sync(); });
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(resize).observe(canvas);
    resize();
    sync();
}

async function enterRealm() {
    const dialog = byId('arrival');
    dialog.close();
    if (motion.matches) return;
    dialog.showModal();
    const intro = new Timeline();
    const skip = () => intro.stop();
    const skipOnReduction = () => { if (motion.matches) skip(); };
    const button = byId('skip-arrival');
    button.addEventListener('click', skip);
    dialog.addEventListener('cancel', skip);
    motion.addEventListener('change', skipOnReduction);
    const hold = duration('arrival');
    try {
        await Promise.all([
            intro.play(dialog.querySelector('.arrival-track i'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], hold),
            Promise.race([document.fonts.ready, intro.play(dialog, [], hold + duration('base'))])
        ]);
        await intro.play(dialog, fadeOut, duration('base'));
    } finally {
        intro.stop();
        button.removeEventListener('click', skip);
        dialog.removeEventListener('cancel', skip);
        motion.removeEventListener('change', skipOnReduction);
        if (dialog.open) dialog.close();
        const active = document.querySelector('.screen:not([hidden]):not(.leaving)');
        if (byId('username-input').hasAttribute('aria-invalid')) byId('username-input').focus();
        else if (active?.id !== 'landing') active?.querySelector('h2')?.focus({ preventScroll: true });
        if (active?.id === 'landing') revealLanding(timeline);
    }
}

function revealLanding(run) {
    const copy = all('.hero-copy > *');
    copy.forEach((node, i) => run.play(node, [
        { opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }
    ], duration('slow'), i * duration('stagger')));
    run.play(document.querySelector('.sanctum'), [
        { opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }
    ], duration('read'));
}

function screen(id) {
    document.body.dataset.screen = id;
    timeline.stop();
    const run = timeline = new Timeline();
    const target = byId(id);
    const previous = document.querySelector('.screen:not([hidden]):not(.leaving)');
    for (const section of all('.screen')) {
        section.classList.remove('leaving');
        section.hidden = section !== target && section !== previous;
        section.inert = section !== target;
    }
    byId('begin-btn').disabled = id === 'loading';
    byId('share-btn').textContent = 'Copy link';
    byId('share-btn').disabled = false;
    byId('action-status').textContent = '';
    byId('live-status').textContent = '';
    window.scrollTo(0, 0);
    target.querySelector('h1, h2').focus({ preventScroll: true });
    if (previous && previous !== target) {
        previous.classList.add('leaving');
        if (id === 'open-book' && previous.id === 'grimoire-closed') {
            run.play(previous.querySelector('.cover'), [
                { transform: 'perspective(760px) rotateY(0) scale(1)', opacity: 1 },
                { transform: 'perspective(760px) rotateY(-24deg) scale(1.08)', opacity: 0 }
            ], duration('base'));
        }
        run.play(previous, fadeOut, duration('base')).then(() => {
            if (!run.active) return;
            previous.hidden = true;
            previous.classList.remove('leaving');
        });
        run.play(target, fadeIn, duration('base'));
    }
    return run;
}

/** Clear the previous character and return to the search form. */
export function showLanding() {
    character = null;
    byId('username-input').value = '';
    byId('username-input').removeAttribute('aria-invalid');
    byId('validation').textContent = '';
    applyRealm(null);
    const run = screen('landing');
    if (!byId('arrival').open) revealLanding(run);
}

/** Explain a malformed username before any GitHub request is sent. */
export function showInvalid(username) {
    showLanding();
    const input = byId('username-input');
    input.value = username;
    input.setAttribute('aria-invalid', 'true');
    byId('validation').textContent = 'Use 1–39 letters or digits, with single hyphens only between them.';
    input.focus();
}

/** Crossfade the lookup messages and keep fast responses visible through the last beat. */
export async function showLoading(username) {
    character = null;
    applyRealm(null);
    byId('username-input').value = username;
    const lines = all('.loading-lines span');
    const messages = [`Reading @${username}’s public record…`, 'Tracing languages and activity…', 'Preparing your character sheet…'];
    lines[0].textContent = messages[0];
    lines[1].textContent = '';
    playCue('summon');
    const run = screen('loading');
    byId('live-status').textContent = messages[0];
    if (motion.matches) return;
    for (let i = 1; i < messages.length; i++) {
        await run.play(byId('loading-title'), [], duration('slow'));
        if (!run.active || motion.matches) return;
        const outgoing = lines[(i - 1) % 2];
        const incoming = lines[i % 2];
        incoming.textContent = messages[i];
        byId('live-status').textContent = messages[i];
        await Promise.all([run.play(outgoing, fadeOut, duration('fast')), run.play(incoming, fadeIn, duration('fast'))]);
        if (!run.active) return;
        outgoing.textContent = '';
    }
    await run.play(byId('loading-title'), [], duration('base'));
}

/** Display a distinct lookup outcome and announce it to assistive technology. */
export function showError(kind, title, detail) {
    byId('retry-search').hidden = !['offline','service','limit'].includes(kind);
    byId('error').dataset.kind = kind;
    byId('error-icon').textContent = { missing: '?', limit: '◷', offline: '⌁', empty: '✧', service: '◇' }[kind];
    byId('error-title').textContent = title;
    byId('error-desc').textContent = detail;
    playCue('error');
    screen('error');
    byId('live-status').textContent = detail;
}

function attributes(stats) {
    return [
        ['Strength', stats.statSTR, `${stats.pushes} pushes · ${stats.originalRepoCount} original repos`, 'Push activity supplies 70 points and original projects supply 30. Both use diminishing returns, capped at 60 pushes and 24 projects.'],
        ['Intelligence', stats.statINT, `${stats.uniqueLanguages} languages · ${stats.diversity.toFixed(1)} effective languages`, 'Breadth supplies 60 points and balance supplies 40. Effective languages measure how evenly original repos are distributed across languages.'],
        ['Wisdom', stats.statWIS, `${stats.merged} merged · ${stats.known} known outcomes`, 'Start at 50. Each confirmed merge or unmerged closure updates an estimate seeded with two of each. Unknown outcomes carry no weight.'],
        ['Agility', stats.statAGI, `${stats.activeDays} active days · ${stats.reviews} reviews · ${stats.issues} closures`, 'Distinct workdays in the last 30 UTC dates supply up to 75 points. Reviews and closed issues in the event sample supply the other 25.'],
        ['Charisma', stats.statCHA, `${number.format(stats.totalStars)} stars · ${number.format(stats.forks)} forks · ${number.format(stats.followers)} followers`, 'Original-project stars, twice their fork count, and followers measure reach. A logarithmic scale caps at 5,000 combined signals.']
    ];
}

function barRow(name, value, ratio, raw) {
    const row = element('div', undefined, raw ? 'stat' : 'lang');
    const label = element('div', undefined, 'label-row');
    label.append(element('strong', name), element('span', value));
    const track = element('div', undefined, 'track');
    const fill = element('i');
    fill.style.transform = `scaleX(${ratio})`;
    track.append(fill);
    row.append(label, track);
    if (raw) {
        row.tabIndex = 0;
        row.setAttribute('role', 'group');
        const tip = element('span', raw, 'tooltip');
        tip.id = 'tip-' + name.toLowerCase();
        tip.setAttribute('role', 'tooltip');
        row.setAttribute('aria-label', `${name}, ${value} out of 100`);
        row.setAttribute('aria-describedby', tip.id);
        row.append(tip);
    }
    return row;
}

function renderCard({ user, stats, info, avatar, events }) {
    byId('character-card').style.setProperty('--class-accent', 'var(--accent)');
    // Only avatarGen's fixed templates and numeric hash colors enter the SVG parser.
    byId('avatar-container').innerHTML = avatar;
    byId('avatar-container').firstElementChild.setAttribute('aria-label', `${user.login}’s ${info.className} character`);
    byId('card-name').textContent = user.login;
    byId('card-name').classList.toggle('long-name', user.login.length > 16);
    document.querySelector('.relics').replaceChildren(...loadouts[info.classKey].map(item => element('div', item, 'relic')));
    const badge = byId('class-badge');
    const letters = [...info.className].map(letter => {
        const span = element('span', letter);
        span.setAttribute('aria-hidden', 'true');
        return span;
    });
    badge.replaceChildren(element('span', info.className, 'sr-only'), ...letters);
    byId('level-display').textContent = stats.level === 100 ? 'Level 100 · MAX' : `Level ${stats.level}`;
    byId('xp-text').textContent = stats.level === 100 ? 'Maximum level' : `${number.format(stats.xpIntoLevel)} / ${number.format(stats.xpForNextLevel)} XP`;
    const ratio = stats.level === 100 ? 1 : stats.xpIntoLevel / stats.xpForNextLevel;
    byId('xp-bar-fill').style.transform = `scaleX(${ratio})`;
    byId('xp-total').textContent = number.format(stats.totalXP);
    const rows = attributes(stats);
    byId('attributes').replaceChildren(...rows.map(([name, score, raw]) => barRow(name, String(Math.round(score)), score / 100, raw)));
    byId('guide-stat').replaceChildren(...rows.map(([name], index) => new Option(name, String(index))));
    inspectStat();
    byId('xp-ledger').replaceChildren(...[
        ['Building', stats.buildXP], ['Teamwork', stats.teamXP], ['Exploration', stats.fieldXP], ['Renown', stats.renownXP]
    ].map(([label, xp]) => {
        const row = element('div', undefined, 'record');
        row.append(element('dt', label), element('dd', number.format(xp) + ' XP'));
        return row;
    }));
    byId('soul-echo').textContent = `Your ${info.className} seal marks ${number.format(user.public_repos)} public grimoires.`;
    byId('origin-desc').textContent = info.description;
    byId('passive-bonus').textContent = 'Class trait · ' + info.passiveBonus;
    const languages = info.topLanguages || [];
    byId('top-languages').replaceChildren(...(languages.length
        ? languages.map(([name, count]) => barRow(name, count + (count === 1 ? ' repo' : ' repos'), count / info.languageCount))
        : [element('p', 'No primary language recorded for an original repository.')]));
    byId('records').replaceChildren(...[
        ['Followers', number.format(stats.followers)], ['Public repositories', number.format(user.public_repos)],
        ['Account age', stats.yearsOnGitHub.toFixed(1) + ' years'],
        ...(character.savedAt ? [['Saved example', character.savedAt.slice(0, 10)]] : [])
    ].map(([label, value]) => {
        const group = element('div', undefined, 'record');
        group.append(element('dt', label), element('dd', value));
        return group;
    }));
    const recent = events.slice(0, 3);
    byId('quest-entry').replaceChildren(...recent.map((_, i) => new Option(`Event ${i + 1} of ${recent.length}`, String(i))));
    byId('quest-entry').hidden = recent.length < 2;
    byId('quest-log').replaceChildren(...(recent.length ? recent.map((event, i) => {
        const verb = { PushEvent: 'Pushed code', PullRequestEvent: 'Pull request', IssuesEvent: 'Issue activity', CreateEvent: 'Created a reference', WatchEvent: 'Starred a repository', ForkEvent: 'Forked a repository' }[event.type]
            || event.type.replace(/Event$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
        const entry = element('li', verb);
        entry.hidden = i !== 0;
        entry.append(element('small', `${event.repo?.name || user.login} · ${new Date(event.created_at).toLocaleDateString()}`));
        return entry;
    }) : [element('li', 'No recent public events in this record.')]));
    setPage(0);
}

const pages = all('.folio');
let pageIndex = 0;

function inspectStat() {
    const [, , evidence, description] = attributes(character.stats)[Number(byId('guide-stat').value)];
    byId('guide-evidence').textContent = evidence;
    byId('guide-desc').textContent = description;
}

function lockPages(locked) {
    for (const control of all('.folio-nav button, .folio-nav select')) control.disabled = locked;
}

function setPage(index, animate = false) {
    pageIndex = (index + pages.length) % pages.length;
    pages.forEach((page, i) => { page.hidden = i !== pageIndex; });
    byId('page-select').selectedIndex = pageIndex;
    if (animate) {
        const page = pages[pageIndex];
        page.querySelector('h3').focus({ preventScroll: true });
        playCue('page');
        // A rapid page turn retires the previous page's local entrance effects.
        for (const panel of pages) for (const animation of panel.getAnimations()) animation.cancel();
        if (!motion.matches) page.animate([{ opacity: .3, transform: 'translateX(7px)' }, { opacity: 1, transform: 'none' }], { duration: duration('fast'), easing });
    }
}

/** Prepare a fresh grimoire, retaining the explicit unseal interaction. */
export function showGrimoire(model) {
    character = model;
    applyRealm(model.palette);
    renderCard(model);
    byId('cover-source').textContent = model.savedAt ? 'Saved example · ' + model.savedAt.slice(0, 10) : 'Character grimoire';
    byId('cover-name').textContent = `Tome of ${model.user.login}`;
    playCue('ready');
    screen('grimoire-closed');
}

async function openGrimoire() {
    if (!character) return;
    playCue('unseal', character.palette.seed % 7);
    const run = screen('open-book');
    const card = byId('character-card');
    const fast = duration('fast'), base = duration('base'), slow = duration('slow'), stagger = duration('stagger');
    const tasks = [];
    const play = (node, frames, length, start) => tasks.push(run.play(node, frames, length, start));
    play(card, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], base, base);
    const avatarStart = base * 2;
    all('#avatar-container .actor > g').forEach((layer, i) => play(layer, fadeIn, base, avatarStart + i * stagger));
    const typeStart = avatarStart + base + 2 * stagger;
    const letters = all('#class-badge [aria-hidden]');
    const letterTime = stagger / 3;
    letters.forEach((letter, i) => play(letter, fadeIn, letterTime, typeStart + i * letterTime));
    const barStart = typeStart + letters.length * letterTime;
    all('.track i', card).forEach(fill => play(fill, [{ transform: 'scaleX(0)' }, { transform: fill.style.transform }], slow, barStart));
    const countStart = barStart + base;
    tasks.push(run.count(byId('xp-total'), character.stats.totalXP, countStart));
    all('.relic', card).forEach((slot, i) => play(slot, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], fast, countStart + slow + i * stagger));
    byId('export-btn').disabled = true;
    lockPages(true);
    await Promise.all(tasks);
    if (run.active) {
        byId('export-btn').disabled = false;
        lockPages(false);
    }
}

async function copyLink() {
    const run = timeline;
    const button = byId('share-btn');
    button.disabled = true;
    try {
        await navigator.clipboard.writeText(location.href);
        if (!run.active) return;
        playCue('copy');
        button.textContent = 'Copied!';
        byId('action-status').textContent = 'Character link copied.';
        // Feedback stays visible in reduced motion until navigation or the next action.
        if (!motion.matches) {
            await run.play(button, [], duration('feedback'));
            if (run.active) button.textContent = 'Copy link';
        }
    } catch {
        if (run.active) byId('action-status').textContent = 'Copy the address from your browser to share this character.';
    } finally { if (run.active) button.disabled = false; }
}

let captureLibrary;
function loadCaptureLibrary() {
    if (!captureLibrary) {
        captureLibrary = new Promise((resolve, reject) => {
            const script = element('script');
            script.src = new URL('./html2canvas.min.js', import.meta.url).href;
            script.onload = () => resolve(window.html2canvas);
            script.onerror = () => { captureLibrary = undefined; script.remove(); reject(new Error('Capture unavailable')); };
            document.head.append(script);
        });
    }
    return captureLibrary;
}

async function exportPNG() {
    const run = timeline;
    const button = byId('export-btn');
    const card = byId('character-card');
    const username = character.user.login;
    button.disabled = true;
    lockPages(true);
    byId('action-status').textContent = 'Preparing PNG…';
    try {
        const [capture] = await Promise.all([loadCaptureLibrary(), document.fonts.ready]);
        if (!run.active) return;
        const canvas = await capture(card, {
            scale: 2, backgroundColor: null, logging: false,
            onclone(doc) {
                // Capture a clean resting pose and a readable page label in the PNG.
                doc.body.classList.add('still');
                const nav = doc.querySelector('.folio-nav');
                nav.replaceChildren(doc.createTextNode(pages[pageIndex].querySelector('h3').textContent));
            }
        });
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!run.active) return;
        if (!blob) throw new Error('Empty capture');
        const url = URL.createObjectURL(blob);
        try {
            const link = element('a');
            link.href = url;
            link.download = `devquest-${username}.png`;
            link.click();
        } finally { URL.revokeObjectURL(url); }
        byId('action-status').textContent = 'PNG downloaded.';
    } catch {
        if (run.active) byId('action-status').textContent = 'Couldn’t create the PNG. Try exporting again.';
    } finally {
        if (run.active) { button.disabled = false; lockPages(false); }
    }
}

/** Bind renderer-owned controls to the search and navigation orchestrator. */
export function bindUI(search, home) {
    let audible = false;
    try { audible = localStorage.getItem('devquest:sound') === 'on'; } catch { /* Optional preference. */ }
    const sound = byId('sound');
    function syncSound() {
        setSoundEnabled(audible);
        sound.setAttribute('aria-label', audible ? 'Mute sounds' : 'Enable sounds');
        sound.setAttribute('aria-pressed', String(audible));
        sound.title = audible ? 'Mute game audio' : 'Enable game audio';
    }
    syncSound();
    sound.addEventListener('click', () => {
        audible = !audible;
        syncSound();
        unlockSound();
        if (audible) playCue('enable');
        try { localStorage.setItem('devquest:sound', audible ? 'on' : 'off'); } catch { /* Optional preference. */ }
    });
    document.addEventListener('pointerdown', unlockSound, { passive: true });
    document.addEventListener('keydown', unlockSound);
    startAmbience();
    enterRealm();
    const input = byId('username-input');
    byId('username-form').addEventListener('submit', event => { event.preventDefault(); search(input.value); });
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); byId('validation').textContent = ''; });
    for (const button of all('[data-example]')) button.addEventListener('click', () => search(button.dataset.example));
    for (const button of all('[data-home]')) button.addEventListener('click', () => home());
    byId('home-link').addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        home();
    });
    byId('retry-search').addEventListener('click', () => search(input.value));
    byId('unseal-btn').addEventListener('click', openGrimoire);
    byId('page-select').replaceChildren(...pages.map((page, i) => new Option(`${i + 1} / ${pages.length} · ${page.querySelector('h3').textContent}`, String(i))));
    byId('page-select').addEventListener('change', e => setPage(Number(e.target.value), true));
    byId('prev-page').addEventListener('click', () => setPage(pageIndex - 1, true));
    byId('turn-page').addEventListener('click', () => setPage(pageIndex + 1, true));
    byId('guide-stat').addEventListener('change', inspectStat);
    byId('quest-entry').addEventListener('change', event => {
        all('#quest-log li').forEach((entry, i) => { entry.hidden = i !== event.target.selectedIndex; });
    });
    byId('share-btn').addEventListener('click', copyLink);
    byId('export-btn').addEventListener('click', exportPNG);
}
