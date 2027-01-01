# DevQuest manual checks

From the project directory, run `python -m http.server 5500` and open [DevQuest locally](http://localhost:5500/). Localhost or HTTPS gives the browser access to the clipboard.

| Check | Action and expected result |
| --- | --- |
| Opening | Reload the landing page with motion enabled. The heroes appear as silhouettes, then the fire lights. Point at a hero, or tap one on a phone: it steps forward, shows its languages and plays its signature move on a click. Typing in the field sends sparks out of the fire. |
| Valid profile | Choose **torvalds**. Three squares fill as the requests finish and the knight steps up to the fire with its class and level. Blocks then cover the screen and uncover its realm. Any key or click during the reveal skips ahead. |
| Realm | Drag to turn the hero, and let go while moving to keep it spinning. Click the hero, or its signature move, to see the move. The blocks along the edge of the sheet show the same seven weeks as the **Activity** page. |
| Looks | Choose **Change look** and try each dye, style, skin tone and hair color. The hero, realm and sheet follow, and `look` appears in the address. The copied link opens with the same look in a private window. **Use original** removes it again. |
| Score evidence | Open each attribute on the **Stats** page. On the **XP** page, the four contributions add up to the total at the top. Unknown PR outcomes leave Wisdom at 50. |
| Invalid username | Enter `bad--name` or `-octocat`. The field keeps the focus, explains the allowed format, and sends no GitHub requests. A well-formed name that GitHub returns as 404 shows **Nobody here by that name.** and the heroes shake their heads. |
| Rate limit | Run the first snippet below on the landing screen, then search for `rate-check`. **GitHub needs a breather.** appears with a local retry time about ten minutes from now. Reload to restore normal fetching. |
| Interrupted search | With network throttling on, search for a fresh name, choose **Cancel**, and search for a different account. Only the second hero should arrive. Also press Back during a reveal: the campfire returns and no sheet opens. |
| Deep link and cache | Open [the octocat deep link](http://localhost:5500/?user=octocat). Once it loads, reload in the same tab with the Network panel open. The realm opens directly, without new GitHub API requests. Try Back and Forward after searching for another name. |
| Share and card | Choose **Copy link** and paste the URL into a new tab. Choose **Make a card** and compare the hero, level and scores with the sheet. The PNG measures 1080×1350 pixels. Press Back while the card is open: it closes with the sheet. |
| Sizes and keyboard | At 320×568, 360×640, 375×812, 667×375, 768×800 and 1536×750, use the form, open every page of the sheet, change the look and make a card. Nothing is cut off, and the tabs and buttons stay in reach. Tab through the controls to see focus rings. The left and right arrow keys turn the hero and switch between the sheet’s pages. On the landing page, also try 660×900 and 1280×480: the ground reaches every edge of the window. |
| Reduced motion | In DevTools’ Rendering panel, emulate `prefers-reduced-motion: reduce`. The scene holds still and the sheet opens as soon as the data arrives. Also turn the setting on during a reveal. The pause button in the header does the same, and survives a reload. |
| Sound | Turn on sound with the speaker in the header. The fire crackles at the camp, each realm has its own background, and each signature move its own sound. The preference survives a reload. |
| Offline and sparse profiles | Load the app, switch DevTools Network to Offline, and search for an uncached name. **The fire went out.** appears, while a name loaded earlier in the tab still opens. An account with neither repositories nor events shows **No quests yet.** A fork-only account still opens a Wanderer with numeric stats. |
| Without WebGL2 | Start Chrome with `--disable-3d-apis`. The scene is drawn flat and still, and the search, sheet, look editor and card all work. |
| Graphics reset | Run the second snippet below at the campfire and in a realm. The scene comes back after a second. |

### Simulate GitHub’s rate limit

This temporary override handles only requests for the test username in the current tab.

```js
const originalFetch = window.fetch.bind(window);
window.fetch = (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin === 'https://api.github.com' && /^\/users\/rate-check(?:\/|$)/.test(url.pathname)) {
        return Promise.resolve(new Response(null, {
            status: 403,
            headers: { 'X-RateLimit-Reset': String(Math.floor(Date.now() / 1000) + 600) }
        }));
    }
    return originalFetch(input, options);
};
```

### Simulate a graphics reset

Laptops do this when they wake up or switch graphics cards.

```js
const loss = document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context');
loss.loseContext();
setTimeout(() => loss.restoreContext(), 1000);
```
