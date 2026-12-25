=== EDG Publications ===
Contributors: embodied-dexterity
Requires at least: 5.8
Requires PHP: 7.4
Stable tag: 1.0.1
License: MIT

Shows the Embodied Dexterity Group's publication list from publications.bib on GitHub.

== Description ==

Add the shortcode [edg_publications] to a page. The plugin reads
https://raw.githubusercontent.com/embodied-dexterity-group/edg-publications/main/publications.bib,
keeps a copy for 30 minutes (adjustable), and shows the list grouped by year with
type filters, search, and Abs / Bib / PDF / arXiv / Code / Video buttons.

* Settings > EDG Publications shows how many entries loaded, when the file last changed
  on GitHub, and has a "Reload from GitHub now" button.
* If GitHub cannot be reached, visitors keep seeing the last list that loaded correctly.
* Thumbnails stored in this site's Media Library are served at the smaller "medium" size.
* The script and styles ship inside the plugin; only the BibTeX text (data) comes from GitHub.

Shortcode options: [edg_publications src="https://..." highlight="Stuart, H"]

Source and instructions: https://github.com/embodied-dexterity-group/edg-publications

== Changelog ==

= 1.0.1 =
* Only http(s) links are shown; other link types in the .bib are ignored.
* Image and file paths relative to the .bib (e.g. images/foo.png in the GitHub repository) now work.

= 1.0.0 =
* First release.
