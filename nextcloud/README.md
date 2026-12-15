# Carousel Editor for Nextcloud

The carousel editor as a Nextcloud app (`carousel_editor`). It adds **Carousels** to the Nextcloud app menu, saves carousels as files in each user's Files, and makes links that show a finished deck read-only to anyone without signing in, or let a named person edit it.

Built for Nextcloud 35 (PHP 8.3 or later).

## What it does

The editor is the same one as in `carousel-editor/`. In Nextcloud it gets more buttons in its header:

| Button | What it does |
| --- | --- |
| **Carousels** | Lists your saved carousels, newest first, each with its links. Open or delete a carousel, or copy, view, add and remove its links. **Delete** asks first, then moves the carousel and its sets file to Nextcloud's Deleted files, which stops its links (picks links too). Exported slides in `/Carousels/<name>/` stay. Deleting the open carousel keeps its slides in the editor, unsaved |
| **Save** | Saves to `/Carousels/<name>.carousel.json`. The first save asks for a name. Ctrl/⌘+S also saves |
| **Autosave** | After the first save, changes save themselves 3 s after the last one (straight away when the tab is hidden), only if something changed. Edit-link guests autosave too. The status next to the name shows Saving… / Saved hh:mm; the Autosave tick box turns it off (remembered per browser). If someone else saved in between, it asks Load theirs / Save mine / Cancel; Cancel pauses autosave until the next Save. Each save uploads the whole carousel, photos included |
| **Export slides** | The final step, so it is the boldest button. **Save slides to Nextcloud**: saves, then puts every slide as a 2160 × 2700 PNG in `/Carousels/<name>/` (`slide-01.png` …). Exporting again replaces them and moves slides beyond the current count to the trash. Also **Download slides** (PNGs to this computer), **Download project file** and **Import a project file** |
| **Sets** | Links folders in your Files to the carousel, one per set of a shoot, and makes picks links for models. See [Shoot sets and model picks](#shoot-sets-and-model-picks) |
| **Share** | Saves, then shows the carousel's general view-only review link, `https://<your cloud>/apps/carousel_editor/s/<token>`, and **Let someone edit**: type a name and **Make edit link** |
| **?** | Help: every usage tip, including these |

### Review links

Each carousel can have several links, for example one per client. In **Carousels**, **+ New link** makes one: **Can view** (a review link) or **Can edit**, with a label ("For Jane") and an optional expiry date. Each link shows its label, whether it can edit, when it was made and when it expires, with **Copy**, **View** and **Remove**. Remove asks first, then stops the link working straight away.

**Share** always shows the carousel's general view-only link: the one without a label. It never hands out a link made for a particular person. If there isn't a general link, it makes one.

A review link is an ordinary Nextcloud public link share of the project file, read-only. So:

- It always shows the **last saved** version.
- The list in **Carousels** is read from Nextcloud's shares, so it matches Files: links removed or changed in the file's sharing settings show the same here. A removed link shows "This review link isn't available".
- Expiry dates set on the share in Files work as usual.
- **Password-protected links aren't supported yet.** A review link for a share with a password shows a message asking for one without. If your server requires passwords on public links, Share reports Nextcloud's error.

### Edit links

Make one from **Share ▸ Let someone edit** (type their name, then **Make edit link**) or from **Carousels ▸ + New link ▸ Can edit** (which also takes an expiry date). A **Can edit** link opens the editor instead of review mode, for anyone with the link, without signing in. It needs a name: the label, shown to the guest as "editing as Jane".

- The guest's **Save** writes straight into your carousel file, so you see their changes in Carousels, and every link to it shows the latest version. Nextcloud keeps the earlier versions (Files ▸ the file ▸ Versions).
- A guest can also use review mode, and gets the **Photo bucket** with the carousel's set photos (through `/s/{token}/sets` and `/s/{token}/sets/photo/{id}/{size}`, edit links only), with its keys and the models' picks. They don't get **Export slides** (no PNG or project downloads), and can't see your other carousels, make links, change the sets or save to your Files anywhere else.
- Saves are checked against the version each editor opened. If you and a guest (or two guests) edit at once, whoever saves second is told it changed and chooses to load the other version or save over it. This applies to your own Save too.
- An edit link is a public link share with edit permission. If an admin turns off "Allow public uploads" in Sharing settings, Nextcloud won't make one, and Carousels says so.
- Anyone who has the link can edit, so send it only to the person it's for, and remove it when they're done.

### Shoot sets and model picks

**Sets** saves the carousel first, then shows the folders linked to it. **+ Add set folders** browses your Files: tick several folders and add them together, add the folder you're in, or add every sub-folder of a shoot folder at once (one per set).

- A set is a whole folder: the images directly in it (not sub-folders), as they are in Files now, so photos added later show up after **Refresh**. The Sets dialog only links and unlinks folders; photos are picked from the Photo bucket.
- The **Photo bucket** sits under the preview (below the slides when they're in that column) and shows every set photo once the carousel is saved, with set and All / Not used / ♥ Picked filters. Clicking a photo shows it on the preview without changing the slide, with **Put on this slide**, **＋ Add as new slide** and **Cancel** under it (**Take out of carousel** for a ticked photo, whose slide then goes). A photo's own **＋** adds it as a new slide straight away, and dragging a photo onto the preview swaps the open slide's photo. **Take all out** removes every set photo's slide. Keys, with a bucket photo focused: arrows move between photos and preview each, Enter (or +) adds it as a new slide after the open one, Shift+Enter puts it on the open slide, Delete/Backspace takes a ticked one out, [ and ] change the open slide, Esc cancels.
- Photos come through the app's `/sets/photo` route, which only serves photos in the carousel's own sets. A slide gets a 3200 px preview of the photo, not the original file, which keeps carousel files small and is more than the 2160 × 2700 export needs. The original's first megabyte is read for the AI metadata check.
- **Unlink** stops using a folder and leaves its photos in the carousel.
- The folders are kept in `/Carousels/<name>.sets.json`, next to the carousel. Renaming the carousel leaves this file behind under the old name.

**Make picks link** (in Sets) makes a link for one model, named after them. They see every set, without signing in, and tap a heart on their favourites (or double-tap a photo when it's open); each tap saves straight away. Their picks show in Sets as hearts on the photos, with their name, and as a count on the link, and **♥ Picked** in the bucket shows them.

- A picks link is a read-only public link share of the sets file, with downloads hidden, so a model can't change which folders it shows. Picks are kept in the owner's app settings (`picks_<share id>`), and are forgotten when the link is removed.
- The page only ever sends previews (480 px thumbnails, 1600 px when opened), never the original files. Photos are CSS backgrounds under a cover, and right-click, dragging, long-press, Ctrl/⌘+S and printing are blocked. This keeps casual saving out; screenshots can't be stopped.
- Passwords on picks links aren't supported, as for review links.

Project files are plain JSON, the same format as **Save file** in the editor opened locally (Export ▸ Download project file / Import a project file here), so you can move carousels between the two.

## How it works

| File | Purpose |
| --- | --- |
| `appinfo/info.xml` | App id, version, supported Nextcloud versions, menu entry |
| `lib/Controller/PageController.php` | `/apps/carousel_editor/` (Nextcloud's page with the editor in a frame) and `/apps/carousel_editor/editor` (the editor) |
| `lib/Controller/ReviewController.php` | Review and edit links: `/s/{token}` (review mode, or the editor for an edit link), `/s/{token}/project` (GET the project file; PUT saves it, edit links only, with an `If-Match` version check). Public, with brute-force protection and a rate limit |
| `lib/Controller/SetsController.php` | `/sets/links`: lists a sets file's picks links with their picks (GET), and makes one (POST). `/sets/photo`: a preview of a set photo. Signed-in only |
| `lib/Controller/PicksController.php` | Picks links: `/p/{token}` (the picks page), `/p/{token}/photos` (sets, photos and this link's picks), `/p/{token}/photo/{id}/{thumb\|large}` (previews of photos in the sets only), `/p/{token}/picks/{id}` (PUT picks, DELETE unpicks). Public, with brute-force protection and rate limits |
| `lib/Service/ShootSets.php` | Reads sets files, lists set photos, checks a photo belongs to a set, and stores picks |
| `lib/Service/EditorPage.php` | Serves `editor/carousel.html` (or `picks/picks.html`) with the Nextcloud settings added |
| `picks/` | The picks page models see: `picks.html`, `picks.js`, `picks.css` |
| `templates/` | The frame, and the page for links that aren't available |

- The editor is its own page in a frame, so its styles (including Tailwind's reset) can't clash with Nextcloud's.
- `EditorPage` adds the settings as `data-` attributes on `<html>`; `carousel.js` turns on its Nextcloud buttons when it sees `data-host="nextcloud"`, and opens review mode for `data-host="nextcloud-review"`.
- Nextcloud's security policy forbids `<base>` and only runs scripts carrying its per-request nonce. `EditorPage` rewrites the page's relative links to the app's web path and adds the nonce. Nextcloud has no public API for the nonce, so it reads it from `OC\Security\CSP\ContentSecurityPolicyNonceManager`, as Nextcloud's own `app_api` does. **If a Nextcloud update moves that class, the editor shows but its buttons do nothing**: look there first.
- Saving and opening use WebDAV; review links use the files_sharing OCS API, both with the request token of the Nextcloud page around the frame.
- Nextcloud lets browsers cache app files for a long time, so `EditorPage` adds each file's change time to its link (`carousel.js?v=…`). A newly installed version is picked up on the next page load.

## Build

From the repository root:

```bash
npm install
```

```bash
npm run build:nextcloud
```

This makes `dist/carousel_editor/` (the app folder) and `dist/carousel_editor-<version>.tar.gz`. The app is this folder plus a copy of the editor from `carousel-editor/`, so the app always ships the editor as it is in the repository.

To check the PHP against Nextcloud's API (needs Composer):

```bash
cd nextcloud && composer install && vendor/bin/phpstan
```

## Install or update

Copy `dist/carousel_editor/` into Nextcloud's `custom_apps` folder, owned by the web server user, then enable it. On Nextcloud All-in-One:

```bash
docker cp dist/carousel_editor nextcloud-aio-nextcloud:/var/www/html/custom_apps/carousel_editor
```

```bash
docker exec nextcloud-aio-nextcloud chown -R www-data:www-data /var/www/html/custom_apps/carousel_editor
```

```bash
docker exec -u www-data nextcloud-aio-nextcloud php occ app:enable carousel_editor
```

To update, replace the folder the same way. Raise `<version>` in `appinfo/info.xml` for each release you install, then run `occ upgrade`. Nextcloud caches the app's routes by version, so a new route answers 405 until the version changes.

To switch it off:

```bash
docker exec -u www-data nextcloud-aio-nextcloud php occ app:disable carousel_editor
```

## When Nextcloud updates

Nextcloud switches the app off when it moves to a major version above `max-version` in `appinfo/info.xml` (currently 35). After a major update: check the editor, Open, Save and a review link still work, raise `max-version`, rebuild and reinstall.
