export class UserNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = "UserNotFoundError";
    }
}

export class RateLimitError extends Error {
    constructor(message) {
        super(message);
        this.name = "RateLimitError";
    }
}

async function fetchWithHandling(url) {
    const response = await fetch(url);
    if (response.status === 404) {
        throw new UserNotFoundError("Username not found on GitHub");
    }
    if (response.status === 403) {
        throw new RateLimitError("API rate limit reached. Please try again later.");
    }
    if (!response.ok) {
        throw new Error(`GitHub API Error: ${response.status}`);
    }
    return response.json();
}

export async function fetchUser(username) {
    return fetchWithHandling(`https://api.github.com/users/${username}`);
}

export async function fetchRepos(username) {
    return fetchWithHandling(`https://api.github.com/users/${username}/repos?per_page=100`);
}

export async function fetchEvents(username) {
    return fetchWithHandling(`https://api.github.com/users/${username}/events?per_page=100`);
}
