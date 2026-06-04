# Reflex

Reflex is an open-source self-evolving AI workspace. It helps users manage projects, notes, tasks, decisions, and chats, then turns repeated friction into human-approved improvements.

Production: https://reflex.morning-ledger.workers.dev

## What Reflex Does

- Stores projects, notes, tasks, decisions, chat history, feedback, and improvement logs in the browser.
- Sends only the selected project context to the Cloudflare Worker when the user asks for AI help.
- Uses Workers AI by default, with no paid API key required by the maintainer.
- Logs friction locally when users mark an answer as weak.
- Generates an Improvement Inbox from project content and friction logs.
- Applies approved improvements to rules, workflows, tasks, or notes.
- Keeps user approval in the loop. Reflex does not silently rewrite itself.

## Why It Is Self-Evolving

Reflex follows a controlled loop:

```text
Use the workspace
-> collect local feedback and friction
-> ask AI for improvement proposals
-> review suggestions
-> approve useful changes
-> workspace rules/workflows improve
```

## Free/Open-Source Stack

- Cloudflare Workers
- Cloudflare Workers AI
- Cloudflare D1 for anonymous AI rate limiting only
- Browser local storage for workspace data
- Plain HTML, CSS, and JavaScript
- Node test runner

## Local Development

```powershell
npm install
npm test
npm run db:remote
npm run deploy
```

## Privacy

Reflex is local-first. Project data is stored in the browser. The backend does not persist notes, tasks, chats, or decisions. It stores only anonymous AI usage counters for free-tier protection.

Do not commit `.dev.vars`, `.env`, local databases, logs, or secrets.

## Disclaimer

Reflex is an experimental AI workspace. AI-generated suggestions can be wrong; users should review all proposed changes before applying them.
