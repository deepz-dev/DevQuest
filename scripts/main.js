import { fetchUser, fetchRepos, fetchEvents, ConnectionError, RateLimitError, UserNotFoundError } from './githubApi.js';
import { calendar } from './activity.js';
import { drawCard } from './cardExport.js';
import { determineClass } from './classEngine.js';
import { classes, dress, lookFor, savedLook, shareLook } from './looks.js';
import { applyRealm, attributes, bindSheet, finishSheet, renderSheet, titleOf } from './sheet.js';
import { playCue, playStrike, setAmbience, setSoundEnabled, unlockSound } from './soundscape.js';
import { classOrder, createWorld } from './world.js';
import { calculateStats } from './xpEngine.js';

const usernamePattern = /^[a-z\d]+(?:-[a-z\d]+)*$/i;
const byId = id => document.getElementById(id);
const pause = time => new Promise(done => setTimeout(done, time));
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover: none)');
const stacked = matchMedia('(max-width: 860px) and (max-aspect-ratio: 6/5)'); // Matches the upright layout in layout.css.
const number = new Intl.NumberFormat(), dialog = byId('card-dialog');
const screens = ['landing', 'loading', 'error', 'sheet'];
const night = 0x14203d;

const world = createWorld(byId('world'), { onStrike: playStrike });
let request = null, current = null, screen = 'landing', paused = false, cardImage = null, castBox = { left: 0, top: 0 };

/* ---------- Page ---------- */

const say = text => { byId('live-status').textContent = text; };
const use = (button, icon) => button.querySelector('use').setAttribute('href', '#i-' + icon);

function recall(key) { try { return localStorage.getItem(key); } catch { return null; } }
function remember(key, value) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ } }

/** Switch the visible screen. The campfire screens share one scene, so only the words change. */
function showScreen(name) {
    screen = name;
    for (const id of screens) byId(id).hidden = id !== name;
    document.body.dataset.screen = name;
    byId('cast').inert = name !== 'landing';
    delete document.documentElement.dataset.deep;
    if (dialog.open) dialog.close();
    if (name === 'sheet') return;
    current = null;
    applyRealm(null);
    setAmbience('camp');
    document.title = 'DevQuest · Meet your GitHub hero';
}

/** The space the heroes may fill, leaving room under their feet for name tags. */
function campArea() {
    const { left, top, width, height } = castBox = byId('cast').getBoundingClientRect();
    // Six name tags need a wide row; below that, one caption at the bottom speaks for whoever is picked.
    const tagged = width >= 660;
    document.body.toggleAttribute('data-tagged', tagged);
    return { left, top, width, height: Math.max(height - (screen !== 'landing' ? 24 : tagged ? 76 : 50), 40) };
}

/** The space the hero may fill beside the sheet. In the upright layout the buttons sit in the corners, clear of it. */
function realmArea() {
    const { left, top, width, height } = byId('slot').getBoundingClientRect(), foot = document.querySelector('.slot-foot').offsetHeight;
    return { left, top, width, height: Math.max(height - (stacked.matches ? width / 14 : foot), 40) };
}

/** Go to the campfire from anywhere. `render` changes the words once the old scene is out of sight. */
async function toCamp(render) {
    if (world.place === 'camp') {
        render();
        world.calm(campArea());
        return;
    }
    const opening = !world.place;
    if (opening) render();
    await world.openCamp(() => { if (!opening) render(); return campArea(); }, { color: opening ? null : night, entrance: opening });
    world.canvas.dataset.ready = '';
}

function focusHeading(id) {
    // Moving focus to a text field would raise the keyboard over the heroes on a phone.
    byId(id).focus({ preventScroll: true });
}

function showLanding() {
    if (screen === 'sheet') byId('username-input').value = '';
    showScreen('landing');
    byId('validation').textContent = '';
    byId('username-input').removeAttribute('aria-invalid');
}

async function showProblem([kind, title, text], username) {
    await toCamp(() => renderProblem(kind, title, text, username));
    if (screen === 'error') world.fail(kind);
}

function renderProblem(kind, title, text, username) {
    showScreen('error');
    byId('error-title').textContent = title;
    byId('error-desc').textContent = text;
    byId('retry-problem').textContent = '';
    byId('retry-input').value = username;
    const theirs = kind === 'missing' || kind === 'empty';
    byId('retry-btn').textContent = theirs ? 'Find my hero' : 'Try again';
    byId('stand-in').hidden = theirs;
    playCue('error');
    say(`${title} ${text}`);
    if (touch.matches) focusHeading('error-title');
    else { byId('retry-input').focus({ preventScroll: true }); byId('retry-input').select(); }
}

