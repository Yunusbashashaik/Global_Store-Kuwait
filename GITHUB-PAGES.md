# GitHub Pages vs GoDaddy

Code lives on **`main` only**. There is no `gh-pages` deploy.

## GitHub Pages (static preview)

URL: **https://yunusbashashaik.github.io/Global_Store-Kuwait/**

Do not open `https://yunusbashashaik.github.io/` — that is not this repo.

1. Open **https://github.com/Yunusbashashaik/Global_Store-Kuwait/settings/pages**
2. **Build and deployment** → **Source:** **Deploy from a branch**, **main**, **/ (root)**
3. Save
4. Push to **`main`** (or Actions → **Deploy site on main** → Run workflow)
5. Open the URL above

The workflow builds the storefront and commits generated static files on main. Pages is a **static** preview, not the live catalog database. It has no Node `/api`. Admin login and complaint SMTP need GoDaddy (or any Node host).

## GoDaddy (Node.js) — this is the live store

Use **`main`**. Node builds the site at `/` and serves the API.

1. Application Manager → Register Application  
2. Application root = this repo folder (the folder that contains `app.js`)  
3. Application URL = your domain root (not a static `public_html` copy of `client/dist`)  
4. Startup file: **`app.js`**  
5. Node 20+  
6. In that folder:
   ```bash
   git pull origin main
   npm install
   npm run build
   ```
7. Restart the application  
8. Check `https://YOUR-DOMAIN/api/health` — must show `"ok": true`

`npm run build` uses base `/` so it matches a real domain. Do **not** set `VITE_BASE_PATH=/Global_Store-Kuwait/` on GoDaddy.

The starter catalog and bundled artwork are in `shared/defaultServices.js` and `client/public/service-images/`. Existing live services and settings are persisted in the configured database; redeploying does not replace them.

To update the live catalog later, use the existing Admin Panel; no source edit or reseeding is required.
