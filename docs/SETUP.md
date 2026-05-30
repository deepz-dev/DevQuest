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
2. Click **Begin Quest**.
3. Watch the loading sequence as it fetches public data from the GitHub API.
4. View the generated character card, stats, and class origin!
5. Try clicking **Copy Link** to share the result, or **Export PNG** to save the card.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Quest Failed: "Username not found" | Double check the spelling of the GitHub username. |
| Rate Limit Reached | Unauthenticated GitHub API requests are limited to 60 per hour. Wait a bit, or connect from a different IP address. |
| Avatars aren't rendering on Export PNG | The SVG relies on `html2canvas`. In some browsers, nested SVGs can fail to render. We use inline SVGs which should be highly compatible. |
