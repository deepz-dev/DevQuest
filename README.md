# DevQuest 🗡️

> **Turn your GitHub account into an RPG character.**  
> Every commit earns XP. Your language stack defines your class. Build your legend.

---

## What Is DevQuest?

DevQuest is a single-page web application that gamifies your GitHub activity.
Simply enter a GitHub username, and your coding history is fetched and transformed into a fully playable character — complete with levels, classes, stats, and a personalized avatar. All processed locally in your browser.

---

## Features ✅

| Feature | Status |
|---|---|
| Single Page Vanilla JS App | ✅ Done |
| Real-time GitHub API Fetching | ✅ Done |
| Local XP & Leveling Engine | ✅ Done |
| Dynamic Class Determination | ✅ Done |
| Procedural SVG Avatar Generation | ✅ Done |
| PNG Card Export | ✅ Done |
| Shareable URL via `?user=` | ✅ Done |

---

## Project Structure

```
DevQuest/
├── index.html              # Landing, Loading, and Card UI
├── styles/
│   ├── variables.css       # Design tokens & color palette
│   ├── layout.css          # Core page structure
│   ├── components.css      # Reusable visual components
│   └── animations.css      # Keyframes and transitions
└── scripts/
    ├── main.js             # Orchestrator & UI Event Listeners
    ├── githubApi.js        # GitHub REST API interactions
    ├── xpEngine.js         # Stat calculations and leveling curve
    ├── classEngine.js      # RPG Class logic based on repo languages
    ├── avatarGen.js        # DJB2 hash-based procedural SVG avatar
    └── renderer.js         # DOM updates and transitions
```

---

## Quick Start

No build step required. Just open with any local server:

```bash
# Option 1 — VS Code Live Server (recommended)
# Right-click index.html → Open with Live Server

# Option 2 — npx
npx serve .

# Option 3 — Python
python -m http.server 5500
```

Then visit `http://localhost:5500`.

---

## Classes

| Class | Trigger | Bonus |
|---|---|---|
| 🧙 Frontend Mage | JS/CSS/HTML > 40% | Spellcasting web interfaces. |
| ⚔️ Backend Warrior | Python/Go/Java > 35% | Forged in the server fires. |
| 🔮 Data Shaman | Python + Data Repos | Harnesses raw data. |
| 🛡️ Systems Knight | Rust/C++/C > 25% | Commands the machine directly. |
| ☁️ DevOps Paladin | YAML/Shell/Dockerfile | Guards the infrastructure. |
| 🗺️ Fullstack Wanderer | Mixed Languages | Walks all paths. |

---

## XP Formula

XP uses the sampled original repositories, public events and follower count. The character sheet shows the contribution of each category.

| Category | Calculation |
| --- | --- |
| Building | 24 × original projects (up to 100) + 12 × pushes |
| Teamwork | 55 × confirmed merges + 22 × reviews + 18 × closed issues |
| Exploration | 35 × distinct public workdays in the last 30 UTC dates + 30 × primary languages |
| Renown | Round 240 × ln(1 + original-project stars + 2 × original-project forks + followers) |

Level one starts at zero. Subsequent level thresholds use `floor(100 × level^1.5)`, up to level 100. The **Stat guide** explains the five attributes using the current character’s evidence. The GitHub endpoints provide up to 100 repos and 100 recent events, so a later lookup may yield a different snapshot.

---

## License
MIT — build your legend freely.
