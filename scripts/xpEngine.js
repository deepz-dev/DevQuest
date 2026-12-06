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

/** Derive character attributes and level progress from a GitHub response snapshot. */
export function calculateStats(user, repos, events) {
    // 1. STR: Commit volume
    const pushEvents = events.filter(e => e.type === 'PushEvent');
    const strRaw = pushEvents.length;
    const statSTR = Math.min(strRaw / 0.9, 100);

    // 2. INT: Language breadth
    const nonForkRepos = repos.filter(r => !r.fork);
    const uniqueLanguages = new Set(nonForkRepos.filter(r => r.language).map(r => r.language)).size;
    const statINT = Math.min(uniqueLanguages * 10, 100);

    // 3. WIS: PR quality
    const prEvents = events.filter(e => e.type === 'PullRequestEvent' && e.payload?.action === 'closed');
    const mergedPRs = prEvents.filter(e => e.payload.pull_request && e.payload.pull_request.merged).length;
    const totalPRs = prEvents.length;
    const statWIS = totalPRs === 0 ? 50 : (mergedPRs / totalPRs) * 100;

    // 4. AGI: Responsiveness
    const totalOpenIssues = nonForkRepos.reduce((acc, r) => acc + (r.open_issues_count ?? 0), 0);
    const statAGI = nonForkRepos.length === 0 ? 50 : Math.max(0, 100 - (totalOpenIssues / nonForkRepos.length * 5));

    // 5. CHA: Influence
    const totalStars = repos.reduce((acc, r) => acc + (r.stargazers_count ?? 0), 0);
    const followers = user.followers || 0;
    const chaScore = totalStars + followers * 2;
    const statCHA = Math.min(Math.log10(chaScore + 1) / Math.log10(5000) * 100, 100);

    // Calculate Streak
    const pushDates = [...new Set(pushEvents.map(e => e.created_at.split('T')[0]))].sort().reverse();
    let streakDays = 0;
    if (pushDates.length > 0) {
        streakDays = 1;
        let currentDate = new Date(pushDates[0]);
        for (let i = 1; i < pushDates.length; i++) {
            let prevDate = new Date(pushDates[i]);
            let diffDays = Math.floor((currentDate - prevDate) / (1000 * 60 * 60 * 24));
            if (diffDays === 1) {
                streakDays++;
                currentDate = prevDate;
            } else {
                break;
            }
        }
    }

    const closedIssues = events.filter(e => e.type === 'IssuesEvent' && e.payload?.action === 'closed').length;
    const totalForks = repos.reduce((acc, r) => acc + (r.forks_count ?? 0), 0);

    const baseXP = (strRaw * 10) +
                   (mergedPRs * 50) +
                   (closedIssues * 25) +
                   (totalStars * 2) +
                   (totalForks * 15) +
                   (followers * 5);

    const streakBonus = streakDays >= 30 ? 2.0
                      : streakDays >= 7  ? 1.5
                      : streakDays >= 3  ? 1.2
                      : 1.0;

    const createdDate = new Date(user.created_at);
    const yearsOnGitHub = Math.max(0, (new Date() - createdDate) / (1000 * 60 * 60 * 24 * 365));
    const accountAgeBonus = Math.min(yearsOnGitHub * 0.05 + 1, 1.5);

    const totalXP = Math.floor(baseXP * streakBonus * accountAgeBonus);
    const level = getLevel(totalXP);
    // Characters start at level one, including accounts below the first threshold.
    const levelStart = level === 1 ? 0 : xpForLevel(level);
    const xpIntoLevel = totalXP - levelStart;
    const xpForNextLevel = xpForLevel(level + 1) - levelStart;

    return {
        statSTR,
        statINT,
        statWIS,
        statAGI,
        statCHA,
        strRaw,
        uniqueLanguages,
        mergedPRs,
        totalPRs,
        totalOpenIssues,
        originalRepoCount: nonForkRepos.length,
        totalStars,
        followers,
        totalXP,
        level,
        xpIntoLevel,
        xpForNextLevel,
        yearsOnGitHub
    };
}
