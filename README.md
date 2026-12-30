<div align="center">

# 🧰 Tool Box

**A 100% client-side pentest toolkit — open one HTML file and go.**

Paste raw requests, forge CSRF proof-of-concepts, decode and edit JWTs, test clickjacking,
search known vulnerabilities, browse payloads, and scribble notes — all locally in your browser.
Nothing is uploaded. Nothing to install. No build step.

![No build step](https://img.shields.io/badge/build-none-8b5cf6)
![Runs from index.html](https://img.shields.io/badge/runs_from-index.html-22c55e)
![Privacy](https://img.shields.io/badge/privacy-100%25_local-f59e0b)
![Stack](https://img.shields.io/badge/stack-vanilla_HTML_CSS_JS-3b82f6)

</div>

---

## ✨ Tools

| Tool | What it does |
|---|---|
| **CSRF PoC Generator** | Paste any raw HTTP request (urlencoded, multipart, JSON, XML, text) and generate a standalone CSRF PoC — HTML form, fetch, or text/plain — ready to download or copy. |
| **Req ↔ cURL** | Convert a raw request into a Bash or PowerShell cURL command, or paste a cURL command and get the raw request back. Essential-headers-only and cookie switches included. |
| **JWT Decoder** | Decode header/payload/claims, flag weak configs (expiry, `alg=none`, suspicious `kid`, sensitive claims) and **edit** the decoded JSON — the token re-encodes live. Verify HS\* signatures or RS256 (JWK) locally via WebCrypto. Built-in **epoch converter** popup with timezone search. |
| **Clickjacker** | Load any URL in a frame and test clickjacking protection. Transparent decoy-overlay mode (opacity + X/Y offsets), URL prefill parameters, frame-buster bypass sandbox toggle, and a one-click **Copy basic clickjacking PoC**. |
| **Notepad** | Multi-tab scratchpad (new/switch/close/rename tabs, copy, download `.txt`). Auto-saves in your browser only — notes never leave your machine. |
| **Payload Browser** | 344 built-in payloads across 9 collections (XSS, SQLi, Command Injection, CRLF, Format String, LDAP, SSTI, XMLI, HTML). Search, copy, add/edit/delete sections and payloads, drag to reorder, import `.txt` files or a whole folder. |
| **Resources** | Curated pentest references with categories, favourites, filtering, and add/edit/delete — including copyable local file paths for your own notes/tools. |
| **Vulnerability Finder** | Type a name + version in *any* format (`lodash@4.17.20`, `PHP 8.1`, `openssl 1.1.1k`…) and search known vulnerabilities via OSV + NVD (CPE range matching), with the latest release version and an outdated/up-to-date verdict. |

## 📸 Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/csrf.png" alt="CSRF PoC Generator"><br><sub><b>CSRF PoC Generator</b> — raw request in, PoC out</sub></td>
<td width="50%"><img src="docs/screenshots/jwt.png" alt="JWT Decoder with epoch converter"><br><sub><b>JWT Decoder</b> — editable decoded JSON + epoch converter</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/clickjacker.png" alt="Clickjacker"><br><sub><b>Clickjacker</b> — transparent frame over a decoy button</sub></td>
<td width="50%"><img src="docs/screenshots/payload.png" alt="Payload Browser"><br><sub><b>Payload Browser</b> — 344 default payloads, import &amp; edit anything</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/vulnerability.png" alt="Vulnerability Finder"><br><sub><b>Vulnerability Finder</b> — OSV + NVD results with severity &amp; fixed versions</sub></td>
<td width="50%"><img src="docs/screenshots/notepad.png" alt="Notepad"><br><sub><b>Notepad</b> — multi-tab scratchpad, saved locally</sub></td>
</tr>
</table>

## 🚀 Quick start

1. Clone or download this repository.
2. Open **`index.html`** in Chrome or Edge (double-click works — it's a plain `file://` page).
3. That's it. No server, no dependencies, no build.

**Optional — live payload sync over HTTP:** serve the *parent* folder over HTTP and keep your
payload `.txt` files in a sibling `Payloads/` folder next to `Tool Box/`. The Payload Browser
then auto-syncs those source files. On `file://` the built-in defaults are used instead.

## 🎨 Customisation

Settings live on their own page and apply instantly:

- **Themes** — Dark, Light, and System (follows your OS), with a **custom accent colour** HSL mixer whose hue also tints the neutral surfaces (panels, buttons, boxes)
- **Wallpaper** — your own image with adjustable box blur, grain, and a glass-tint customiser (hue / lightness / transparency)
- **Fonts** — 22 built-in families plus a **+ Custom font…** entry for any locally installed font, and a separate font-colour HSL mixer that adapts automatically per theme
- **Collapsible sidebar** — click the **Tool Box** logo to collapse/expand; the state persists. The logo automatically changes colour based on the theme — white on dark backgrounds and black on light backgrounds for optimal contrast.
- **Flicker-free loads** — your theme is applied before first paint

Settings persist across browser restarts (mirrored into IndexedDB, since `file://` pages lose
`localStorage` on close) — hit **💾 Save settings** after customising to lock everything in.

## 🔒 Privacy

- Every tool runs **100% locally**. Requests, tokens, payloads, and notes never leave your browser.
- JWT verification happens locally via WebCrypto — secrets and keys never leave the page.
- Notepad notes exist only in your browser's storage. They are **never** synced or committed anywhere.
- The only outgoing network calls are the ones you trigger: Vulnerability Finder queries OSV/NVD
  (plus registry latest-version lookups), Clickjacker loads the URL you enter, and Google Fonts CSS.

## 🧱 Tech stack

- Vanilla HTML + CSS + JavaScript (classic scripts, no framework, no bundler, no dependencies)
- WebCrypto for JWT signature verification · `Intl` for timezone-aware epoch conversion
- LocalStorage + IndexedDB (`settings-store`) so settings/payloads survive `file://` reopen
- OSV and NVD APIs for vulnerability data

## 📁 Project structure

```
Tool Box/
├── index.html          # all tool pages & settings UI
├── css/
│   └── style.css       # theme variables, glass/wallpaper, components
├── js/
│   ├── settings-store.js   # IndexedDB-backed settings persistence
│   ├── helpers.js          # shared helpers
│   ├── theme.js            # themes, accent, wallpaper/glass, fonts
│   ├── nav.js              # sidebar navigation + save settings
│   ├── csrf.js             # CSRF PoC generator
│   ├── curl.js             # request ↔ cURL converter
│   ├── jwt.js              # JWT decoder/editor + epoch converter
│   ├── clickjacking.js     # Clickjacker
│   ├── notepad.js          # multi-tab notepad
│   ├── payload-data.js     # embedded default payload seed (v4)
│   ├── payload-browser.js  # payload browser + sync
│   ├── resources.js        # resources & favourites
│   ├── vulnerability.js    # OSV + NVD vulnerability search
│   └── app.js              # init
└── docs/
    └── screenshots/    # README images
```

---

<div align="center">
<sub>Tool Box — a private pentest toolkit that lives in a single page. Paste, generate, decode, frame, search, note. 🔧</sub>
</div>
