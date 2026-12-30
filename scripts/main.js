import { fetchUser, fetchRepos, fetchEvents, ConnectionError, RateLimitError, UserNotFoundError } from './githubApi.js';
import { calculateStats } from './xpEngine.js';
import { determineClass } from './classEngine.js';
import { characterPalette, generateAvatar } from './avatarGen.js';
import { bindUI, showLanding, showInvalid, showLoading, showError, showGrimoire } from './renderer.js';

const usernamePattern = /^[a-z\d]+(?:-[a-z\d]+)*$/i;
let request;

function navigate(username) {
    const url = new URL(location.href);
    if (username) url.searchParams.set('user', username);
    else url.searchParams.delete('user');
    if (url.href !== location.href) history.pushState(null, '', url);
}

function goHome(updateHistory = true) {
    request?.abort();
    request = null;
    if (updateHistory) navigate(null);
    showLanding();
}

async function loadProfile(username, signal) {
    const key = 'devquest:v1:' + username.toLowerCase();
    try {
        const saved = JSON.parse(sessionStorage.getItem(key));
        if (saved?.user?.login?.toLowerCase() === username.toLowerCase()
            && Array.isArray(saved.repos) && Array.isArray(saved.events)) return saved;
    } catch { /* Storage can be disabled or a previous write can be malformed. */ }

    let responses;
    try {
        responses = await Promise.all([
        fetchUser(username, signal), fetchRepos(username, signal), fetchEvents(username, signal)
        ]);
    } catch (error) {
        signal.throwIfAborted();
        if (username.toLowerCase() !== 'torvalds' || !(error instanceof ConnectionError || error instanceof RateLimitError)) throw error;
        const fallback = await fetch(new URL('./torvalds-snapshot.json', import.meta.url), { signal });
        if (!fallback.ok) throw error;
        return fallback.json();
    }
    const [user, repos, events] = responses;
    signal.throwIfAborted();
    const profile = { user, repos, events };
    try { sessionStorage.setItem(key, JSON.stringify(profile)); } catch { /* Quota is optional. */ }
    return profile;
}

function explainError(error, username) {
    if (error instanceof UserNotFoundError) {
        return ['missing', 'Profile not found', `GitHub couldn’t find “${username}”. Check the spelling and try again.`];
    }
    if (error instanceof RateLimitError) {
        const retry = error.retryAt ? new Date(error.retryAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : null;
        return ['limit', 'Time to recharge', retry ? `GitHub’s request limit was reached. Try again after ${retry} (local time).` : 'GitHub’s request limit was reached. Try again in about an hour.'];
    }
    if (error instanceof ConnectionError) {
        return ['offline', 'Connection interrupted', 'GitHub couldn’t be reached. Check your connection and try again.'];
    }
    return ['service', 'The forge is resting', 'The character record couldn’t be loaded. Please try again.'];
}

async function runQuest(raw, updateHistory = true) {
    const username = raw.trim();
    if (username.length > 39 || !usernamePattern.test(username)) {
        request?.abort();
        request = null;
        showInvalid(username);
        return;
    }
    if (request && updateHistory) return;
    request?.abort();
    const job = new AbortController();
    request = job;
    if (updateHistory) navigate(username);
    try {
        // Settle the network branch even if it fails before the loading sequence ends.
        const [result] = await Promise.all([
            loadProfile(username, job.signal).then(profile => ({ profile }), error => ({ error })),
            showLoading(username)
        ]);
        if (job.signal.aborted) return;
        if (result.error) throw result.error;
        const { user, repos, events, savedAt } = result.profile;
        if (!repos.length && !events.length) {
            showError('empty', 'A new adventure awaits', `@${user.login} has no public repositories or recent public events yet. Try a profile with public activity.`);
            return;
        }
        const stats = calculateStats(user, repos, events, savedAt ? Date.parse(savedAt) : Date.now());
        const info = determineClass(repos);
        const palette = characterPalette(user.login, info.classKey);
        showGrimoire({ savedAt, user, stats, info, events, palette, avatar: generateAvatar(user.login, info, palette) });
    } catch (error) {
        if (!job.signal.aborted) showError(...explainError(error, username));
    } finally {
        job.abort();
        if (request === job) request = null;
    }
}

function readLocation() {
    const username = new URL(location.href).searchParams.get('user');
    if (username !== null) runQuest(username, false);
    else goHome(false);
}

bindUI(runQuest, goHome);
window.addEventListener('popstate', readLocation);
if (new URL(location.href).searchParams.has('user')) readLocation();
