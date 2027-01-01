/** Return the cumulative XP threshold for a level. */
export function xpForLevel(n) {
    return Math.floor(100 * Math.pow(n, 1.5));
}

/** Map cumulative XP to a playable level from 1 through 100. */
export function getLevel(totalXP) {
    let level = 1;
    while (level < 100 && xpForLevel(level + 1) <= totalXP) {
        level++;
    }
    return level;
}

const DAY = 86_400_000;
const workEvents = new Set(['PushEvent', 'PullRequestEvent', 'IssuesEvent', 'PullRequestReviewEvent',
    'PullRequestReviewCommentEvent', 'CreateEvent', 'ReleaseEvent', 'IssueCommentEvent']);
const count = value => Math.max(0, Number.isFinite(value) ? value : 0);
const curve = (value, target) => Math.min(1, Math.log1p(value) / Math.log1p(target));

/** Score a public GitHub snapshot. The optional clock makes the 30-day window reproducible. */
export function calculateStats(user, repos, events, now = Date.now()) {
    const originals = repos.filter(repo => !repo.fork);
    const languages = new Map();
    let stars = 0, forks = 0;
    for (const repo of originals) {
        if (repo.language) languages.set(repo.language, (languages.get(repo.language) || 0) + 1);
        stars += count(repo.stargazers_count);
        forks += count(repo.forks_count);
    }
    const counts = [...languages.values()];
    const total = counts.reduce((sum, n) => sum + n, 0);
    // Inverse Simpson diversity distinguishes an even language mix from one outlier.
    const diversity = total ? total ** 2 / counts.reduce((sum, n) => sum + n ** 2, 0) : 0;
    const seen = new Set(), days = new Set();
    const today = Math.floor(now / DAY);
    let pushes = 0, merged = 0, known = 0, reviews = 0, issues = 0;
    for (const event of events) {
        if (event.id && seen.has(event.id)) continue;
        if (event.id) seen.add(event.id);
        const day = Math.floor(Date.parse(event.created_at) / DAY);
        if (day <= today && day > today - 30 && workEvents.has(event.type)) days.add(day);
        if (event.type === 'PushEvent') pushes++;
        if (event.type === 'PullRequestReviewEvent') reviews++;
        if (event.type === 'IssuesEvent' && event.payload?.action === 'closed') issues++;
        if (event.type === 'PullRequestEvent') {
            const pr = event.payload?.pull_request;
            const action = event.payload?.action;
            if (action === 'merged' || (action === 'closed' && (pr?.merged === true || pr?.merged_at))) {
                known++;
                merged++;
            } else if (action === 'closed' && (pr?.merged === false || pr?.merged_at === null)) known++;
        }
    }
    const followers = count(user.followers);
    const influence = stars + 2 * forks + followers;
    const statSTR = Math.round(70 * curve(pushes, 60) + 30 * curve(originals.length, 24));
    const statINT = Math.round(60 * curve(languages.size, 10) + 40 * curve(diversity, 8));
    const statWIS = Math.round(100 * (merged + 2) / (known + 4));
    const statAGI = Math.round(75 * curve(days.size, 20) + 25 * curve(issues + reviews, 15));
    const statCHA = Math.round(100 * curve(influence, 5000));
    const buildXP = 24 * Math.min(originals.length, 100) + 12 * pushes;
    const teamXP = 55 * merged + 22 * reviews + 18 * issues;
    const fieldXP = 35 * days.size + 30 * languages.size;
    const renownXP = Math.round(240 * Math.log1p(influence));
    const totalXP = buildXP + teamXP + fieldXP + renownXP;
    const level = getLevel(totalXP);
    const start = level === 1 ? 0 : xpForLevel(level);
    const age = (now - Date.parse(user.created_at)) / (365.25 * DAY);
    return {
        statSTR, statINT, statWIS, statAGI, statCHA, pushes, merged, known, reviews, issues,
        activeDays: days.size, uniqueLanguages: languages.size, diversity, originalRepoCount: originals.length,
        totalStars: stars, forks, followers, buildXP, teamXP, fieldXP, renownXP, totalXP, level,
        xpIntoLevel: totalXP - start, xpForNextLevel: xpForLevel(level + 1) - start,
        yearsOnGitHub: count(age)
    };
}