/** Point out a name GitHub would never accept, next to the field it was typed in. */
async function showInvalid(username, form) {
    if (!form) {
        if (screen !== 'landing' || !world.place) await toCamp(showLanding);
        form = byId('username-form');
        form.elements.user.value = username;
    }
    form.querySelector('.validation').textContent = !username ? 'Enter a GitHub username first.'
        : username.length > 39 ? 'GitHub usernames have 39 characters at most.'
        : 'Use letters and digits, with single hyphens in between.';
    form.elements.user.setAttribute('aria-invalid', 'true');
    form.elements.user.focus({ preventScroll: true });
    playCue('error');
}

/* ---------- Data ---------- */

const cacheKey = username => 'devquest:v1:' + username.toLowerCase();

function readCache(username) {
    try {
        const saved = JSON.parse(sessionStorage.getItem(cacheKey(username)));
        if (saved?.user?.login?.toLowerCase() === username.toLowerCase() && Array.isArray(saved.repos) && Array.isArray(saved.events)) return saved;
    } catch { /* Storage can be disabled or a previous write can be malformed. */ }
    return null;
}

/** Fetch a profile, reporting each finished part as it lands. */
async function loadProfile(username, signal, onPart) {
    const track = (part, promise) => promise.then(value => { if (!signal.aborted) onPart(part, value); return value; });
    let responses;
    try {
        responses = await Promise.all([
            track('user', fetchUser(username, signal)), track('repos', fetchRepos(username, signal)), track('events', fetchEvents(username, signal))
        ]);
    } catch (error) {
        signal.throwIfAborted();
        if (username.toLowerCase() !== 'torvalds' || !(error instanceof ConnectionError || error instanceof RateLimitError)) throw error;
        const fallback = await fetch(new URL('./torvalds-snapshot.json', import.meta.url), { signal });
        if (!fallback.ok) throw error;
        return fallback.json();
    }
    const [user, repos, events] = responses, profile = { user, repos, events };
    signal.throwIfAborted();
    try { sessionStorage.setItem(cacheKey(username), JSON.stringify(profile)); } catch { /* Quota is optional. */ }
    return profile;
}

function explain(error, username) {
    if (error instanceof UserNotFoundError) return ['missing', 'Nobody here by that name.', `GitHub has no user called “${username}”. Check the spelling and try again.`];
    if (error instanceof RateLimitError) {
        const retry = error.retryAt ? new Date(error.retryAt).toLocaleTimeString([], { timeStyle: 'short' }) : null;
        return ['limit', 'GitHub needs a breather.', `Its hourly limit for this network is used up. Try again ${retry ? `after ${retry}` : 'in about an hour'}.`];
    }
    if (error instanceof ConnectionError) return ['offline', 'The fire went out.', 'GitHub couldn’t be reached. Check your connection and try again.'];
    return ['service', 'Something went wrong.', 'GitHub answered with an error. Try again in a moment.'];
}

/** Turn a raw profile into everything the page shows. */
function describe({ user, repos, events, savedAt }) {
    const now = savedAt ? Date.parse(savedAt) : Date.now();
    const stats = calculateStats(user, repos, events, now), info = determineClass(repos);
    const original = lookFor(user.login), code = savedLook(user.login) || original;
    return { user, events, savedAt, stats, info, days: calendar(events, now), original, code, look: dress(code, info.classKey, stats.level) };
}

/* ---------- Journey ---------- */

function navigate(username) {
    const url = new URL(location.href);
    url.searchParams.delete('look');
    if (username) url.searchParams.set('user', username);
    else url.searchParams.delete('user');
    if (url.href !== location.href) history.pushState(null, '', url);
}

function goHome(push = true) {
    request?.abort();
    request = null;
    if (push) navigate(null);
    toCamp(showLanding).then(() => { if (screen === 'landing') focusHeading('hero-title'); });
}

function showLoading(username) {
    showScreen('loading');
    byId('loading').dataset.phase = 'search';
    byId('loading-title').textContent = `Looking for ${username}`;
    focusHeading('loading-title');
}

function resetSteps() {
    for (const step of byId('steps').children) { delete step.dataset.done; step.querySelector('span').textContent = ''; }
}

