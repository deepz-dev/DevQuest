/** GitHub returned no public profile for this login. */
export class UserNotFoundError extends Error {}

/** GitHub throttled this request, with an optional server-provided retry time. */
export class RateLimitError extends Error {
    constructor(retryAt) {
        super('GitHub request limit reached');
        this.retryAt = retryAt;
    }
}

/** A request could not reach GitHub or receive a complete response. */
export class ConnectionError extends Error {}

async function fetchWithHandling(url, signal) {
    let response;
    try {
        response = await fetch(url, { signal: AbortSignal.any([signal || new AbortController().signal, AbortSignal.timeout(10000)]) });
    } catch (error) {
        signal?.throwIfAborted();
        throw new ConnectionError('GitHub request failed', { cause: error });
    }
    if (response.status === 404) throw new UserNotFoundError();
    if (response.status === 403 || response.status === 429) {
        const after = response.headers.get('Retry-After');
        const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
        const retryAt = after && /^\d+$/.test(after) ? Date.now() + Number(after) * 1000 : Date.parse(after);
        throw new RateLimitError(retryAt || reset || null);
    }
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}.`);
    try { return await response.json(); }
    catch (error) {
        signal?.throwIfAborted();
        if (error instanceof TypeError || error.name === 'TimeoutError') throw new ConnectionError('Incomplete GitHub response', { cause: error });
        throw error;
    }
}

/** Fetch a public GitHub profile. */
export function fetchUser(username, signal) {
    return fetchWithHandling(`https://api.github.com/users/${encodeURIComponent(username)}`, signal);
}

/** Fetch the existing one-page public repository sample. */
export function fetchRepos(username, signal) {
    return fetchWithHandling(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100`, signal);
}

/** Fetch the existing one-page recent events sample. */
export function fetchEvents(username, signal) {
    return fetchWithHandling(`https://api.github.com/users/${encodeURIComponent(username)}/events?per_page=100`, signal);
}
