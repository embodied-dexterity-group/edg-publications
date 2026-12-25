# EDG publications

Master publication list for the [Embodied Dexterity Group](https://edg.berkeley.edu) website.
The site's Publications page is rendered from [`publications.bib`](publications.bib).

## Adding a paper

Add one BibTeX entry to `publications.bib` (any section; the page sorts by year and month).
Standard fields (`title`, `author`, `journal` or `booktitle`, `year`, `month`, `doi`, ...) work as usual.
Optional website fields:

| Field | Shows as |
|---|---|
| `category` | filter group: `journal`, `conference`, `preprint`, `thesis`, `patent`, `exhibit` |
| `refereed = {false}` | "Non-refereed" tag |
| `note = {In press}` | "In press" tag |
| `arxiv` | arXiv ID, e.g. `2309.07360` → **arXiv** button |
| `preprint` | URL of a TechRxiv/medRxiv version → **Preprint** button |
| `pdf`, `code`, `video` | **PDF**, **Code**, **Video** buttons |
| `html` | the paper's own page on edg.berkeley.edu → **HTML** button |
| `press` | news story URL → **Press** button |
| `preview` | thumbnail image URL |
| `award` | highlighted line with a star |
| `abstract` | **Abs** button |
| `abbr` | overrides the venue badge text (e.g. `RA-L`) |

When a preprint is published, move its arXiv/TechRxiv link onto the published entry and delete the preprint entry.
Entry keys match the keys in the PI's CV `.bib` files.

## Files

- `publications.bib`: the list
- `assets/edg-publications.js`, `assets/edg-publications.css`: the page's script and styles
- `tools/build-preview.ps1`: builds `preview/index.html` (the live site's header and menu with the new list) for checking changes locally
- `tools/serve-preview.ps1`: serves the preview at http://localhost:8765/
