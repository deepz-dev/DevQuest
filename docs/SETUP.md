# DevQuest — First Run Guide

## Prerequisites

- [x] A modern web browser (Chrome, Firefox, Safari, Edge)
- [x] An active internet connection (to fetch from GitHub API)

---

## Step 1 — Start the application

DevQuest is a 100% client-side application. There is no build step, no database, and no Node.js backend. 

You can run it using any simple local HTTP server.

**Option 1: VS Code (Recommended)**
1. Open the project folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click on `index.html` and select **Open with Live Server**.

**Option 2: Using Node (npx)**
If you have Node.js installed, open a terminal in the project root and run:
```powershell
npx serve .
```
Then visit `http://localhost:3000` (or whatever port `serve` assigns).

**Option 3: Using Python**
If you have Python installed, open a terminal in the project root and run:
```powershell
python -m http.server 5500
```
Then visit `http://localhost:5500`.

---

## Step 2 — Test the Flow

1. On the landing screen, enter a GitHub username (e.g., `torvalds`).
2. Click **Find my hero**.
3. Watch three squares fill as the profile, repositories and recent activity arrive from the GitHub API.
4. Meet the hero in its realm and read the character sheet beside it. Drag the hero to look around.
5. Try clicking **Copy link** to share the result, or **Make a card** to save it as a PNG.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Nobody here by that name." | Double check the spelling of the GitHub username. |
| "GitHub needs a breather." | Unauthenticated GitHub API requests are limited to 60 per hour. Wait a bit, or connect from a different IP address. |
| The scene looks flat and nothing moves | The browser has no WebGL2, so DevQuest draws a still version instead. Turn on hardware acceleration in the browser's settings. |
| Old colors or layout after an update | Reload with **Ctrl+F5** (**Cmd+Shift+R** on a Mac) to replace cached files. |
