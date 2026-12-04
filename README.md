# 🎅 Santaleloganta

A private, no‑login Secret Santa website for friends. Bilingual (English / ಕನ್ನಡ), fully static, hostable on GitHub Pages for free.

The organizer adds friends, sets a budget and exclusions, draws names, and shares a **private link** with each friend. Each link reveals only that one person's match.

## ✨ Features

- **Setup wizard** – event name, budget + currency, exchange date, message
- **Participants** with wishlists, bulk paste, auto‑save draft in the browser
- **Exclusions** – couples/siblings who shouldn't draw each other (works both ways)
- **Secure draw** – `crypto.getRandomValues`, single closed loop (nobody draws themselves)
- **Private links** – match encoded in the URL, copy / copy‑all / WhatsApp share, JSON backup
- **Reveal page** – tap the 3D gift box, confetti, receiver's name + wishlist + budget + date
- **English + Kannada** toggle (friend sees the organiser's language by default)
- **Festive UI** – aurora background, snowfall, animated gift, glass cards, mobile‑first

## 📁 Structure

```
santaleloganta/
├── index.html        # Organizer: setup → draw → links
├── reveal.html       # Participant: private reveal page (?t=…)
├── css/style.css     # Theme & animations
├── js/config.js      # ⚙️ Admin config (budget default, currency, language, snow)
├── js/i18n.js        # English / Kannada strings
├── js/core.js        # Token encoding, draw algorithm, snow, confetti, i18n runtime
├── js/app.js         # Organizer wizard logic
├── js/reveal.js      # Reveal page logic
├── assets/favicon.svg
└── .nojekyll
```

## 🚀 Deploy to GitHub Pages

1. Create a new repository on GitHub (e.g. `santaleloganta`).
2. Upload **all files in this folder** (keep the folder structure).
3. Repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main` / root → Save.
4. Your site will be live at `https://<username>.github.io/santaleloganta/`.

Or from the command line:

```bash
cd santaleloganta
git init
git add .
git commit -m "Santaleloganta – Secret Santa site"
git branch -M main
git remote add origin https://github.com/<username>/santaleloganta.git
git push -u origin main
```

Then enable Pages in repo settings as above.

## ⚙️ Changing the budget / defaults after deployment

Edit **`js/config.js`**:

```js
defaultBudget: 500,     // default budget shown for a new game
defaultCurrency: "₹",   // ₹ $ € £ ¥ …
defaultLanguage: "en",  // "en" or "kn"
snowLevel: 2            // 0 off · 1 light · 2 normal · 3 blizzard
```

Commit & push — GitHub Pages redeploys automatically. The organizer can also change the budget for any individual game directly in the setup wizard; it is embedded in the links that get shared.

> Note: links already shared contain the budget at the time of the draw. If you change the budget later, redraw and reshare (or just tell everyone 🙂).

## 🔒 Privacy

Nothing is sent to any server. Names and matches live only in the organizer's browser (auto‑saved draft) and inside each private link. Each link contains only that one person's match, lightly scrambled so it can't be read by glancing at the URL.

## 🧪 Run locally

Just open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 8080
# → http://localhost:8080
```

---

Made with ❤ for friends who love surprises.