function finishStep(part, value) {
    const step = byId('steps').querySelector(`[data-step="${part}"]`);
    step.dataset.done = '';
    if (Array.isArray(value)) step.querySelector('span').textContent = number.format(value.length);
    world.feed(14);
}

/** Search GitHub at the campfire. Always resolves, so a quick failure cannot escape during a transition. */
async function gather(username, signal) {
    resetSteps();
    const loading = loadProfile(username, signal, finishStep).then(profile => ({ profile }), error => ({ error }));
    say(`Looking for ${username}.`);
    await toCamp(() => showLoading(username));
    if (!signal.aborted) world.summon(campArea());
    const [result] = await Promise.all([loading, world.still ? null : pause(650)]);
    return result;
}

/** The matching hero steps up to the fire. Any key or click skips ahead. */
async function reveal({ info, look, stats }, signal) {
    showScreen('loading');
    byId('loading').dataset.phase = 'found';
    byId('loading-title').textContent = classes[info.classKey].name;
    byId('found-level').textContent = `Level ${stats.level}`;
    playCue('reveal');
    const skip = new Promise(done => {
        for (const type of ['pointerdown', 'keydown']) addEventListener(type, done, { signal, once: true });
        reduced.addEventListener('change', done, { signal, once: true });
    });
    await world.choose(info.classKey, look, campArea(), skip);
}

async function arrive(model) {
    const { user, info, look, days, stats } = model;
    const settled = await world.enterRealm({ classKey: info.classKey, look, levels: days.map(day => day.level) }, () => {
        current = model;
        showScreen('sheet');
        renderSheet(model);
        shareLook(model.code === model.original ? null : model.code);
        for (const field of document.querySelectorAll('.again input')) field.value = '';
        document.title = `${user.login}, ${classes[info.classKey].name} · DevQuest`;
        byId('action-status').textContent = '';
        byId('hint').classList.remove('done');
        setAmbience(info.classKey);
        playCue('arrive');
        focusHeading('card-name');
        say(`${user.login} is a level ${stats.level} ${titleOf(info.classKey)}.`);
        return realmArea();
    });
    world.canvas.dataset.ready = '';
    if (settled && current === model) finishSheet();
}

/** Accept a name, an @name or a pasted profile address. */
const tidy = raw => raw.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');

/** Look someone up and bring them to life. `push` is false when following the browser's history. */
async function quest(raw, { push = true, form = null } = {}) {
    const username = tidy(raw);
    if (username.length > 39 || !usernamePattern.test(username)) {
        request?.abort();
        request = null;
        showInvalid(username, form);
        return;
    }
    if (request && push) return;
    request?.abort();
    const job = request = new AbortController(), { signal } = job;
    const cached = readCache(username);
    if (push) navigate(username);
    try {
        const { profile, error } = cached ? { profile: cached } : await gather(username, signal);
        if (signal.aborted) return;
        if (error) throw error;
        if (!profile.repos.length && !profile.events.length) {
            const { login } = profile.user;
            await showProblem(['empty', 'No quests yet.', `${login} has no public repositories or recent activity. Try someone who has shared some code.`], login);
            return;
        }
        const model = describe(profile);
        // A reload or a step through history goes straight in; a search gets its moment at the fire.
        if (world.place === 'camp' && (push || !cached)) await reveal(model, signal);
        if (!signal.aborted) await arrive(model);
    } catch (error) {
        if (!signal.aborted) await showProblem(explain(error, username), username);
    } finally {
        job.abort();
        if (request === job) request = null;
    }
}

function readLocation() {
    const username = new URL(location.href).searchParams.get('user');
    if (username === null) goHome(false);
    else quest(username, { push: false });
}

/* ---------- Controls ---------- */

for (const form of document.querySelectorAll('form')) {
    const field = form.elements.user;
    form.addEventListener('submit', event => { event.preventDefault(); quest(field.value, { form }); });
    field.addEventListener('input', () => {
        field.removeAttribute('aria-invalid');
        form.querySelector('.validation').textContent = '';
        const { left, top, width } = field.getBoundingClientRect();
        world.feed(4);
        world.glance(left + Math.min(width, 60 + field.value.length * 11), top);
    });
    field.addEventListener('focus', () => {
        const { left, top, width } = field.getBoundingClientRect();
        world.glance(left + width / 2, top, 1200);
    });
}
for (const button of document.querySelectorAll('[data-example]')) button.addEventListener('click', () => {
    byId('username-input').value = button.dataset.example;
    quest(button.dataset.example);
});
for (const button of document.querySelectorAll('[data-home]')) button.addEventListener('click', () => goHome());
byId('home-link').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    goHome();
});

