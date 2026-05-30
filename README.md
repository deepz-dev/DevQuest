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

XP is derived purely from your recent public activity:
- Base XP from PushEvents, Merged PRs, Closed Issues, Stars, Forks, and Followers.
- Multipliers for Contribution Streak and Account Age.
- The Leveling Curve is exponential: `XP = Math.floor(100 * Math.pow(Level, 1.5))`

---

## License
MIT — build your legend freely.
