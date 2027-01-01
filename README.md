# DevQuest 🗡️

> **Turn your GitHub account into an RPG character.**  
> Every commit earns XP. Your language stack defines your class. Build your legend.

![Six block-built heroes around a campfire at night, camped on a GitHub contribution graph](styles/quest-preview.png)

---

## What Is DevQuest?

DevQuest is a single-page web application that gamifies your GitHub activity.
Enter a GitHub username at the campfire and one of six heroes steps forward, dressed for that account. The hero takes you to its own realm, where a character sheet shows the level, class and stats, with the evidence behind each number. All processed locally in your browser.

---

## Features ✅

| Feature | Status |
|---|---|
| Single Page Vanilla JS App | ✅ Done |
| Real-time GitHub API Fetching | ✅ Done |
| Local XP & Leveling Engine | ✅ Done |
| Dynamic Class Determination | ✅ Done |
| Six Voxel Heroes, Each With Its Own Realm | ✅ Done |
| Look Editor With Shareable Looks | ✅ Done |
| PNG Card Export | ✅ Done |
| Shareable URL via `?user=` | ✅ Done |

---

## Project Structure

```
DevQuest/
├── index.html                  # Landing, loading, error and character sheet
├── styles/
│   ├── variables.css           # Design tokens, with a palette for each realm
│   ├── layout.css              # Core page structure and breakpoints
│   ├── components.css          # Buttons, meters, sheet pages and dialogs
│   └── animations.css          # Keyframes and reduced motion
└── scripts/
    ├── main.js                 # Orchestrator: search, reveal, history and controls
    ├── githubApi.js            # GitHub REST API interactions
    ├── xpEngine.js             # Stat calculations and leveling curve
    ├── classEngine.js          # RPG class logic based on repo languages
    ├── activity.js             # Seven-week calendar and recent quests
    ├── looks.js                # Class texts and look codes
    ├── sheet.js                # Character sheet and look editor
    ├── cardExport.js           # Share card, drawn on a canvas
    ├── soundscape.js           # Synthesized sound
    ├── world.js                # Directs the heroes and the camera
    ├── heroes.js               # The six heroes, sculpted block by block
    ├── realms.js               # The campfire and the six realms
    ├── voxel.js                # Block sculpting and meshing
    ├── stage.js                # WebGL2 renderer
    ├── shaders.js              # Shader programs for the renderer
    ├── sketch.js               # Plain-canvas renderer for browsers without WebGL2
    └── torvalds-snapshot.json  # Example profile for when GitHub can't be reached
```

There are no image or model files behind the scene. Every hero, realm and piece of gear is built from blocks in `heroes.js` and `realms.js`.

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

| Class | Leading language | Gear | Signature move |
|---|---|---|---|
| 🧙 Frontend Mage | JavaScript, TypeScript, CSS or HTML, over 40% | Cursor staff, floating panes | Hot reload |
| ⚔️ Backend Warrior | Python, Go, Java, Ruby, C# or PHP, over 35% | Blade server, forge gauntlet | Force push |
| 🔮 Data Shaman | Python, over 35%, plus a repository with "data" or "ml" in its name | Abacus staff, decision-tree antlers | Train the model |
| 🛡️ Systems Knight | Rust, C or C++, over 25% | Processor shield, trace sword | Overclock |
| ☁️ DevOps Paladin | Shell, Makefile, Dockerfile or HCL | Container hammer, pipeline halo | Ship it |
| 🗺️ Fullstack Wanderer | Anything else | Full-stack pack, trail lantern | Context switch |

Percentages count original repositories that list a main language.

---

## Looks

A username always starts with the same look. **Change look** on the character sheet offers the others, and a changed look travels in the address as `look` and four digits, such as `?user=torvalds&look=2112`.

| Digit | Sets | Values |
|---|---|---|
| First | Skin tone | 0 to 5 |
| Second | Hair color | 0 to 7 |
| Third | Style | 0 to 2, different for each class |
| Fourth | Dye | 0 to 3, different for each class |

Armor trim follows the level: iron at first, bronze from level 5, silver from 10 and gold from 15.

---

## XP Formula

XP uses the sampled original repositories, public events and follower count. The **XP** page of the character sheet shows the contribution of each category.

| Category | Calculation |
| --- | --- |
| Building | 24 × original projects (up to 100) + 12 × pushes |
| Teamwork | 55 × confirmed merges + 22 × reviews + 18 × closed issues |
| Exploration | 35 × distinct public workdays in the last 30 UTC dates + 30 × primary languages |
| Renown | Round 240 × ln(1 + original-project stars + 2 × original-project forks + followers) |

Level one starts at zero. Subsequent level thresholds use `floor(100 × level^1.5)`, up to level 100. Each attribute on the **Stats** page opens to explain its score, using the current character’s evidence. The GitHub endpoints provide up to 100 repos and 100 recent events, so a later lookup may yield a different snapshot.

---

## License
MIT — build your legend freely.
