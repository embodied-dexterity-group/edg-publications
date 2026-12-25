# Updating the lab's publication list

Everything on [edg.berkeley.edu/publications](https://edg.berkeley.edu/publications/) comes from one file,
[`publications.bib`](publications.bib). You can suggest a change from your browser: no software needed,
just a free GitHub account. Hannah reviews and approves each change; the website updates within about 30 minutes after that.

**Only published or accepted (in press) work goes on the list.** Please don't add papers that are under review or in preparation.

---

## How to suggest a change

1. Open [`publications.bib`](publications.bib) and click the **pencil icon** (✏️ "Edit this file") at the top right.
   GitHub makes your own copy automatically if you don't have write access. That's expected.
2. Press **Ctrl+F** (Cmd+F on a Mac) to find your paper, or scroll to the right section (journal articles, conference papers, preprints...). Order doesn't matter; the website sorts by date.
3. Make your edit (see the examples below).
4. Click **Commit changes...** (or **Propose changes**), write a short note like "Add video for CurricuLLM paper", and confirm.
5. On the next screen, click **Create pull request**, then **Create pull request** again.

That's it. Within a minute, an automatic check runs on your change:
- ✅ **green check**: the file is fine, and Hannah can approve it.
- ❌ **red cross**: click **Details** to see what's wrong and on which line, then fix it. Go to the **Files changed** tab, click **⋯** → **Edit file**, and commit again. The check reruns by itself.

> First time contributing? GitHub may hold the check until Hannah clicks "Approve and run". That's a normal safety step.

---

## Adding links or an abstract to an existing paper

Find the entry and add a line before the closing `}`. Every line except the last one ends with a comma.

```bibtex
@inproceedings{C_Lee2024b,
  title     = {Haptic Contour Following with the {Smart Suction Cup}},
  ...
  doi       = {10.1109/IROS58592.2024.10802260},
  code      = {https://github.com/embodied-dexterity-group/your-repo},
  video     = {https://www.youtube.com/watch?v=XXXXXXXXXXX},
  abstract  = {Paste the abstract here, on one line.},
  category  = {conference}
}
```

| Field | What to put | Shows as |
|---|---|---|
| `abstract` | the paper's abstract, on one line | **Abs** button |
| `code` | GitHub (or other) link to code or design files | **Code** button |
| `video` | YouTube or other video link | **Video** button |
| `pdf` | a link to an open-access PDF | **PDF** button |
| `arxiv` | just the arXiv number, e.g. `2309.07360` | **arXiv** button |
| `preprint` | link to a TechRxiv / medRxiv / bioRxiv version | **Preprint** button |
| `press` | link to a news story about the paper | **Press** button |
| `award` | short text, e.g. `Best Paper Award` | ★ highlighted line |
| `preview` | thumbnail image, see below | picture next to the entry |

All links must start with `https://`.

## Adding a new paper

Copy the template that fits, paste it anywhere in the right section, and fill it in.
Make up a **key** (the name after `{`) that isn't used yet: a letter for the type, the first author, and the year, e.g. `J_Lee2026dorsal` (J = journal, C = conference, A = preprint).

**Journal article**
```bibtex
@article{J_Lastname2026word,
  title     = {Paper Title Exactly as Published},
  author    = {Lastname, Firstname M. and Second, Author and Stuart, Hannah S.},
  journal   = {IEEE Robotics and Automation Letters},
  volume    = {11},
  number    = {3},
  pages     = {1234--1241},
  year      = {2026},
  month     = mar,
  doi       = {10.1109/LRA.2026.1234567},
  category  = {journal}
}
```

**Conference paper**
```bibtex
@inproceedings{C_Lastname2026word,
  title     = {Paper Title Exactly as Published},
  author    = {Lastname, Firstname M. and Stuart, Hannah S.},
  booktitle = {2026 IEEE International Conference on Robotics and Automation (ICRA)},
  year      = {2026},
  month     = jun,
  doi       = {10.1109/ICRA.2026.1234567},
  category  = {conference}
}
```
Accepted but not published yet? Leave out `doi` and add `note = {In press},`.

**Preprint** (arXiv/TechRxiv, not yet peer reviewed)
```bibtex
@misc{A_Lastname2026word,
  title        = {Paper Title},
  author       = {Lastname, Firstname M. and Stuart, Hannah S.},
  howpublished = {arXiv preprint},
  year         = {2026},
  month        = feb,
  arxiv        = {2602.01234},
  category     = {preprint}
}
```
When a preprint is published, add `arxiv = {...}` (or `preprint = {...}`) to the published entry and delete the preprint entry.

**Tips**
- Authors: `Last, First and Last, First and ...`, separated by the word `and`.
- Months: `jan feb mar apr may jun jul aug sep oct nov dec`, with no braces.
- `doi`: just the DOI (`10.xxxx/...`), not the `https://doi.org/` link.
- Special characters: use them directly (é, ñ, ü), or LaTeX style like `{\'e}`.
- Keep capital letters that must stay capital in braces in titles: `{AcousTac}`, `{IEEE}`.
- `category` is one of `journal`, `conference`, `preprint`, `thesis`, `patent`, `exhibit`.

## Adding a thumbnail

1. Open the [`images`](images) folder and click **Add file → Upload files**.
2. Upload a JPG or PNG about **600 px wide** and **under 200 KB**, named after the entry key (e.g. `J_Lee2026dorsal.jpg`). Landscape works best; the page crops to 4:3.
3. In the same pull request (or a new one), add to the entry: `preview = {images/J_Lee2026dorsal.jpg},`

Use your own photos and figures. Publisher-formatted figures may be copyrighted.

---

Questions? Ask Hannah, or open an [issue](../../issues) describing what should change.
