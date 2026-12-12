# Trelis city — the floors

Every building of the Trelis city (`/builds/trelis`) has a folder here, named after its id in
`content/site/city.config.ts`. **Every `.md` file in a building's folder is one floor** (one note).
The loader (`lib/cities/trelis.ts`) builds each building's floors from its folder, sorted by `floor:`,
so adding a file grows the building: a new storey in 3D, a new row in the HUD, the library, Ctrl+K
search and the Grand Tour, and a page of its own. No code changes.

```
content/city/
  work-house/
    00-at-a-glance.md                         kind: cheatsheet (points at a note in content/notes)
    01-the-thread.md                          floor 1
    02-lentra-ai.md                           floor 2 …
  mizan-tower/
    _city.md                                  ignored (starts with _): the old Mizan city intro, kept
    01-the-gate.md … 12-the-harbour.md
  vita/
    _city.md                                  ignored: the old Vita city intro, kept
    01-the-piazza.md … 04-the-pantry.md
```

Files starting with `_` (and this README) are ignored.

## Add a note (3 steps)

1. Create `content/city/<building id>/NN-my-floor.md`. `NN` keeps the folder tidy; `my-floor` becomes
   its address: `/builds/trelis/<building id>/my-floor`. Never rename a live file (it is a link).
2. Start it with frontmatter, then write the note in markdown (`## ` sections, tables, mermaid, KaTeX,
   callouts: everything the notes engine renders):

   ```md
   ---
   building: vita
   floor: 5
   kind: note
   title: "Sleep"
   summary: "One line for the floor lists and search."
   ---

   ## Sleep on one page
   …
   ```
3. Push. The build checks every file and fails with a list of fixes if something is off.

## Open a reserved building

1. In `content/site/city.config.ts`, change its `status` from `'reserved'` to `'active'` and give it a
   `summary` (one or two lines, not a list of its floors) and a `colour` (`#rrggbb`).
2. Create its folder here, `content/city/<building id>/`, with at least one floor file.
3. Push. Its "Coming soon" sign comes down and it joins the library, search and the Tour.

## Frontmatter

| Field | Needed | Meaning |
|---|---|---|
| `building` | yes | The building id; must match the folder |
| `floor` | yes (notes) | Its place in the building, bottom to top. Numbers must be unique in a building; gaps are fine (the site counts Floor 1, 2, 3… in order) |
| `kind` | no | `note` (default) or `cheatsheet` |
| `title` | yes* | The floor's name. `name` works too (the Mizan and Vita files use it) |
| `summary` | no | One line for lists, cards and search. Missing: the first paragraph |
| `colour` | no | An accent of its own, `#rrggbb` (the building's colour otherwise) |
| `note` | no | Instead of writing the text here: the slug of a note in `content/notes` to show as this floor (leave the body empty, edit the note there) |
| `section` | no | With `note`: one `## ` section of that note, by its exact heading text |

\* With `note`, the title defaults to the section heading or the note's title.

Other fields (the Mizan and Vita files keep `id`, `order`, `landmark`, `links` from when they were cities
of their own) are ignored.

## Cheatsheets

A building may have **one** file with `kind: cheatsheet`: the whole building, short. It is not a storey and
not in the Grand Tour or the start-to-finish order. It shows as a **Cheatsheet** button at the top of the
building's HUD panel and its page ("Short on time? Read the cheatsheet"), and keeps its own page and URL
(`/builds/trelis/<building id>/<its slug>`). `floor:` is not needed for it.

## Where a floor shows

- Its page: `/builds/trelis/<building>/<floor>`, in the notes' reading look, with crumbs, previous / next
  and **See in city** (`/builds/trelis?building=<id>&floor=<n>`, n counted from 1, or `cheatsheet`).
- In the city: the same page, inside the HUD panel beside the 3D building.
- The building page `/builds/trelis/<building>`, the library (`/builds/trelis?view=read`), Ctrl+K
  (title, headings and body), the Grand Tour and the sitemap.
