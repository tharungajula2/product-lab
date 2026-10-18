import type { Lesson } from '../types';

export const portsLesson: Lesson = {
  district: 'ports',
  minutes: 6,
  verified: false,
  idea: 'A model on its own can only talk; tools are the sockets that let it act — an API call, a database query, a browser, a whole desktop — and MCP is the shared plug shape so one tool works with many assistants.',
  surface: `
## 1 — The sockets

| Socket | What the agent can do | Risk to watch |
|---|---|---|
| **Files and shell** | Read, edit, run commands | Deleting or overwriting the wrong thing |
| **API** | Call a service (send a message, fetch data) | Doing something outward-facing |
| **Database query** | Read your tables | Seeing data it should not |
| **Browser** | Open pages, read, click | Following instructions hidden in a page |
| **Computer use** | See the screen, move the mouse | Acting on anything visible |

## 2 — MCP, in one line

**MCP (Model Context Protocol)** is an open standard for connecting assistants to tools and data. A tool wrapped as an MCP server can be plugged into any assistant that speaks MCP, instead of being rebuilt for each. Think of it as a USB-C port for AI tools.

| Piece | Role |
|---|---|
| MCP server | Exposes tools (functions) and data from one system |
| MCP client | The assistant or harness that calls them |
| Tool definition | A name, a description and the inputs it takes. The model reads it to decide when to call |

## 3 — Choosing a socket

- **Smallest power that does the job.** Read-only before read-write.
- **Scoped.** One folder, one table, one account, not the whole machine.
- **Logged.** You can see every call afterwards.
`,
  deeper: `
## Why descriptions matter

The model picks a tool by reading its description, so a vague description means wrong or missed calls. A good one says what the tool does, when to use it and what it returns.

## Browser and computer use

These let an agent work with software that has no API, by looking at the screen. They are slower and less reliable than a proper API, and they are the most exposed to **prompt injection** (a web page telling the agent what to do). Use them where there is no better socket, and keep a person in the loop for anything that sends, buys or deletes.

## A rule for banks

Every connector is a data path. Before connecting, ask: what data flows through it, to whom, under which agreement, and where is it logged? If you cannot answer, do not connect it. The Gatehouse has the red lines.

> Names of products and connectors change quickly. As of Oct 2026 MCP is widely supported, but check each vendor's current documentation before relying on a specific connector.
`,
};
