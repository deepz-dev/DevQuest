const DAY = 86_400_000;

const labels = {
    PushEvent: 'Pushed code', IssueCommentEvent: 'Commented on an issue', PullRequestReviewEvent: 'Reviewed a pull request',
    PullRequestReviewCommentEvent: 'Commented on a review', DeleteEvent: 'Deleted a branch or tag', ForkEvent: 'Forked a repository',
    WatchEvent: 'Starred a repository', ReleaseEvent: 'Published a release', PublicEvent: 'Made a repository public',
    MemberEvent: 'Added a collaborator', GollumEvent: 'Edited a wiki', CommitCommentEvent: 'Commented on a commit'
};
const actions = { opened: 'Opened', closed: 'Closed', reopened: 'Reopened', merged: 'Merged' };

function describe({ type, payload = {} }) {
    if (type === 'PullRequestEvent') {
        const merged = payload.action === 'merged' || (payload.action === 'closed' && (payload.pull_request?.merged || payload.pull_request?.merged_at));
        return (merged ? 'Merged' : actions[payload.action] || 'Updated') + ' a pull request';
    }
    if (type === 'IssuesEvent') return (actions[payload.action] || 'Updated') + ' an issue';
    if (type === 'CreateEvent') return 'Created a ' + ({ repository: 'repository', branch: 'branch', tag: 'tag' }[payload.ref_type] || 'branch or tag');
    return labels[type] || type.replace(/Event$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
}

/** Arrange public events as seven weeks of days, the way GitHub's own graph does: columns of Sunday to Saturday. */
export function calendar(events, now = Date.now()) {
    const today = Math.floor(now / DAY), first = today - new Date(today * DAY).getUTCDay() - 42, counts = new Map();
    for (const event of events) {
        const day = Math.floor(Date.parse(event.created_at) / DAY);
        counts.set(day, (counts.get(day) || 0) + 1);
    }
    return Array.from({ length: 49 }, (_, i) => {
        const day = first + i, count = counts.get(day) || 0;
        return { date: new Date(day * DAY), count, later: day > today, level: count > 6 ? 4 : count > 3 ? 3 : count > 1 ? 2 : count };
    });
}

/** The longest unbroken run of days with activity in the calendar. */
export function longestRun(days) {
    let best = 0, run = 0;
    for (const { count } of days) { run = count ? run + 1 : 0; best = Math.max(best, run); }
    return best;
}

/** Recent events, newest first, with repeats on the same day and repository folded together. */
export function recent(events, limit = 12) {
    const entries = new Map();
    // GitHub does not always list events in order.
    for (const event of [...events].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
        const what = describe(event), where = event.repo?.name || '', day = event.created_at.slice(0, 10);
        const key = [day, what, where].join(), entry = entries.get(key);
        if (entry) entry.times++;
        else entries.set(key, { what, where, day, times: 1 });
    }
    return [...entries.values()].slice(0, limit);
}
