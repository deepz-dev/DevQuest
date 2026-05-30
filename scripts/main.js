import { fetchUser, fetchRepos, fetchEvents, RateLimitError, UserNotFoundError } from './githubApi.js';
import { calculateStats } from './xpEngine.js';
import { determineClass } from './classEngine.js';
import { generateAvatar } from './avatarGen.js';
import { showScreen, showLoadingMessage, showError, renderCard, renderStats } from './renderer.js';

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('username-form');
    const input = document.getElementById('username-input');
    const beginBtn = document.getElementById('begin-btn');
    const retryBtn = document.getElementById('retry-btn');
    const backBtn = document.getElementById('back-btn');
    const shareBtn = document.getElementById('share-btn');
    const exportBtn = document.getElementById('export-btn');

    input.addEventListener('input', () => {
        if (input.value.trim().length === 0) {
            beginBtn.disabled = true;
            beginBtn.textContent = 'Name Required';
        } else {
            beginBtn.disabled = false;
            beginBtn.textContent = 'Conjure Spell';
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = input.value.trim();
        if (username) {
            updateUrlParam(username);
            await runQuest(username);
        }
    });

    retryBtn.addEventListener('click', () => {
        showScreen('landing');
        input.value = '';
        beginBtn.disabled = true;
    });

    backBtn.addEventListener('click', () => {
        showScreen('landing');
        updateUrlParam(null);
        document.documentElement.style.setProperty('--class-color', 'var(--color-primary)');
        document.documentElement.style.setProperty('--class-color-glow', 'var(--color-primary-glow)');
    });

    shareBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(window.location.href);
        const originalText = shareBtn.textContent;
        shareBtn.textContent = 'Seal Copied!';
        setTimeout(() => shareBtn.textContent = originalText, 2000);
    });

    exportBtn.addEventListener('click', () => {
        const card = document.getElementById('character-card');
        html2canvas(card, { scale: 2, backgroundColor: '#050508' }).then(canvas => {
            canvas.toBlob(blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `devquest-${input.value.trim()}.png`;
                a.click();
                URL.revokeObjectURL(url);
            });
        });
    });

    // Check URL Param
    const urlParams = new URLSearchParams(window.location.search);
    const userParam = urlParams.get('user');
    if (userParam) {
        input.value = userParam;
        beginBtn.disabled = false;
        runQuest(userParam);
    }
});

function updateUrlParam(username) {
    const url = new URL(window.location);
    if (username) {
        url.searchParams.set('user', username);
    } else {
        url.searchParams.delete('user');
    }
    window.history.pushState({}, '', url);
}

async function runQuest(username) {
    showScreen('loading');
    
    // Cosmetic sequence
    const messages = [
        "Gathering arcane essence from the archives...",
        "Deciphering magical incantations...",
        "Forging your lineage...",
        "Conjuring your true form..."
    ];
    
    let msgIdx = 0;
    const msgInterval = setInterval(() => {
        msgIdx = (msgIdx + 1) % messages.length;
        showLoadingMessage(messages[msgIdx]);
    }, 800);

    try {
        // Run fetches in parallel where possible
        const [userData, reposData, eventsData] = await Promise.all([
            fetchUser(username),
            fetchRepos(username),
            fetchEvents(username)
        ]);

        clearInterval(msgInterval);
        
        const stats = calculateStats(userData, reposData, eventsData);
        const classInfo = determineClass(reposData);
        const avatarSvg = generateAvatar(username, classInfo);

        // Reset DOM state before re-rendering
        document.getElementById('character-card').classList.remove('anim-slide-up');
        document.getElementById('xp-bar-fill').style.width = '0%';
        document.querySelectorAll('.stat-fill').forEach(f => f.style.width = '0%');

        renderCard(userData, classInfo, stats, avatarSvg);
        renderStats(stats, classInfo, userData);

        showScreen('card-screen');

    } catch (err) {
        clearInterval(msgInterval);
        if (err instanceof UserNotFoundError) {
            showError("Soul Not Found", `The mystical winds hold no record of: ${username}`);
        } else if (err instanceof RateLimitError) {
            showError("Magic Exhausted", "The GitHub API limits have been reached. Please try again later.");
        } else {
            showError("Summoning Failed", err.message || "An unknown dark magic occurred.");
        }
    }
}
