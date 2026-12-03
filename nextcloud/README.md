# Carousel Editor for Nextcloud

The carousel editor as a Nextcloud app (`carousel_editor`). It adds **Carousels** to the Nextcloud app menu, saves carousels as files in each user's Files, and makes review links that show a finished deck read-only to anyone, without signing in.

Built for Nextcloud 35 (PHP 8.3 or later).

## What it does

The editor is the same one as on GitHub Pages. In Nextcloud it gets three more buttons in its header:

| Button | What it does |
| --- | --- |
| **Open** | Lists the carousels in your `/Carousels` folder, newest first, and opens the one you pick |
| **Save** | Saves to `/Carousels/<name>.carousel.json`. The first save asks for a name. Ctrl/⌘+S also saves |
| **Get review link** | Saves, then gives a link like `https://<your cloud>/apps/carousel_editor/s/<token>`. Anyone with it sees the deck in review mode |

A review link is an ordinary Nextcloud public link share of the project file, read-only. So:

- It always shows the **last saved** version.
- Pressing **Get review link** again gives the same link; it doesn't make another.
- To stop sharing, remove the public link in the file's sharing settings in Files. The review link then shows "This review link isn't available".
- Expiry dates set on the share in Files work as usual.
- **Password-protected links aren't supported yet.** A review link for a share with a password shows a message asking for one without. If your server requires passwords on public links, Get review link reports Nextcloud's error.

Project files are plain JSON, the same format as **Save Project** on GitHub Pages, so you can move carousels between the two.

## How it works

| File | Purpose |
| --- | --- |
| `appinfo/info.xml` | App id, version, supported Nextcloud versions, menu entry |
| `lib/Controller/PageController.php` | `/apps/carousel_editor/` (Nextcloud's page with the editor in a frame) and `/apps/carousel_editor/editor` (the editor) |
| `lib/Controller/ReviewController.php` | Review links: `/s/{token}` (the page) and `/s/{token}/project` (the project file). Public, with brute-force protection and a rate limit |
| `lib/Service/EditorPage.php` | Serves `editor/carousel.html` with the Nextcloud settings added |
| `templates/` | The frame, and the page for links that aren't available |

- The editor is its own page in a frame, so its styles (including Tailwind's reset) can't clash with Nextcloud's.
- `EditorPage` adds the settings as `data-` attributes on `<html>`; `carousel.js` turns on its Nextcloud buttons when it sees `data-host="nextcloud"`, and opens review mode for `data-host="nextcloud-review"`.
- Nextcloud's security policy forbids `<base>` and only runs scripts carrying its per-request nonce. `EditorPage` rewrites the page's relative links to the app's web path and adds the nonce. Nextcloud has no public API for the nonce, so it reads it from `OC\Security\CSP\ContentSecurityPolicyNonceManager`, as Nextcloud's own `app_api` does. **If a Nextcloud update moves that class, the editor shows but its buttons do nothing**: look there first.
- Saving and opening use WebDAV; review links use the files_sharing OCS API, both with the request token of the Nextcloud page around the frame.

## Build

From the repository root:

```bash
npm install
```

```bash
npm run build:nextcloud
```

This makes `dist/carousel_editor/` (the app folder) and `dist/carousel_editor-<version>.tar.gz`. The app is this folder plus a copy of the editor from `carousel-editor/`, so the app and GitHub Pages always ship the same editor.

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

To update, replace the folder the same way. Raise `<version>` in `appinfo/info.xml` for each release you install.

To switch it off:

```bash
docker exec -u www-data nextcloud-aio-nextcloud php occ app:disable carousel_editor
```

## When Nextcloud updates

Nextcloud switches the app off when it moves to a major version above `max-version` in `appinfo/info.xml` (currently 35). After a major update: check the editor, Open, Save and a review link still work, raise `max-version`, rebuild and reinstall.
