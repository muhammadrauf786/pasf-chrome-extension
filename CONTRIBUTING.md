# Contributing

Thanks for your interest in the pasf-chrome-extension worker.

## Setup

- Load the folder as an unpacked Manifest V3 extension with developer mode on
- Companion backend on localhost port 5002, or stub the Chrome APIs in tests
- Invented keywords and stubbed pages in tests, no real automated searching in CI
- Never commit real collected keywords, logs or tab identifiers

## Pull requests

- Explain what changed and how it was tested
- Cover empty extraction, backend error answers, blocking rule scope and sender tab checks
- Keep honest limits explicit, especially anything that can silently lose data