/* Six buttons follow the six heroes around the fire. */
const tags = new Map(classOrder.map(key => {
    const button = document.createElement('button'), label = document.createElement('span'), name = document.createElement('strong'), languages = document.createElement('small');
    button.type = 'button';
    button.className = 'hero';
    button.setAttribute('aria-label', `${classes[key].name}. ${classes[key].languages}. Play its signature move.`);
    name.textContent = classes[key].name;
    languages.textContent = classes[key].languages;
    label.append(name, languages);
    button.append(label);
    const lit = on => {
        // A finger leaves the moment it lifts, so on touch screens a hero stays lit until another is picked.
        if (!on && touch.matches) return;
        for (const [other, tag] of tags) tag.toggleAttribute('data-active', on && other === key);
        world.point(on ? key : null);
        captionFor(on ? key : null);
    };
    button.addEventListener('pointerenter', () => lit(true));
    button.addEventListener('pointerleave', () => lit(false));
    button.addEventListener('focus', () => lit(true));
    button.addEventListener('blur', () => lit(false));
    button.addEventListener('click', () => { lit(true); world.perform(key); });
    byId('cast').append(button);
    return [key, button];
}));

function captionFor(key) {
    const caption = byId('caption');
    if (!key) { caption.textContent = 'Tap a hero to see its languages'; return; }
    const name = document.createElement('strong'), languages = document.createElement('span');
    name.textContent = classes[key].name;
    languages.textContent = classes[key].languages;
    caption.replaceChildren(name, languages);
}
captionFor(null);

world.listen(() => {
    if (screen !== 'landing' || world.place !== 'camp') return;
    for (const { key, x, top, foot, wide, near } of world.figures()) {
        const { style } = tags.get(key), left = x - wide / 2 - castBox.left;
        style.transform = `translate(${left.toFixed(1)}px, ${(top - castBox.top).toFixed(1)}px)`;
        style.width = `${Math.round(wide)}px`;
        style.height = `${Math.round(foot - top)}px`;
        style.zIndex = String(Math.round(near) + 100);
    }
});

/* The scene follows the page: whenever its space changes, the camera reframes. */
const reframe = () => {
    if (world.place === 'camp' && screen !== 'sheet') world.fit(campArea());
    if (world.place === 'realm' && screen === 'sheet') world.fit(realmArea());
};
const watcher = new ResizeObserver(reframe);
for (const id of ['cast', 'slot']) watcher.observe(byId(id));
addEventListener('resize', reframe);
addEventListener('pointermove', event => world.follow(event.clientX, event.clientY), { passive: true });

/* Turn the hero by dragging. A press without movement plays the signature move. */
const handle = byId('handle'), drag = { id: null, x: 0, y: 0, moved: 0, speed: 0, at: 0 };
handle.addEventListener('pointerdown', event => {
    if (event.button) return;
    Object.assign(drag, { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, speed: 0, at: event.timeStamp });
    handle.setPointerCapture(event.pointerId);
});
handle.addEventListener('pointermove', event => {
    if (event.pointerId !== drag.id) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y, gap = Math.max(event.timeStamp - drag.at, 1);
    drag.moved += Math.hypot(x, y);
    Object.assign(drag, { x: event.clientX, y: event.clientY, at: event.timeStamp, speed: drag.speed * .6 - x * .009 / gap * 1000 * .4 });
    if (drag.moved < 5) return;
    world.turn(-x * .009, y * .005, true);
    byId('hint').classList.add('done');
});
for (const type of ['pointerup', 'pointercancel']) handle.addEventListener(type, event => {
    if (event.pointerId !== drag.id) return;
    drag.id = null;
    world.release(event.timeStamp - drag.at > 80 || drag.moved < 5 ? 0 : drag.speed);
});
handle.addEventListener('click', event => { if (!event.detail || drag.moved < 5) world.perform(); });
handle.addEventListener('keydown', event => {
    const way = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    world.turn(way * .3, 0, false);
    byId('hint').classList.add('done');
});
byId('move-btn').addEventListener('click', () => { world.face(); world.perform(); });

bindSheet(world, { onPage: () => playCue('page'), onLook: () => playCue('step') });

