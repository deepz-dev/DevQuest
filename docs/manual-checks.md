# DevQuest manual checks

From the project directory, run `python -m http.server 5500` and open [DevQuest locally](http://localhost:5500/). Localhost or HTTPS gives the browser access to the clipboard.

| Check | Action and expected result |
| --- | --- |
| Opening and ambience | Reload with motion enabled. Watch the rotating gate open, or select **Skip intro**. Move the pointer across the altar to bend the currents and shift the crystals. Pause and resume ambient motion from the header. |
| Personal palette | Compare two accounts of the same class. Their livery, embroidery, and card colors should differ. Reopen either link and verify its colors and stitch pattern match its PNG. |
| Valid profile | Choose **torvalds**. The loading messages crossfade, then the named cover appears. Unseal it and watch the character, class, bars, XP, and relics appear. Turn the page in both directions. |
| Audio | Enable sounds with the speaker in the header. Summon, unseal, and turn a page to hear distinct cues. Mute and repeat. The preference survives reload. |
| Score evidence | Inspect each attribute in **Stat guide**. In **XP ledger**, the four contributions add up to the total printed on the character sheet. Unknown PR outcomes leave Wisdom at 50. |
| Invalid username | Enter `bad--name` or `-octocat`. The field receives focus, explains the allowed format, and sends no GitHub requests. A well-formed name that GitHub returns as 404 shows **Profile not found** and a retry action. |
| Rate limit | Run the snippet below on the landing screen, then search for `rate-check`. The error gives a local retry time about ten minutes from now. Choose **Try another username** to return to the form. Reload to restore normal fetching. |
| Interrupted search | With network throttling on, search for a fresh name, immediately choose **Try another username**, and search for a different account. Only the second cover should appear. Also leave during the card reveal and unseal another character. Check its username, accent, bars, XP, relics, and first page. |
| Deep link and cache | Open [the octocat deep link](http://localhost:5500/?user=octocat). Once it loads, reload in the same tab with the Network panel open. The cover reappears without new GitHub API requests. Try Back and Forward after searching for another name. |
| Share and export | Unseal a grimoire, click **Copy link**, and paste the URL into a new tab. Export each grimoire page as a PNG. Compare its avatar, accent, bars, values, and visible page with the browser. The image measures twice the rounded-up card dimensions in CSS pixels. |
| Mobile and keyboard | At 320×568, 360×640, 667×375, 768×800, and 1536×750, use the form, unseal the book, turn a page, and export. Visit every page with the arrows and page selector. Check that the window fits in both directions and all navigation is reachable. Tab through the controls and attributes to see focus rings and raw stat tooltips. |
| Reduced motion | In DevTools’ Rendering panel, emulate `prefers-reduced-motion: reduce`. Search and unseal. The final card should appear immediately after data arrives. Also toggle the preference during a reveal and verify the final values. |
| Offline and sparse profiles | Load the app, switch DevTools Network to Offline, and search for an uncached name. Check the connection message, then try a previously cached name. An account with neither repositories nor events shows the empty-state action. A fork-only account still opens a Wanderer card with numeric stats. |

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
