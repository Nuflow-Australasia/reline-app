# Nuflow Reline App — project brief for Claude Code

This repo is the **Nuflow Reline App v2.0**, a mobile web app (PWA) for Nuflow reline
technicians and franchise partners. It is live at **https://app.nuflow.net**.
It is a live, published app, not a prototype: treat every change as going out to
members. Published versions start at **v2.0** (the v1.0 label was pre-launch).
The owner is James (Nuflow Australasia). He reviews changes and approves pushes, so
explain what you changed and why in plain language, not just code.

Use Australian English in all user-facing text.

---

## Hosting and deploys

- GitHub org `nuflow-australasia`, repo `reline-app`, branch `main`.
- GitHub Pages with **Source: GitHub Actions** (not "deploy from branch").
- Custom domain `app.nuflow.net` (CNAME record → `nuflow-australasia.github.io`).
  The `CNAME` file in the repo is harmless; leave it alone.
- `.github/workflows/deploy.yml` runs on every push to `main`, every 30 minutes on a
  schedule, and on demand ("Run workflow"). It:
  1. copies the repo into `_site/` (excluding `.git`, `.github`, `scripts`, and the
     internal files `README.md` and `CLAUDE.md` so they aren't public on the site. It
     also still skips `home`, the pre-launch design mock-up deleted in Dec 2026, in
     case it's ever restored from git history)
  2. runs `scripts/fetch-posts.mjs` to write `_site/posts.json`
  3. uploads `_site/` and deploys it to Pages in a separate `deploy` job. Keep the jobs
     separate: when they were one job, deploy-pages sometimes failed with "No artifacts
     named github-pages were found"
- GitHub pauses scheduled workflows after 60 days with no commits. If Home posts go
  stale, check the Actions tab first.
- James usually publishes with GitHub Desktop, so keep the repo layout simple and
  avoid build steps that need local tooling.

## Everything here is public

The site, the repo (if public) and `posts.json` can all be read by anyone.

- **Never** put API keys, tokens or passwords in any file that ships to the browser.
- The only secret is `CIRCLE_API_TOKEN` (Circle Admin API v2), stored as a GitHub
  Actions secret and used only by `scripts/fetch-posts.mjs` at build time.
- The sign-in worker address (`AUTH_API` in `index.html`) is public by design; the
  worker holds its own secrets on Cloudflare.
- Do not add personal names to the UI, **except** the Contact us team list, which James
  approved (name, role, email, phone; no responsibilities). The signed-in account card
  shows the member's own email only, not their name.

---

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole app shell: inline CSS, inline JS, logos embedded as base64 |
| `manifest.webmanifest`, `icons/` | Home-screen install. The installed name is "Nuflow Reline App" everywhere: manifest `name` and `short_name`, and in `index.html` the `<title>`, `apple-mobile-web-app-title` (iPhone) and `application-name`. Keep them in step |
| `sw.js` | Service worker: offline support |
| `resin.html` | Resin usage |
| `cure.html` | Resin work & cure times |
| `bladder.html` | Bladder pressures |
| `depths.html` | Liner safe depths |
| `uv.html` | IMPREGLiner UV curing |
| `redline.html` | Redline calculator. **Removed from the app on purpose**; may still exist in the repo. Don't re-add it unless James asks |
| `scripts/fetch-posts.mjs` | Build-time script that pulls latest Circle posts into `posts.json` |
| `.github/workflows/deploy.yml` | Deploy + scheduled refresh |

The tools were redesigned in the app's dark style and these file names are final.
The old light versions live in James's "Light Webtools" folder and in the separate
`nuflow-tools` repo; **the app no longer uses `nuflow-tools`** (the deploy no longer
pulls it either). Edit tools here.

---

## Release checklist (every change that ships)

1. **Bump the cache version** in `sw.js`: `const CACHE = 'nuflow-tech-vN'`
   (currently `v20`). Without this, installed phones keep serving old files.
2. If a tool is added, renamed or removed, update **both**:
   - the `TOOLS` array in `index.html`
   - the `SHELL` list in `sw.js` (so it's saved for offline use)
3. Check JS syntax and test in a phone-sized viewport (see Testing).
4. Summarise the change for James in plain language.

The version label `NUFLOW RELINE APP v2.0` appears in three places in `index.html`:
the splash screen (`.splash-foot`), the Home footer and the More footer. Change all
three together. v2.0 is the first published version; only change the number when
James asks.

---

## How the app works

### Sign-in (members only, live)
- Before using the app, people sign in with their Community Hub email and a 6-digit
  code that's emailed to them. The second `<script>` block in `index.html` (`Auth`)
  handles this.
- It talks to a Cloudflare Worker at `AUTH_API`
  (`https://nuflow-app-auth.james-d5c.workers.dev`), which uses the endpoints `/start`,
  `/verify`, `/session` and `/signout`. The worker checks Circle membership and sends
  the code. Its source (`auth-worker/worker.js`) is **not in this repo**.
- The session is stored in localStorage as `nf_auth_v1` and holds only the session,
  the member and `checkedAt`. Don't store Circle access tokens on the phone.
- Membership is re-checked at most every **12 h** when online. The app stays usable
  for **30 days** without a re-check, and after that it asks the member to sign in again.
- Set `AUTH_API = ''` to switch sign-in off.
- A phone that has **never** signed in needs signal for the first sign-in. Only after
  that do the tools work offline.

### Navigation
Five tabs: Home, Tools, Docs, Community, More. Three more pages are pushed on top of a
tab with a header back arrow: Contact us and Marketing (from More) and the Community Hub
page `hub` (from Home or Community).

### Tools tab
- `TOOLS` array entries: `t` title, `d` description, `c` colour (CSS var),
  `u` URL (relative, e.g. `cure.html`), `i` SVG icon paths, optional `key`.
- Tools open in the in-app viewer (iframe). Because they're same-origin, the service
  worker caches them and they **work fully offline**. This matters: techs use them on
  sites with poor or no signal.
- Each tool has a small `<head>` script that reads `nf_theme` and a `LIGHT THEME` block at
  the end of its stylesheet, so the tools follow the app's Appearance setting (see Design).

### Offline (`sw.js`)
- On install, saves the app shell + all tool pages + external fonts and the IMPREG logo.
- Same-origin requests: network first, but after **3.5 s** falls back to the saved copy
  (patchy-signal handling).
- Fonts / IMPREG logo hosts: cache first, refresh in background.
- Everything else (Circle, shop, social links) goes straight to the network.
- When the app opens with signal, it posts `'refresh'` to the worker, which quietly
  re-downloads the shell and tools so offline copies stay current.
- Header pill shows `Online` or `Offline · tools ready` (live, via online/offline events).

### `posts.json` (Home and Community tabs)
- Built every 30 min by the Action. `scripts/fetch-posts.mjs` reads three Circle spaces:
  Updates (`2038147`), Community Feed (`2039046`) and Events (`2038148`).
- Shape: `{updated, ok, posts, updates, community, events}`. `updates` and `community`
  hold the latest 5 posts per space, `posts` is the latest 5 across both (Home), and
  `events` is the next 6 events that haven't finished yet, soonest first.
- **Only** these fields may be written. Posts: `title`, `url`, `space`, `space_slug`,
  `published_at`. Events: `title`, `url`, `space`, `space_slug`, `starts_at`, `ends_at`.
  Never post bodies, author or host names, emails or event locations. Never add
  head-office-only spaces (the "HEAD OFFICE ONLY" space group): their titles would
  become public.
- The app still reads an old-shape file (only `posts`) by splitting it on `space_slug`.

### Home tab: greeting
- Before noon the hero says "G'day, legend." in Australia, "Kia ora, legend." in New Zealand and
  "Hey, legend." anywhere else. After that it says "Afternoon" or "Evening" everywhere.
- The country comes from the **phone's time zone** (`morningWord()` in `index.html`), not from the
  Community Hub profile. This needs no worker change or location permission and works offline.
  The Hub's Location field is hidden in Circle, and the franchise territory is free text, so neither
  is reliable. If the time zone is unknown, the greeting falls back to G'day.

### Home tab: "From the community"
- Shows `posts` from `posts.json`. "View all" goes to the Community tab.
- Tapping a post opens the **full post URL without `?iframe=true`** in the Community Hub
  page, with a back arrow to Home. (On a post URL, `?iframe=true` embeds only the
  comment box.)
- If `posts.json` is empty or missing, Home shows "Latest updates unavailable".

### Community tab
- A native overview built from `posts.json`: "Head office updates", "Community feed" and
  "Upcoming events", up to 4 rows each (`COMM_ROWS`), each with a "View all" link to that
  space (`/c/<slug>?iframe=true`). It re-reads `posts.json` when opened if the copy is
  more than 5 minutes old. The lists work offline once loaded, but opening a post needs signal.
- The "Open the full feed" button loads `FEED_URL` (`https://community.nuflow.net/feed`,
  the general feed across every space) in the Community Hub page (`page-hub`, the
  `#commFrame` iframe). `openHub(url, back)` is the one way into that page.
- The hub spaces are **private**. Embedding works because the app and community share
  the `nuflow.net` domain, so the Circle login cookie is first-party.
  Don't move the app off a `nuflow.net` subdomain.
- Tapping the Community tab always returns to the overview.

### Docs tab
- Mirrors James's shared Google Drive folder **DOCUMENTS**
  (`https://drive.google.com/drive/folders/1d0s_qA1aUFUZ3Ay06k122bb3DzEd9kSM`).
  That folder holds shortcuts to four folders: Documents, Processes, Safety Data Sheets
  and Technical Data Sheets. The "Superseded" folder inside Technical Data Sheets is left
  out on purpose.
- The tree lives in the `DOC_TREE` array in `index.html`. Folders have `k` (contents),
  and files have `id` (the Google Drive file ID). Top-level folders also set `c` (colour)
  and `d` (description). `.pdf` is dropped from titles, and items are sorted with
  folders first, then by name.
- **Nuflow folders come first.** Any folder whose name starts with "Nuflow" is listed
  above the others (`nuflowFirst`, applied when a list is drawn, so the arrays can stay
  alphabetical). It applies to folders only, not to files.
- Docs and Marketing share one folder browser, `makeBrowser()`. The two instances live in
  `BROWSERS` (`docs` and `marketing`).
- Files open in the in-app viewer as `https://drive.google.com/file/d/<id>/preview`.
  Drive allows that URL inside an iframe; `/view` doesn't. The files must stay shared
  as "anyone with the link can view".
- **It doesn't update by itself.** When files are added to or removed from Drive,
  `DOC_TREE` must be updated to match. The folder list works offline, but opening a
  document needs signal.
- Tapping the Docs tab returns to the top level. The header back arrow goes up one folder.

### Docs and shop links
- The Online shop and IQ live on Nuhub: `https://nuhub.nuflow.net/` and
  `https://nuhub.nuflow.net/qa` (the `MORE` array).
- `nuhub.nuflow.net` is listed in `NO_FRAME_HOSTS` in `index.html`, so those links
  open in the phone's browser. (The old shop address blocked iframes, and Nuhub is
  assumed to as well until it's tested.)
- To bring the shop in-app, Nuhub would need the header
  `Content-Security-Policy: frame-ancestors 'self' https://app.nuflow.net`,
  then remove it from `NO_FRAME_HOSTS`.

### More tab
- "Learn" (Circle courses) is **greyed out on purpose** with `soon:true`. Leave it
  disabled until James says to switch it on (then remove `soon:true`).
- Marketing: a folder browser like Docs, on its own page. It mirrors the Google Drive
  **Marketing** folder (`https://drive.google.com/drive/folders/1kEBn_jz8zMOmafVXY0w-rTc2GV0BfTkK`:
  Booklets, Branding Guidelines, Brochures, Promotional Material, Pull Up Banners) through
  the `MKT_TREE` array. Same rules as `DOC_TREE`: it doesn't update by itself and the files
  must stay shared as "anyone with the link can view". Extra keys: `x` is the small label
  under a title (files of 10 MB or more show their size, e.g. `'PDF · 78 MB'`), and `u` is
  a plain link instead of a Drive file (used for "Logos, imagery & templates" on the
  Community Hub). Some Drive items are shortcuts: use the **target** file's ID, not the
  shortcut's.
- Appearance: Dark, Light or Auto (Auto follows the phone's setting). See Design.
- Contact us: a "Head office" card (office line + admin@), then the team from the
  `CONTACTS` array in `index.html` (`n` name, `r` role, `e` email, `p` phone). Edit
  that array to update staff details. Responsibilities are left out on purpose.

---

## Design

- Dark-first glassmorphism UI, Montserrat, with a light theme as an option.
- **Light / dark:** the choice is saved on the phone as `nf_theme` (`dark`, `light` or
  `auto`; dark when unset). A script at the top of `<head>` sets `data-theme` on `<html>`
  before the first paint, and light colours live in the `:root[data-theme="light"]` block
  at the end of each stylesheet. The dark look is the base, so only add overrides there.
- The splash, sign-in, header, hero cards, page intros, viewer header and the tools'
  result cards **stay navy in both themes**. The embedded logo has white lettering, so it
  must always sit on navy.
- For coloured text, use `var(--accent)` (and `--ok`, `--warn`, `--bad` in the tools)
  rather than a bright product colour. These have darker twins in the light theme, so
  the text stays readable on white.
- Icons on coloured tiles are navy. Tiles in a dark colour (`DARK_TILES`: navy, pine,
  HTAR) get white icons.
- Colour tokens in `:root`, including:
  `--blueliner #4DC8ED`, `--nugreen #58A345`, `--pressureline #F7941D`,
  `--redline #F0534E`, plus `--nuvline` and `--nublue`.
- Product colours mean something: Redline red belongs to Redline, Pressureline
  orange to Pressureline, and so on. Don't reuse a product colour for an unrelated item.
  (Some existing items still use the product palette for variety, e.g. orange on cure
  times, safety documents and Marketing, and orange for the offline dot. Red is no
  longer used outside Redline.)
- Keep new screens consistent with existing components (cards, row items, pills).

---

## Testing

- Syntax-check the inline JS (extract `<script>` blocks and run `node --check`),
  plus `node --check sw.js`.
- Serve locally (`python3 -m http.server`) with a stub `posts.json` and test at
  ~400×860 in a headless browser. To get past sign-in, put a stub session in
  localStorage (`nf_auth_v1` = `{"session":"x","member":{"email":"a@b.c"},"checkedAt":<now>}`).
  Then check:
  - every tool opens in the viewer
  - with the network switched **off** after first load, the tools still open and
    the pill shows offline
  - the app and each tool in **both** themes (set `nf_theme` to `light` or `dark` in
    localStorage)
  - no console errors

---

## Roadmap (context, not current tasks)

- **Members-only sign-in: now live** (see "Sign-in" above). It uses Circle Headless
  Auth, Cloudflare Workers and Resend. Next step: keep the worker source in version
  control.
- **Native app:** Capacitor (Ionic) builds for iOS and Android, replacing the old
  Gappsy app (pulled from Google Play in Jul 2025). Keep the web app
  Capacitor-friendly: relative paths, no server-only features.
- **One login** for Shop, IQ and Community Hub, with SSO across Circle, Nuhub and the app.
- **Nuflow IQ rebuild** (job logging, products used, GPS/address, warranty
  generation): planning stage only. Don't start building unless James asks.
