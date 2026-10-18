import type { Lesson } from '../types';

export const dockLesson: Lesson = {
  district: 'dock',
  minutes: 6,
  verified: false,
  idea: 'Shipping is a chain you can undo at every link: Git keeps every version, a pull request puts a human between the change and the world, CI re-runs the checks, and a deploy that goes wrong is rolled back in a click.',
  surface: `
## 1 — The chain

| Link | What it does | Why it is safe |
|---|---|---|
| **Git** | Records every change as a commit | You can go back to any version |
| **Branch** | A private copy to work on | Main stays untouched |
| **Pull request** | Proposes the change for review | A person reads it before it lands |
| **CI** (continuous integration) | Runs tests and checks on every push | Red means stop |
| **Deploy** | Puts the new version live (for example on Vercel) | Each deploy is kept |
| **Rollback** | Points the live site back at the last good deploy | Minutes, not days |

## 2 — A change, end to end

1. Work on a branch.
2. Commit with a message that says what and why.
3. Push; CI runs.
4. Review the diff, then merge.
5. The host builds and deploys.
6. Check the live site. If wrong, roll back first, fix second.

## 3 — Habits that save you

- **Small changes.** Easy to review, easy to undo.
- **Never force-push** a shared branch or rewrite history others rely on.
- **Tag releases** so you can name the last good state.
- **Let the agent commit; you push** until you trust the checks.
`,
  deeper: `
## What to ask an agent never to do

| Action | Why |
|---|---|
| Force-push or rewrite history | Destroys others' work |
| Delete branches or files not on the task | Hard to notice, hard to recover |
| Skip hooks or checks to get green | Hides the very thing CI exists to catch |
| Touch deploy settings or secrets | Out of scope; ask a person |

## Preview before production

Most hosts build every branch to a private preview address. Look at it before merging. It is the cheapest test there is.

## Rollback beats hot-fix

When the live site is broken, restore the last good version first, then investigate with calm. A fast rollback turns an outage into an inconvenience.

## In a bank

Change management exists for exactly this: who approved, what changed, when, and how it was reversed. Your pipeline's history can be that record if you keep commit messages honest.
`,
};
