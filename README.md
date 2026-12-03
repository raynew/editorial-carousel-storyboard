# Editorial Carousel Storyboard

A browser app for designing Instagram portrait carousels (4:5), with PNG export and JSON project backups.

**Live site:** [carousel.kingkind.co.uk](https://carousel.kingkind.co.uk)

## Run it locally

Open [`carousel-editor/carousel.html`](carousel-editor/carousel.html) in a modern browser. There's no server, and the page loads nothing from other sites: the fonts and styles are in the repository, so it works offline.

The editor also runs as a Nextcloud app, which saves carousels to Nextcloud Files and makes review links: see [nextcloud/README.md](nextcloud/README.md).

To share a finished deck for feedback, use review mode: a read-only, swipeable view. Open it with the **Review mode** button, or link to `carousel.html?project=<url of a saved project>`. See the [editor README](carousel-editor/README.md#review-mode).

## Repository layout

| Path | Purpose |
| --- | --- |
| `carousel-editor/carousel.html` | The editor's page |
| `carousel-editor/carousel.js` | The editor's script |
| `carousel-editor/carousel.css` | The editor's own styles |
| `carousel-editor/tailwind.css` | Tailwind classes used by the editor. Built, don't edit (see below) |
| `carousel-editor/fonts/` | The fonts, with `fonts.css` and their licences |
| `package.json`, `tailwind.config.js`, `tailwind.input.css` | Build `tailwind.css` |
| `nextcloud/` | The Nextcloud app around the editor. See [its README](nextcloud/README.md) |
| `scripts/build-nextcloud-app.sh` | Builds the Nextcloud app into `dist/` (`npm run build:nextcloud`) |
| `carousel-editor/README.md` | Editor documentation: slide data, functions, and behaviour |
| `index.html`, `carousel-editor/index.html` | Redirects to the editor |
| `CNAME` | Custom domain for GitHub Pages |
| `.github/workflows/pages.yml` | Checks `tailwind.css` is up to date, then deploys the site to GitHub Pages on push to `main` |

## Changing Tailwind classes

`tailwind.css` holds only the Tailwind classes that `carousel.html` and `carousel.js` use, so after adding or changing a class, rebuild it and commit the result (needs Node.js):

```bash
npm install
```

```bash
npm run build:css
```

The deploy rebuilds it too and stops if the committed file is out of date. Write class names out in full: Tailwind can't find a class put together in code, such as `"bg-" + colour`.

The editor's own styles in `carousel.css` need no build.

For how the editor works, see the [editor README](carousel-editor/README.md).
