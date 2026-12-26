# YLA PROJECT — Youth Leadership & Advancement

A trilingual (English · Русский · O‘zbek) youth platform. Members can:

- create a profile;
- choose the directions where they want support;
- sign up for events and volunteering;
- use the GPA, grade and IELTS calculators;
- download their YLA member card.

**Live site (after GitHub Pages is turned on):** https://7s8.github.io/YLA-PROJECT/

## Sections
Dashboard · Profile and member card · AI Assistant · Programs (8 directions) · Calculators · Free AI models · Mentors · Opportunities · Startup & Innovation · Research · Events · Volunteering · Community · News · Partners · Contact · Admin.

## How this GitHub version works
- It is a static site with no server.
- Profiles, registrations and admin changes are saved **only in the visitor's own browser** (localStorage). The data is not shared between people or devices.
- Admin panel: open the site with `?admin` in the address, for example `https://7s8.github.io/YLA-PROJECT/?admin`. Changes made there are saved only in that browser too.
- The AI assistant and reading grades from an uploaded file need the Claude version of the site. Here, the AI page points to the free AI models section instead.
- Events, news, mentors and opportunities start with sample entries, which are marked "sample".

## Run it on your computer / Запуск на компьютере
The site needs no install and no build. In this folder run:

```
npm run dev
```

(or directly `python3 -m http.server 8000`), then open http://localhost:8000. Without Python use `npm run dev:node`. Do not open `index.html` by double-click: the 3D figures only load through a local server.

## Files
- `index.html`: page layout and styles.
- `app.js`: the application.
- `i18n.js`: all texts in three languages.
- `standalone.js`: local storage for the GitHub version.
- `styles.css`: the design system (grey paper, charcoal footer, lilac and warm accents, pill buttons, mono labels).
- `stage.js`: the 3D scene with the two figures on the home page and in the footer.
- `models/human_v5.lite.glb`: the two-figure model, reused from voyc.ai with permission confirmed by the YLA owner.
- `vendor/three/` and `vendor/draco/`: the three.js library (MIT) and the Draco decoder the model needs.
- `img/hero-stream.svg`: the line artwork behind the figures.
- `fonts/` and `fonts.css`: self-hosted open fonts (Manrope, Cormorant Garamond, Fira Mono, plus Playfair Display and Montserrat).
- `logo.png`, `logo-cream.png` and `favicon.png`: the YLA logo.

## Design notes
- The look follows https://voyc.ai/. The two commercial VOYC typefaces (Area Normal, Tartuffo) are not included: they are licensed by their foundries and have no Russian letters. Manrope and Cormorant Garamond italic take their place.
- If a browser cannot run WebGL, the figures stay hidden and the rest of the page works as before.
- With "reduce motion" switched on in the system, the figures stand still.

## Front-end notes (redesign)

- `perf.js` picks a quality tier: `full`, `lite` (native scroll, 30 fps 3D at 1x) or `static` (picture instead of 3D). It steps down by itself if frames drop. Force it with `?q=full|lite|static`.
- `scroll.js` — smooth scroll (Lenis) and the section layering. `showcase.js` — programme halftone, member card story, Mac demo.
- Lenis loads from jsDelivr and fonts from Google Fonts; without them the site falls back to native scroll and local fonts.
- Sign-in with Google / Telegram needs `YLA_GOOGLE_CLIENT_ID` / `YLA_TELEGRAM_BOT` in `index.html`.

## Security and handover notes
- This GitHub Pages build has no trusted server. The admin password check and `?admin` gate run in public JavaScript and can be bypassed; they are not access control. Do not put private member data or secrets in this deployment.
- The GitHub publishing token is entered by an administrator in their browser. Keep it scoped to this repository and Contents read/write only. “Remember on this computer” is optional and off by default; prefer session-only storage, especially on shared devices.
- A visitor-provided Google AI key is stored in that browser and sent to Google for assistant requests. Do not enter keys on shared devices.
- The standalone registration, profile, messages and requests are local to each browser. The YLA team cannot see them unless the app is connected to a trusted backend.
- Keep real credentials and API tokens out of the repository. The social-login IDs in `index.html` are empty placeholders.
# YLA