/** Show a result on the button itself, so nothing around it moves. */
function flash(button, text) {
    const label = button.dataset.label ??= button.textContent;
    button.textContent = text;
    say(`${text}.`);
    clearTimeout(button.reset);
    button.reset = setTimeout(() => { button.textContent = label; }, 2400);
}
const report = text => { byId('action-status').textContent = text; };
byId('share-btn').addEventListener('click', async event => {
    const button = event.currentTarget;
    try {
        await navigator.clipboard.writeText(location.href);
        report('');
        flash(button, 'Link copied');
        playCue('copy');
    } catch { report(`Copy this link: ${location.href}`); }
});

byId('card-btn').addEventListener('click', async event => {
    const button = event.currentTarget, model = current;
    button.disabled = true;
    button.textContent = 'Drawing…';
    report('');
    try {
        const blob = await drawCard(world, model);
        if (current !== model) return;
        const name = `devquest-${model.user.login.toLowerCase()}.png`, image = byId('card-image');
        cardImage = new File([blob], name, { type: 'image/png' });
        URL.revokeObjectURL(image.src);
        image.src = URL.createObjectURL(blob);
        image.alt = `${model.user.login}, level ${model.stats.level} ${titleOf(model.info.classKey)}. ${attributes(model.stats).map(([label, score]) => `${label} ${score}`).join(', ')}.`;
        Object.assign(byId('card-download'), { href: image.src, download: name });
        const shares = touch.matches && navigator.canShare?.({ files: [cardImage] }), copies = 'ClipboardItem' in window && navigator.clipboard?.write;
        byId('card-copy').textContent = shares ? 'Share' : 'Copy image';
        byId('card-copy').hidden = !shares && !copies;
        byId('card-status').textContent = '';
        dialog.showModal();
        focusHeading('card-title');
        playCue('copy');
    } catch { report('The card couldn’t be drawn. Try again.'); }
    finally { button.disabled = false; button.textContent = 'Make a card'; }
});
byId('card-copy').addEventListener('click', async event => {
    const status = byId('card-status'), button = event.currentTarget;
    try {
        if (button.textContent === 'Share') { await navigator.share({ files: [cardImage], url: location.href }); return; }
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardImage })]);
        status.textContent = '';
        flash(button, 'Image copied');
        playCue('copy');
    } catch (error) { if (error.name !== 'AbortError') status.textContent = 'That didn’t work here. Download the PNG instead.'; }
});
byId('card-close').addEventListener('click', () => dialog.close());
// The button was disabled while the card was drawn, so the browser cannot return the focus to it.
dialog.addEventListener('close', () => { if (document.activeElement === document.body) byId('card-btn').focus({ preventScroll: true }); });
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

/* ---------- Preferences ---------- */

let audible = recall('devquest:sound') === 'on';
const sound = byId('sound');
function syncSound() {
    setSoundEnabled(audible);
    use(sound, audible ? 'sound' : 'mute');
    sound.setAttribute('aria-pressed', String(audible));
    sound.setAttribute('aria-label', 'Sound');
    sound.title = audible ? 'Turn sound off' : 'Turn sound on';
}
sound.addEventListener('click', () => {
    audible = !audible;
    remember('devquest:sound', audible ? 'on' : 'off');
    syncSound();
    unlockSound();
    if (audible) setTimeout(() => playCue('enable'), 60);
});
for (const type of ['pointerdown', 'keydown']) addEventListener(type, unlockSound);
syncSound();

const motion = byId('motion');
paused = recall('devquest:motion') === 'off';
function syncMotion() {
    const still = paused || reduced.matches;
    document.body.classList.toggle('still', still);
    world.freeze(still);
    motion.hidden = world.still && !still; // The plain-canvas version never moves.
    use(motion, still ? 'play' : 'pause');
    motion.disabled = reduced.matches;
    motion.setAttribute('aria-pressed', String(still));
    motion.setAttribute('aria-label', 'Pause motion');
    motion.title = reduced.matches ? 'Motion is reduced in your system settings' : paused ? 'Resume motion' : 'Pause motion';
}
motion.addEventListener('click', () => { paused = !paused; remember('devquest:motion', paused ? 'off' : 'on'); syncMotion(); });
reduced.addEventListener('change', syncMotion);
syncMotion();

/* ---------- Start ---------- */

addEventListener('popstate', readLocation);
if (new URL(location.href).searchParams.has('user')) readLocation();
else toCamp(showLanding).then(() => { if (!touch.matches && screen === 'landing' && document.activeElement === document.body) byId('username-input').focus({ preventScroll: true }); });
