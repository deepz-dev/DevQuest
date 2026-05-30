# DevQuest Documentation

Welcome to the DevQuest documentation. DevQuest has been restructured into a simplified, pure frontend single-page application.

## Core Documentation

- **[README](../README.md)** - Main project overview, features, and setup.
- **[ROADMAP](ROADMAP.md)** - Evolution and future plans for the platform.
- **[SETUP](SETUP.md)** - Guide for running the project locally.

## Architecture 

DevQuest operates completely client-side. There is no backend server or database. It uses vanilla JavaScript, CSS, and HTML. All data is fetched on-demand from the public GitHub REST API and processed in the browser.

### The 4 Pillars of Logic

1.  **Data Fetching (`githubApi.js`)**: Fetches user profile, repos, and recent public events (last 90 days).
2.  **XP Engine (`xpEngine.js`)**: Converts repo stats and events into RPG stats (STR, INT, WIS, AGI, CHA) and calculates Level / XP progression.
3.  **Class Engine (`classEngine.js`)**: Analyzes the distribution of languages across non-forked repos to determine the developer's class.
4.  **Avatar Gen (`avatarGen.js`)**: Generates a deterministic SVG avatar based on the hash of the username and class accent color.

### Removing Complexity

Prior versions of DevQuest included complex OAuth flows, MongoDB databases, and Socket.IO servers. This was removed in favor of an elegant, zero-dependency client-side architecture that leverages the GitHub public API. 
