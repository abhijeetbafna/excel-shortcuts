# Excel Shortcut Keys

A fast, offline-ready, OS-aware Excel reference web app for **macOS**, **Windows**, and **Excel for the Web** — built with zero runtime dependencies using native ES modules.

## Key Features

- **110+ OS-Aware Shortcuts:** Side-by-side `Windows`, `macOS`, and `Excel for the Web` bindings, sequence indicators (`Alt then H then O`), browser-hijack warnings, and Mac custom keybinding workarounds.
- **96+ Excel Formulas:** Version filtering (`Excel 365`, `2019+`, `Classic`), EN/DE/ES/FR localized function names, comma vs. semicolon argument separators, and an interactive **Guided Formula Builder**.
- **Error Decoder:** Causes, fixes, and cross-linked formulas/shortcuts for `#N/A`, `#SPILL!`, `#VALUE!`, `#REF!`, `#NAME?`, `#DIV/0!`, `#NUM!`, and `#CALC!`.
- **Muscle-Memory Trainer:** Free practice and **60-Second Timed Challenge** with live keystroke capture, directional arrow matching, streak tracking, and missed-item review.
- **Live Formula Sandbox:** Interactive 5×4 grid evaluating `SUM`, `AVERAGE`, `IF`, `XLOOKUP`, `VLOOKUP`, `INDEX`/`MATCH`, `FILTER`, `UNIQUE`, `SORT`, `TEXTJOIN`, nested formulas, and dynamic array spill outputs.
- **Excel Helper:** Deterministic client-side assistant for instant formula syntax, shortcut lookups, error explanations, and formula comparisons.
- **My Cheat Sheet:** Pin favorite shortcuts and formulas locally, export to Markdown or JSON, import JSON, and print/save as PDF.
- **Quick Jump (`Cmd/Ctrl + K`):** Instant command palette across all shortcuts and formulas.
- **PWA & Privacy-First:** Works offline via Service Worker (`sw.js`), stores preferences only in `localStorage`, and uses zero analytics or tracking cookies.

## Project Structure

```text
excel-shortcut-keys/
├── index.html              # App shell, CSP, SEO/OG/JSON-LD metadata
├── 404.html                # Branded fallback page
├── privacy.html            # Client-side privacy policy
├── terms.html              # Terms of use & trademark notice
├── favicon.svg             # Minimal brush-stroke brand mark
├── og-image.svg            # Social preview card
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Offline-first Service Worker cache
├── robots.txt              # Crawler rules
├── sitemap.xml             # Sitemap
├── styles/main.css         # Theme tokens, layout, responsive & print styles
├── data/
│   ├── shortcuts.js        # 110+ shortcuts across Windows, macOS, Web
│   ├── formulas.js         # 96+ formulas with syntax args & examples
│   ├── locales.js          # EN, DE, ES, FR formula translations
│   └── errors.js           # 8 Excel error decoders
├── js/
│   ├── app.js              # State, URL sync, focus & event delegation
│   ├── views.js            # Pure HTML template renderers & escaping
│   ├── search.js           # Weighted fuzzy search
│   ├── sandbox.js          # Safe client-side formula evaluator
│   ├── trainer.js          # Keystroke capture & 60s challenge logic
│   └── bot.js              # Deterministic Excel Helper matcher
└── tests/
    └── test.html           # Automated browser validation suite
```

## Running Locally

Serve the directory with any static HTTP server (Python 3 example):

```bash
python3 -m http.server 8766
```

- App: `http://localhost:8766/`
- Test Suite: `http://localhost:8766/tests/test.html`
