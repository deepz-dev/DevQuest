/** Determine class and its dominant languages from non-fork repositories. */
export function determineClass(repos) {
    const nonForkRepos = repos.filter(r => !r.fork);
    
    if (nonForkRepos.length === 0) {
        return {
            className: "Fullstack Wanderer",
            classKey: "wanderer",
            accentColor: "var(--color-wanderer)",
            passiveBonus: "Walks all paths. Base stats balanced.",
            description: "Your record contains no original repositories to determine a specialty."
        };
    }

    const languageMap = nonForkRepos.reduce((acc, r) => {
        if (r.language) acc[r.language] = (acc[r.language] || 0) + 1;
        return acc;
    }, Object.create(null));

    const totalWithLang = Object.values(languageMap).reduce((a, b) => a + b, 0);
    
    if (totalWithLang === 0) {
         return {
            className: "Fullstack Wanderer",
            classKey: "wanderer",
            accentColor: "var(--color-wanderer)",
            passiveBonus: "Walks all paths.",
            description: "Your repositories don't have enough language data."
        };
    }

    const sortedLangs = Object.entries(languageMap).sort((a, b) => b[1] - a[1]);
    const dominantLanguage = sortedLangs[0][0];
    const dominantPct = sortedLangs[0][1] / totalWithLang;

    // Check Data Shaman first
    const hasDataKeyword = nonForkRepos.some(r => r.name.toLowerCase().includes('data') || r.name.toLowerCase().includes('ml'));
    if (dominantLanguage === 'Python' && dominantPct > 0.35 && hasDataKeyword) {
        return {
            className: "Data Shaman",
            classKey: "shaman",
            accentColor: "var(--color-shaman)",
            passiveBonus: "Harnesses raw data.",
            description: `Your dominant language is ${dominantLanguage} with focus on data — this makes you a Data Shaman.`,
            languageCount: totalWithLang,
            topLanguages: sortedLangs.slice(0, 3)
        };
    }

    // Systems Knight
    if (['Rust', 'C', 'C++'].includes(dominantLanguage) && dominantPct > 0.25) {
        return {
            className: "Systems Knight",
            classKey: "knight",
            accentColor: "var(--color-knight)",
            passiveBonus: "Commands the machine directly.",
            description: `Your dominant language is ${dominantLanguage} — this makes you a Systems Knight.`,
            languageCount: totalWithLang,
            topLanguages: sortedLangs.slice(0, 3)
        };
    }

    // DevOps Paladin
    if (['Shell', 'Makefile', 'Dockerfile', 'HCL'].includes(dominantLanguage)) {
        return {
            className: "DevOps Paladin",
            classKey: "paladin",
            accentColor: "var(--color-paladin)",
            passiveBonus: "Guards the infrastructure.",
            description: `Your dominant language is ${dominantLanguage} — this makes you a DevOps Paladin.`,
            languageCount: totalWithLang,
            topLanguages: sortedLangs.slice(0, 3)
        };
    }

    // Frontend Mage
    if (['JavaScript', 'TypeScript', 'CSS', 'HTML'].includes(dominantLanguage) && dominantPct > 0.40) {
        return {
            className: "Frontend Mage",
            classKey: "mage",
            accentColor: "var(--color-mage)",
            passiveBonus: "Spellcasting web interfaces.",
            description: `Your dominant language is ${dominantLanguage} — this makes you a Frontend Mage.`,
            languageCount: totalWithLang,
            topLanguages: sortedLangs.slice(0, 3)
        };
    }

    // Backend Warrior
    if (['Python', 'Go', 'Java', 'Ruby', 'C#', 'PHP'].includes(dominantLanguage) && dominantPct > 0.35) {
        return {
            className: "Backend Warrior",
            classKey: "warrior",
            accentColor: "var(--color-warrior)",
            passiveBonus: "Forged in the server fires.",
            description: `Your dominant language is ${dominantLanguage} — this makes you a Backend Warrior.`,
            languageCount: totalWithLang,
            topLanguages: sortedLangs.slice(0, 3)
        };
    }

    // Default
    return {
        className: "Fullstack Wanderer",
        classKey: "wanderer",
        accentColor: "var(--color-wanderer)",
        passiveBonus: "Walks all paths.",
        description: `Your languages are mixed, led by ${dominantLanguage} — this makes you a Fullstack Wanderer.`,
        languageCount: totalWithLang,
        topLanguages: sortedLangs.slice(0, 3)
    };
}
