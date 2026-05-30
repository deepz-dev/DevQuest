export function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    
    const target = document.getElementById(id);
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('active');
    }
}

export function showLoadingMessage(msg) {
    const el = document.getElementById('loading-message');
    if (el) el.textContent = msg;
}

export function showError(title, desc) {
    document.getElementById('error-title').textContent = title;
    document.getElementById('error-desc').textContent = desc;
    showScreen('error');
}

export function renderCard(userData, classInfo, stats, avatarSvg) {
    // Left column
    document.getElementById('avatar-container').innerHTML = avatarSvg;
    
    // Fix XP Overflow Bug
    let levelText = stats.level;
    let xpText = `${stats.xpIntoLevel.toLocaleString()} / ${stats.xpForNextLevel.toLocaleString()} XP`;
    let xpPercent = Math.min(100, (stats.xpIntoLevel / stats.xpForNextLevel) * 100);
    
    if (stats.level >= 100) {
        levelText = "MAX";
        xpText = "MAXIMUM POWER REACHED";
        xpPercent = 100;
    }
    
    document.getElementById('level-display').textContent = `Lv. ${levelText}`;
    document.getElementById('xp-text').textContent = xpText;
    document.getElementById('fingerprint').textContent = `Soul #${userData.login.substring(0, 4).toLowerCase()}`;
    
    // Right column
    document.getElementById('card-name').textContent = userData.login;
    document.getElementById('class-badge').textContent = classInfo.className;
    
    // Apply dynamic gothic CSS variables
    const root = document.documentElement;
    root.style.setProperty('--class-color', classInfo.accentColor);
    
    // Calculate a glowing rgba version of the accent color
    const hex = classInfo.accentColor.replace('#', '');
    if (hex.length === 6) {
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        root.style.setProperty('--class-color-glow', `rgba(${r}, ${g}, ${b}, 0.3)`);
    }

    // Trigger animations via setTimeout to allow DOM update
    setTimeout(() => {
        document.getElementById('xp-bar-fill').style.width = `${xpPercent}%`;
        
        document.getElementById('stat-str').style.width = `${stats.statSTR}%`;
        document.getElementById('stat-int').style.width = `${stats.statINT}%`;
        document.getElementById('stat-wis').style.width = `${stats.statWIS}%`;
        document.getElementById('stat-agi').style.width = `${stats.statAGI}%`;
        document.getElementById('stat-cha').style.width = `${stats.statCHA}%`;

        // Make the base SVG visible, then animate inner layers
        const svgElement = document.querySelector('#avatar-container svg');
        if (svgElement) svgElement.style.opacity = '1';

        const svgLayers = document.querySelectorAll('#avatar-container svg g');
        svgLayers.forEach((layer) => {
            // Let the CSS transition-delay handle the stagger
            layer.style.opacity = '1';
            layer.style.transform = 'translateY(0)';
        });
    }, 100);
    
    // Animation handled by the grimoire is-closed / is-flipped state in HTML script
}

export function renderStats(stats, classInfo, userData) {
    // Attributes
    document.getElementById('desc-str').textContent = `${stats.strRaw} commits forged in the last 90 days`;
    document.getElementById('desc-int').textContent = `Mastered ${stats.uniqueLanguages} incantations across your repos`;
    document.getElementById('desc-wis').textContent = `${stats.statWIS.toFixed(1)}% of your rituals (PRs) successfully merged`;
    document.getElementById('desc-agi').textContent = `Carrying a burden of ${(stats.totalOpenIssues / Math.max(1, stats.totalPRs)).toFixed(1)} open curses`;
    document.getElementById('desc-cha').textContent = `Collected ${stats.totalStars} stars from fellow travelers`;

    // Lineage
    document.getElementById('origin-desc').textContent = classInfo.description;
    document.getElementById('passive-bonus').textContent = `Passive Bonus: ${classInfo.passiveBonus}`;
    
    let topLangsHtml = '';
    if (classInfo.topLanguages) {
        topLangsHtml = classInfo.topLanguages.map(l => `<span class="lang-tag">${l[0]} (${l[1]})</span>`).join('');
    }
    document.getElementById('top-languages').innerHTML = topLangsHtml;

    // Profile Stats
    document.getElementById('val-followers').textContent = stats.followers;
    document.getElementById('val-repos').textContent = userData.public_repos;
    document.getElementById('val-age').textContent = stats.yearsOnGitHub.toFixed(1) + ' yrs';

    // Recent Manifestations (Activity)
    const manifestationsEl = document.getElementById('recent-manifestations');
    if (manifestationsEl && userData.repos) {
        // Take top 3 recent repos
        const latestRepos = userData.repos.slice(0, 3);
        manifestationsEl.innerHTML = latestRepos.map(repo => `
            <div class="pg-activity-item">
                Manifested <strong>${repo.name}</strong> — A vessel of ${repo.language || 'Arcane'} magic.
            </div>
        `).join('');
    } else if (manifestationsEl) {
        manifestationsEl.innerHTML = '<div class="pg-activity-item">No recent manifestations found in the archives.</div>';
    }

    // Soul Echo (Dynamic Bio)
    const classVerb = classInfo.className.includes('Mage') ? 'weaving' : 'forging';
    const soulEcho = `A soul committed to ${classVerb} ${classInfo.accentColor === '#8b5cf6' ? 'arcane' : 'powerful'} logic through ${userData.public_repos} grimoires. Your essence is deeply intertwined with ${classInfo.topLanguages ? classInfo.topLanguages[0][0] : 'the void'}.`;
    
    // Add a soul echo section if it exists
    const echoEl = document.getElementById('soul-echo');
    if (echoEl) echoEl.textContent = soulEcho;
}
