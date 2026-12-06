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
        const start = performance.now() + delay;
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
                element.textContent = number.format(Math.round(total * (1 - (1 - progress) ** 3)));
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

function screen(id) {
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
    screen('landing');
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
    byId('username-input').value = username;
    const lines = all('.loading-lines span');
    const messages = [`Reading @${username}’s public record…`, 'Tracing languages and activity…', 'Preparing your character sheet…'];
    lines[0].textContent = messages[0];
    lines[1].textContent = '';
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
    byId('error').dataset.kind = kind;
    byId('error-icon').textContent = { missing: '?', limit: '◷', offline: '⌁', empty: '✧', service: '◇' }[kind];
    byId('error-title').textContent = title;
    byId('error-desc').textContent = detail;
    screen('error');
    byId('live-status').textContent = detail;
}

function attributes(stats) {
    const { strRaw, uniqueLanguages, totalPRs, mergedPRs, totalOpenIssues, originalRepoCount, totalStars, followers } = stats;
    return [
        ['Strength', stats.statSTR, `${strRaw} push events`, 'Each public push in the event sample adds strength. The score reaches 100 at 90 pushes.'],
        ['Intelligence', stats.statINT, `${uniqueLanguages} languages`, 'Each distinct primary language in your original repositories adds 10 points, up to 100.'],
        ['Wisdom', stats.statWIS, `${mergedPRs} merged / ${totalPRs} closed PRs`, 'Wisdom is the percentage of sampled closed pull requests that were merged. With no closed PRs, it starts at 50.'],
        ['Agility', stats.statAGI, `${totalOpenIssues} open issues / ${originalRepoCount} original repos`, 'Start at 100 and subtract five times the average open issue count per original repository. With no original repos, agility starts at 50.'],
        ['Charisma', stats.statCHA, `${number.format(totalStars)} stars · ${number.format(followers)} followers`, 'Stars plus twice your follower count determine influence on a logarithmic scale. The score caps at 100.']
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
    byId('character-card').style.setProperty('--class-accent', info.accentColor);
    // Only avatarGen's fixed templates and numeric hash colors enter the SVG parser.
    byId('avatar-container').innerHTML = avatar;
    byId('avatar-container').firstElementChild.setAttribute('aria-label', `${user.login}’s ${info.className} sigil`);
    byId('card-name').textContent = user.login;
    byId('fingerprint').textContent = 'Soul #' + user.login.slice(0, 4).toLowerCase();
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
    byId('stat-guide').replaceChildren(...rows.flatMap(([name, , raw, desc]) => [element('dt', name), element('dd', `${raw}. ${desc}`)]));
    byId('soul-echo').textContent = `${user.login} carries the seal of the ${info.className} across ${user.public_repos} public grimoires.`;
    byId('origin-desc').textContent = info.description;
    byId('passive-bonus').textContent = 'Class trait · ' + info.passiveBonus;
    const languages = info.topLanguages || [];
    byId('top-languages').replaceChildren(...(languages.length
        ? languages.map(([name, count]) => barRow(name, count + (count === 1 ? ' repo' : ' repos'), count / info.languageCount))
        : [element('p', 'No primary language recorded for an original repository.')]));
    byId('records').replaceChildren(...[
        ['Followers', number.format(stats.followers)], ['Public repositories', number.format(user.public_repos)],
        ['Account age', stats.yearsOnGitHub.toFixed(1) + ' years']
    ].map(([label, value]) => {
        const group = element('div', undefined, 'record');
        group.append(element('dt', label), element('dd', value));
        return group;
    }));
    byId('quest-log').replaceChildren(...(events.length ? events.slice(0, 3).map(event => {
        const verb = { PushEvent: 'Pushed code', PullRequestEvent: 'Pull request', IssuesEvent: 'Issue activity', CreateEvent: 'Created a reference', WatchEvent: 'Starred a repository', ForkEvent: 'Forked a repository' }[event.type]
            || event.type.replace(/Event$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
        const entry = element('li', verb);
        entry.append(element('small', `${event.repo?.name || user.login} · ${new Date(event.created_at).toLocaleDateString()}`));
        return entry;
    }) : [element('li', 'No recent public events in this record.')]));
    byId('page-origin').hidden = false;
    byId('page-lore').hidden = true;
    byId('turn-page').textContent = 'Turn page →';
}

/** Prepare a fresh grimoire, retaining the explicit unseal interaction. */
export function showGrimoire(model) {
    character = model;
    renderCard(model);
    byId('cover-name').textContent = `Tome of ${model.user.login}`;
    screen('grimoire-closed');
}

async function openGrimoire() {
    if (!character) return;
    const run = screen('open-book');
    const card = byId('character-card');
    const fast = duration('fast'), base = duration('base'), slow = duration('slow'), stagger = duration('stagger');
    const tasks = [];
    const play = (node, frames, length, start) => tasks.push(run.play(node, frames, length, start));
    play(card, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], base, base);
    const avatarStart = base * 2;
    all('#avatar-container g').forEach((layer, i) => play(layer, fadeIn, base, avatarStart + i * stagger));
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
    byId('turn-page').disabled = true;
    await Promise.all(tasks);
    if (run.active) {
        byId('export-btn').disabled = false;
        byId('turn-page').disabled = false;
    }
}

async function copyLink() {
    const run = timeline;
    const button = byId('share-btn');
    button.disabled = true;
    try {
        await navigator.clipboard.writeText(location.href);
        if (!run.active) return;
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
    byId('turn-page').disabled = true;
    byId('action-status').textContent = 'Preparing PNG…';
    try {
        const [capture] = await Promise.all([loadCaptureLibrary(), document.fonts.ready]);
        if (!run.active) return;
        const accent = getComputedStyle(byId('class-badge')).color;
        const canvas = await capture(card, {
            scale: 2, backgroundColor: null, logging: false,
            onclone(doc) {
                // Serialized SVG images cannot inherit CSS variables from the card.
                const svg = doc.querySelector('#avatar-container svg');
                for (const node of svg.querySelectorAll('[fill], [stroke], [stop-color]')) {
                    for (const attr of ['fill', 'stroke', 'stop-color']) {
                        if (node.getAttribute(attr) === 'var(--class-accent)') node.setAttribute(attr, accent);
                    }
                }
                const pageButton = doc.getElementById('turn-page');
                pageButton.disabled = false;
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
        if (run.active) { button.disabled = false; byId('turn-page').disabled = false; }
    }
}

/** Bind renderer-owned controls to the search and navigation orchestrator. */
export function bindUI(search, home) {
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
    byId('unseal-btn').addEventListener('click', openGrimoire);
    byId('turn-page').addEventListener('click', async event => {
        const button = event.currentTarget;
        const run = timeline;
        const lore = byId('page-lore'), origin = byId('page-origin');
        const next = lore.hidden ? lore : origin;
        const current = lore.hidden ? origin : lore;
        current.hidden = true;
        next.hidden = false;
        button.textContent = next === lore ? '← Turn back' : 'Turn page →';
        next.querySelector('h3').focus();
        button.disabled = true;
        byId('export-btn').disabled = true;
        await run.play(next, fadeIn, duration('base'));
        if (run.active) { button.disabled = false; byId('export-btn').disabled = false; }
    });
    byId('share-btn').addEventListener('click', copyLink);
    byId('export-btn').addEventListener('click', exportPNG);
}
