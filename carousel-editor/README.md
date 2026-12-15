# Editorial Carousel Storyboard

A browser app for designing Instagram portrait carousels (4:5). Open `carousel.html` in a browser: no server required. The page is `carousel.html`, the script `carousel.js`, and the styles `carousel.css` plus the built `tailwind.css`.

Edit copy and layout on the left, preview the live 4:5 card on the right, reorder slides in the thumbnail rail, then export PNG slides or a JSON project backup.

## Run it

- **Nextcloud:** the editor is published as a Nextcloud app (see [nextcloud/README.md](../nextcloud/README.md)), which adds saving to Files and review links.
- **Local:** open `carousel.html` in a modern browser (Chrome, Edge, or Firefox). After changing Tailwind classes, rebuild `tailwind.css` (see the [main README](../README.md#changing-tailwind-classes)).

Photos stay in memory as data URLs. Saving the project writes them into the JSON file so the backup is self-contained.

The page loads nothing from other sites. The fonts are in `fonts/` (latin, latin-ext and other subsets, as Google Fonts serves them, under the SIL Open Font License or Apache License in `fonts/licences/`), so the editor works offline and visitors' browsers don't contact Google.

## Slide data

Each item in the `slides` array is one card:

| Field | Meaning |
| --- | --- |
| `stage` | Eyebrow / narrative beat (Hook, Context, …) |
| `number` | Slide label, e.g. `01 / 06`. Auto-filled if it matches `NN / NN` |
| `headline` | Main title |
| `body` | Body copy; line breaks are preserved |
| `caption` | Footer caption |
| `cta` | Call to action |
| `imageUrl` / `imageUrl2` | Photo 1 and (stacked layout) photo 2 as data URLs |
| `imageFit` | `cover` (fill the area, cropping) or `contain` (**Whole photo**: uncropped, with paper around it) |
| `focal` / `focal2` | Older crop anchor (`center`, `top`, `bottom`), read when `photoPosition` is missing; now kept in step with it |
| `photoPosition` / `photoPosition2` | Where the photo sits, `{x, y}` in percent, as CSS `background-position` |
| `photoZoom` / `photoZoom2` | Zoom, 1 (the fit) to 4. Missing means 1 |
| `layout` | `photo-first`, `text-first`, `stacked`, or `text-only` |
| `wallpaper` | Textured background on a `text-only` slide: `paper` (default), `watercolour`, `riso`, `marble`, `terrazzo`, `kraft`, `midnight`, `chalk` |
| `backdrop` | Overlay: `none`, `dark`, `teal` |
| `contrast` | Text colour: `standard`, `cream`, `gold`, `teal`, `blue` |
| `hideText` | Hide all type on the card |
| `hideBorder` | No inner border: **Border colour ▸ None**. `borderColor` is kept for when the border comes back. Changing Border colour sets both on every slide |
| `isItalic` | Italicize headline and body |
| `font` | Headline and body font key from `FONTS`: `playfair` (default), `franklin`, or a handwriting face: `caveat`, `dancing`, `homemade`, `kalam`, `marker`, `shadows` |
| `frame` | Photo frame: `none` (default), `white`, `cream`, `black`, `gold`, `teal`, `blue`, or `custom` |
| `frameColor` | The hex colour picked for a `custom` frame, e.g. `#d9534f` |
| `borderColor` | Inner border line colour: `gold` (default), `cream`, `white`, `black`, `teal`, `blue` |
| `watermark` | Source credit at the bottom of the slide, e.g. `@akingkind`. Missing or empty is none. The **Watermark** controls set it on every slide |
| `aiFlags` / `aiFlags2` | Reasons the metadata of photo 1 / photo 2 gives for generative AI use, e.g. `["Midjourney"]`. Empty when none were found |
| `textOffsets` | Where each text piece was dragged, e.g. `{ "headline": { "x": 0, "y": 12.5 } }`, as % of card width (x) and height (y) |
| `textScales` | How much each text piece was resized, e.g. `{ "body": 1.8 }`; 1 is standard. The headline and body are shown smaller than this when they would not fit |
| `photoSource` | Nextcloud app only: where photo 1 came from when it was added from a shoot set, `{ "fileId": 123, "set": "/Photos/Shoot/Set 1" }`. Replacing the photo removes it. Duplicate checks compare these by file rather than by name |
| `textWidths` | Text boxes given their own width, e.g. `{ "body": 60 }`, as % of card width. Missing or null is the standard width |

Older backups without these fields open with the defaults.

## Functions

### `safeText(value)`

Returns a trimmed string. Empty or missing values become `""`. Used when writing headline, caption, and CTA from the form so stray whitespace is not stored.

### `normalizeNumbers()`

Walks every slide. If `number` is missing or looks like `01 / 06`, it rewrites it as the current index and deck length (`01 / 03`, `02 / 03`, …). Custom labels that do not match that pattern are left alone.

### `setMessage(message)`

Shows status text under the editor (save, load, export, errors).

### `fillEditor()`

Copies the active slide into the form: text fields, layout, zoom and Whole photo, backdrop, contrast, and checkboxes. Shows the second zoom control only for stacked layout. Clears the file inputs so you can re-upload the same file. Updates “Slide X of Y”.

### `paintCard(slide)`

Renders the live 4:5 preview: layout class, overlay and contrast classes, border/text/italic flags, background images (or a placeholder gradient), photo positions and zoom, and all copy. Photo 2 is used in stacked layout.

### `renderRail()`

Rebuilds the thumbnail rail, which wraps onto extra rows as slides are added. Each thumb is clickable (select slide) and draggable (reorder). While dragging, a line shows the slot the slide will land in, and anywhere in the Slide sequence section accepts the drop. No line means the drop would not move the slide. Dropping updates `slides` and `activeIndex` so the selection stays on the same card, and the moved thumb flashes. Updates the “N slides” label.

### `applyTextLayout()`

Collapses the Story structure and Words & direction panels while the open slide has **Hide all text** on. When every slide has text hidden, the Slide sequence also moves into the left column, which gets wider. Mixed slides keep the standard layout, so the thumbs stay put when moving between slides.

### Multi-select

Tick a thumb's checkbox or Ctrl/⌘-click to select several slides, Shift-click to select a range, or use **Select all**. A plain click clears the selection. **Delete selected** asks for confirmation; deleting every slide leaves one blank slide. Dragging moves one slide at a time and leaves the selection unchanged.

### Keyboard controls

Outside text fields and dropdowns: arrow keys move between slides, Shift+arrow extends the selection, Delete or Backspace removes the selected slides (with confirmation) or the open slide (without), and Esc clears the selection.

### Fonts, frames and border colours

**Headline & body font** (Story structure panel) switches the headline and body between two editorial faces and six handwriting faces. The small labels (eyebrow, number, caption, CTA) stay in Libre Franklin. Each face in `FONTS` has its own size scale and spacing so they look roughly the same size. The export waits for the slide's font to download before drawing.

**Photo frame** (Photography panel) puts the photos on a coloured mat that fills from the card's edge in to the photo: white, cream, black, gold, teal, blue, or any colour from the picker that appears with **Custom colour…**. The mat has the same margin on all four sides. `getPhotoRects(slide)` gives the photo areas for every layout, and both the preview and the export use it. **Border colour** sets the colour of the thin inner border line.

### Watermark

**Watermark ▸ Show on every slide** (Photography panel) puts a small credit at the bottom centre of every slide, `@akingkind` unless you type something else. It shows even when the slide's text is hidden, and it's drawn into every export. Slides added later get it too. The last choice is remembered per browser (`localStorage` key `carousel-watermark`) for new carousels; opening a saved carousel uses what it was saved with. The preview's look is `.card-watermark` in the CSS and the export's is `drawWatermark()`: change both together.

### Textured wallpapers and text-only slides

The top of the **Story structure** panel has a row of wallpaper swatches. Picking one makes the slide a text-only slide: the photo is hidden, the text is switched on, and the text and border colours change to ones that read well on that texture (change them afterwards if you like). **Photo** puts the slide's photo back, with the layout, tint and colours it had before. The photo stays on the slide while it's text-only, but it isn't shown, exported or counted in the duplicate and AI notices, and folder upload skips text-only slides. Choosing **Text only (Textured wallpaper)** in Slide composition does the same with cream paper, and **＋ Text slide** adds a new text slide after the open one, on the same wallpaper.

The textures (cream paper, watercolour wash, riso glow, gold-vein marble, terrazzo, kraft paper, midnight gold leaf, chalkboard) are painted in the browser by `WALLPAPERS[key].paint` from a fixed seed, so each looks the same every time and only the key is saved in the project. `paintWallpaper(key, scale)` paints one at any size. The preview paints each wallpaper the first time a slide shows it (`getWallpaperArt`), the swatches and slide thumbs use a small copy (`getWallpaperThumb`), and the export paints it at full 2160 × 2700 so the grain stays sharp (`getExportWallpaper`). Soft shapes use the canvas blur filter, or radial gradients in browsers without it. On a text-only slide the headline block sits in the middle of the card.

### Moving text

Drag any text piece on the preview to put it anywhere, over the card's edge too; a part always stays on the card to take hold of. The round handle on the piece last clicked (or being typed in) changes its text size, and the grips on its sides change the width of its box, re-wrapping the words at the same size. Double-click a piece, or use **Reset text**, for its standard place and size. These are stored per slide in `textOffsets`, `textScales` and `textWidths` and applied to the export.

`fitText` runs on every paint and shrinks the headline, then the body, until the text column fits the slide, so long text isn't cut off. **Fill slide** stores the maximum scale for the body and leaves `fitText` to bring it down, so it keeps filling the slide as the text changes. On a text-only slide, empty pieces take no space, so body text alone can use the whole slide.

### Preview size

`fitPreviewToWindow()` sizes the preview card to fill the room between its top and the bottom of the window (4:5, so its width is 0.8 × that height), never smaller than 360px tall. It runs on load, on window resize, when the header changes size, and after review mode. It sets `--card-max-w`, which `#carousel-card` uses as its `max-width`.

### Status messages

`setMessage()` writes to the line under the editor and also shows a toast at the bottom of the window, since the file buttons are in the header. Messages ending in `…` are progress and stay until the next one; others fade after six seconds. Messages starting "Error", "Couldn't" or "Download failed" show in red.

### Help

The **?** button in the header, or the **?** key outside text fields, opens a help dialog (`#help-dialog` in `carousel.html`) with every usage tip in one place. When you add or change a feature, update its tip there. The Saving and sharing section only shows in the Nextcloud app.

### Review mode

A read-only view of the deck for people giving feedback: one slide at a time, filling the window, with no editing controls. Move between slides with the arrow buttons, the dots, the ← / → keys (Home and End jump to the ends), or by swiping on the card. On phones the arrow buttons are hidden and you swipe.

There are three ways in:

| How | What it shows |
| --- | --- |
| **Review mode** button in the header | The slides you're editing, starting on the open slide. **Back to editor** or Esc returns you to the editor, on the slide you were viewing. |
| `carousel.html?project=<url>` | Loads a project saved with **Save file** from that address and shows it. There's no way into the editor from here. |
| `carousel.html?review` | Asks the reviewer to open a project file from their computer. The file stays in the browser and isn't uploaded. |

The `?project=` address must be `http` or `https`, and the site hosting the file has to allow other sites to read it (CORS), unless the file is on the same site as the editor. Nextcloud public share links don't allow this by default. If loading fails, the page says so and offers to open the file from the computer instead.

Projects opened in review mode keep only photos embedded in the file (`data:image/…`). Any other photo address is dropped, so opening a project link never makes the reviewer's browser fetch files from elsewhere.

Functions: `parseProject(text)` checks and cleans a project, `openReview({ fromEditor })` and `closeReview()` enter and leave the mode, `renderReview()` paints the review card with `paintCard`, and `loadReviewFromUrl(url)` fetches a project from a link.

### `findDuplicatePhotos()`

Scans the photo file names on all slides and groups possible duplicates, ignoring case, extension, and copy markers (`IMG_1 (1).jpg`, `IMG_1 - Copy.jpg`). A bare `(1)` only counts when the unnumbered name is also present. `renderRail()` badges the matching thumbs and lists the groups above the rail. It only compares names, so photos that differ but share a name are flagged too, and nothing is removed automatically. The banner's **Delete duplicates** button (`duplicateSlidesToDelete`) deletes all but one slide per group, after asking: it keeps the slide whose photo has the original name (`IMG_1` over `IMG_1 (1)` or `IMG_1 - Copy`), or else the first.

### AI metadata check

Each photo is checked when it's uploaded, singly or by folder. `detectAiMetadata(bytes)` reads only the metadata parts of the file (JPEG APP and comment segments, PNG text chunks including compressed ones, WebP metadata chunks, or the start and end of other formats). It looks for markers that generative AI tools write:

- IPTC digital source types `trainedAlgorithmicMedia` (AI-generated), `compositeWithTrainedAlgorithmicMedia` (edited with AI, e.g. Photoshop Generative Fill) and `compositeSynthetic`, which C2PA Content Credentials also use
- Stable Diffusion generation settings and ComfyUI workflows in PNG text
- Tool names such as Midjourney, DALL·E, OpenAI, Adobe Firefly, Google Imagen/Gemini, NovelAI, Ideogram, Leonardo.Ai, FLUX and Meta AI
- Text labels like "AI-generated"

A flagged photo gets an amber **AI** badge on its thumb, a warning under its upload field, and a line in the notice above the rail. Nothing is blocked or removed. Backups saved before this check are scanned when they're loaded.

It only reads what the metadata says. Social platforms, messaging apps and screenshots often strip metadata, so a photo with no warning may still be AI-generated, and a real photo whose description mentions one of these tools will be flagged.

### Adding photos

- **＋ Photo slides** (under the slides) adds a slide after the open one for each photo picked, in file name order. It takes the open slide's font, frame, border and fit, and its layout if that's photo-first or text-first.
- **Replace photo** (**Add photo** on a slide without one) swaps the open slide's photo and resets its zoom and any dragged position. **Replace photo 2** does the same for the bottom photo of a stacked slide.
- **＋ Photo folder** (under the slides) loads every image in the chosen folder, including subfolders, as one slide per photo in file name order. Empty slides fill first, then new slides are added.

### Zoom and crop

Drag the photo in the preview to move it; it follows the pointer exactly. Pinch (trackpad or touch), Ctrl/⌘ + scroll, or the **Zoom** slider zoom from 100% to 400%, keeping the point under the pointer still. Double-click the photo or press **Reset** to go back to 100%. **Whole photo** shows the photo uncropped with paper around it (press again to fill); it replaces the old Image Fit and Focal point menus, which dragging and zooming made redundant.

At 100% the photo is sized by the fit (`cover` or `contain`). Zoomed, `photoBackgroundSize` sets the preview's `background-size` to the zoom times the fitted size; it needs the photo's proportions, which `getImageAspect` loads once per photo. `drawNativeImage` sizes and places the photo the same way for the PNG, so downloads match the preview.

### `updateInterface()`

Full refresh: `normalizeNumbers()`, `fillEditor()`, `paintCard()`, `renderRail()`, then enables/disables Previous/Next and updates the inline counter.

### `syncFromEditor()`

Writes the form back onto the active slide, toggles the stacked layout's second zoom control, then `paintCard` and `renderRail`. Bound to `input` and `change` on every editor field so the preview stays live.

### `fileToDataUrl(file)`

Reads an uploaded image with `FileReader` and returns a Promise of a data URL. Photos can then be saved inside the JSON backup.

### `loadImage(src)`

Loads an image for canvas export. Resolves `null` if `src` is empty. Sets `crossOrigin` so canvas export can stay un-tainted when the source allows it.

### `drawNativeImage(ctx, img, x, y, w, h, fit, position, zoom)`

Draws a photo into a clipped rectangle on the export canvas, sized and placed as the preview's CSS background.

- **contain**: scale to fit, fill leftover with paper colour `#fffaf0`.
- **cover**: scale to fill.
- Then the size is multiplied by `zoom`, and `position` (`{x, y}` in percent) places it as `background-position` does.

### `measureSlideText(slide, targetW)` / `drawTextLines(ctx, lines)`

The export draws text from the preview's own layout. `measureSlideText` paints the slide onto a hidden 1080px copy of the preview card, waits for its fonts, then reads every line of text back: where the browser broke the lines, where each line sits (drag offsets included), and its font, letter spacing, colour, opacity and shadow, scaled to the export size. `drawTextLines` draws those lines on the canvas. Text on the card is sized in `cqw` (a share of the card's width), so the preview is the export in miniature and the PNG comes out the same at any window size.

## UI actions (event handlers)

These are not named functions; they are listeners on buttons and inputs.

| Control | Behaviour |
| --- | --- |
| **Clear all text** | Empties stage, number, headline, body, caption, and CTA on the current slide |
| **Photo 1 / Photo 2** | Converts the file to a data URL and paints the card |
| **Save file** (header) | Downloads `<carousel>.carousel.json` with the full `slides` array, photos included. In Nextcloud: Export ▸ Download project file |
| **Open file** (header) | Checks the file with `parseProject`, replaces `slides` (`replaceSlides`), selects slide 1. In Nextcloud: Export ▸ Import a project file, which also detaches the open Nextcloud carousel so Save asks for a name |
| **← Previous / Next →** | Move `activeIndex` and refresh |
| **⬇ This slide** | Downloads the open slide as a PNG |
| **＋ Slide** | Appends a blank beat and selects it |
| **⇄ Shuffle** | Random order (Fisher-Yates) for all slides, or with two or more ticked, just those in their positions. The open slide stays open. **↶ Undo shuffle** restores the previous order while the same slides exist |
| **Phone layout** | Under 768px wide the thumbnail rail is fixed along the bottom of the window and scrolls sideways in slide order; the open slide's thumb moves to the middle, and a ＋ Photos tile at the end adds photo slides. The header buttons pack into two rows and the preview heading is hidden, so the card fits above the bar |
| **Duplicate** | Inserts a copy after the current slide; appends ` (copy)` to the headline if there is one |
| **Delete** | Removes the current slide; refuses to delete the last remaining slide |
| **Download slides** (header) | Renders each slide to a 2160×2700 PNG (`<carousel>-slide-01.png`, …, or `carousel-slide-01.png` when opened locally) and downloads them one by one. In Nextcloud: Export ▸ Download slides |
| **Save slides to Nextcloud** (Nextcloud, Export menu) | Saves, then writes the PNGs to `/Carousels/<name>/slide-01.png` …, replacing the last export and moving slides beyond the current count to the trash |

### `drawSlideOnCanvas(ctx, slide, targetW, targetH)`

Paints one slide onto an export canvas: frame, photos, layout, overlay, border, and type. Shared by download, share, and publish.

### `renderSlidesToFiles({ mimeType, quality, extension })`

Renders the whole deck to `File` objects (PNG for local download, JPEG for Instagram).

### `canvasToBlob(canvas, mimeType, quality)`

Promise wrapper around `canvas.toBlob`.

### `downloadFiles(files)`

Triggers a sequential local download for each file.

### `graphRequest(version, path, { method, params })`

Calls `https://graph.facebook.com/{version}/{path}`. Throws if Meta returns `error`.

### `waitForContainer(version, containerId, token)`

Polls a media container until `FINISHED` (or errors / times out). Required before publish.

### `uploadSlideForInstagram(endpoint, file)`

POSTs a slide as multipart `file` to your host. Expects `{ "url": "https://..." }` because Instagram must fetch the image itself.

### `loadIgSettings()` / `saveIgSettings()`

Read and write Instagram user ID, token, upload URL, and Graph version in `localStorage` (`carousel-ig-settings`). Tokens never leave this browser unless you click publish.

Export recreates layout (photo-first, text-first, stacked), photo frame, overlay and border, and draws the text exactly as the preview lays it out (see `measureSlideText`).

## Layouts

- **Photo-first** — image fills the card; type sits on top.
- **Text-first** — type on the upper 60%; photo in the lower 40% with slightly reduced saturation.
- **Stacked** — two photos, 50% / 50%; second upload and second zoom apply here.
- **Text only** — no photo; a textured wallpaper fills the card behind the text. The photo controls are hidden.

## Notes

- The small label in the bottom-right corner is the version. In the Nextcloud app it is the app version from `appinfo/info.xml`. Opened locally, it reads `dev`.

- Export size is 2160×2700 (4:5 at a high Instagram-friendly resolution).
- Browsers may prompt once per PNG; allow multiple downloads if asked.
- Keep script in `carousel.js` and out of the page: no `<script>` blocks and no `onclick=`-style attributes in `carousel.html`. Sites with a strict content security policy, such as Nextcloud, block script written into the page.
