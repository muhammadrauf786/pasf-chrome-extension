# pasf-chrome-extension: People Also Search For Worker, Honest Limits

A Manifest V3 Chrome extension worker for keyword research. A local backend hands it one keyword at a time, it opens a background Google search tab, extracts People Also Search For, People Also Ask and AI Overview text, posts the result back to the backend, closes the tab and asks for the next keyword. It is one half of a two part system: without the backend running on localhost port 5002 it polls forever in silence. There is no copy button and no clipboard code, despite the manifest description.

Write-up with honest limits: https://muhammadrauf.com/pasf-chrome-extension-people-also-search-for/

## Honest scope

- Credit: persistent worker identity in local storage, five second polling with countdowns, a dynamic toolbar icon showing polling, cooldown and active states, a sixty second watchdog alarm, safely encoded search addresses, one extraction retry when the content script is not listening yet, and layered selectors for three search features.
- Empty extraction is saved as success. A page where nothing matched produces three empty collections that are posted and celebrated exactly like a rich result, verified. There is no captcha or consent detection.
- A backend error answer still produces a success response to the page, verified, because neither the HTTP status nor the status field in the answer is checked. The tab closes and the keyword is treated as done with nothing stored.
- A malformed payload crashes the message handler with no reply, verified, leaving the job to die by watchdog with no failure reported to the backend.
- Resource blocking uses a wildcard rule matching every address, verified, so while a job runs, images, stylesheets, fonts and media are blocked across the whole browser, not only in the research tab. Closing the research tab by hand does not end the job; blocking stays on until the watchdog fires.
- The popup page and script exist but the manifest never registers them, so clicking the toolbar icon opens nothing. The scripting permission is requested and never used. The search locale is hardcoded to British English for every market, verified, and only the main Google domain search path is matched.
- The status widget appears on your own manual Google searches too, with no close control, and the query is interpolated into widget markup without escaping, verified. Save and completion messages are accepted without checking which tab sent them, verified.
- A committed system log contains real collected keywords with timestamps and tab identifiers. Remove it, and never commit research data. The log also shows a sustained pace of one automated search every five to seven seconds with no cap, jitter or backoff.

## Installation

```bash
git clone https://github.com/muhammadrauf786/pasf-chrome-extension.git
cd pasf-chrome-extension
```

Load the folder as an unpacked extension with developer mode on. Start the companion backend on localhost port 5002 first, or the worker polls silently forever. Only use it for authorised research and respect the search provider terms; automated searching from a logged in profile can trigger consent walls, captchas and account challenges, none of which this code detects.

## Testing

Checked 28 December 2026. The three JavaScript files pass a syntax check and the manifest is valid JSON. There is no test suite and no package file. Behaviour was exercised with Chrome APIs stubbed and invented data: the polling address with worker identity, the background search tab with hardcoded British English locale and safely encoded keyword, the wildcard resource blocking rule, empty extraction saved, a backend error answer still producing success, a malformed payload crashing with no reply, a completion message from an unrelated tab accepted, and the widget inserting the query unescaped. No real Google search, backend or keyword list was touched.

## Build order

1. Check HTTP status and the backend status field. Never report success or close the tab as done on an error.
2. Treat empty extraction as its own outcome, detect consent and captcha pages, and flag or retry the keyword.
3. Scope resource blocking to Google search addresses or remove it. Add a tab removal listener.
4. Persist job state so a service worker restart resumes or cleanly abandons the job.
5. Register the popup, add icons, show a backend unreachable state, and add options for backend address, locale and pacing.
6. Remove the unused scripting permission and record the locale with every saved result.
7. Escape the widget query, add a hide control, and show the widget only in research tabs.
8. Verify the sender tab on save and completion messages.
9. Report per feature counts with every save so selector rot is visible early.
10. Remove the committed log, ignore text logs, add pacing controls and tests with stubbed Chrome APIs.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Keep honest limits explicit in any change, and never commit real collected keywords, logs or tab identifiers.

## License

MIT, see [LICENSE](LICENSE). The existing licence holder line is unchanged.
