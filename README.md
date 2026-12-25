# EDG publications

Master publication list for the [Embodied Dexterity Group](https://edg.berkeley.edu) website.
The site's Publications page is rendered from [`publications.bib`](publications.bib).

**Lab members:** see [CONTRIBUTING.md](CONTRIBUTING.md) for how to suggest a change from your browser. Every proposed change is checked automatically (`tools/validate-bib.js`, run by `.github/workflows/check-bib.yml`) before it can be approved.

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
| `preview` | thumbnail image URL, or a path to a file in [`images/`](images) |
| `award` | highlighted line with a star |
| `abstract` | **Abs** button |
| `abbr` | overrides the venue badge text (e.g. `RA-L`) |

When a preprint is published, move its arXiv/TechRxiv link onto the published entry and delete the preprint entry.
Entry keys match the keys in the PI's CV `.bib` files.

## WordPress plugin

`plugin/edg-publications/` is a small WordPress plugin. Build the uploadable zip with
`powershell -File tools\build-plugin.ps1` (writes `dist\edg-publications-<version>.zip`), then in WordPress
use **Plugins → Add New → Upload Plugin** and put the shortcode `[edg_publications]` on a page.
It reads `publications.bib` from this repository, checks for changes every 30 minutes
(**Settings → EDG Publications** has a "Reload from GitHub now" button), and keeps showing the last good copy if GitHub is unreachable.
When `assets/` or the plugin changes, bump `Version:` and `const VERSION` in `edg-publications.php`, rebuild and upload again.

## Files

- `publications.bib`: the list
- `plugin/edg-publications/`: the WordPress plugin (the build script copies `assets/` into the zip)
- `tools/build-plugin.ps1`: builds the plugin zip
- `tools/validate-bib.js`: checks `publications.bib` (Node.js; `tools/test/bad.bib` is its self-test)
- `images/`: thumbnails uploaded by lab members
- `assets/edg-publications.js`, `assets/edg-publications.css`: the page's script and styles
- `tools/build-preview.ps1`: builds `preview/index.html` (the live site's header and menu with the new list) for checking changes locally
- `tools/serve-preview.ps1`: serves the preview at http://localhost:8765/
