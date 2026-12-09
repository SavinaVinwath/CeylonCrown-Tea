# Deploying Ceylon Crown Tea (website + backend + MySQL)

The project is one Node.js app: the **backend (Express) serves the website and the API from the same address**, so you deploy it once and get one URL.
When it starts, it **creates its own MySQL tables, loads the 8 sample teas and creates the admin account**, so you never need to run SQL by hand.

```
Ceylon-Crown-Tea-Website/
├── package.json        ← root scripts the host uses:  npm run build  /  npm start
├── frontend/           ← React website (built into frontend/dist)
└── backend/            ← Node.js + Express API (server.js, db.js)
```

---

## 1. Run it on your Mac first

```bash
brew install node mysql            # skip what you already have
brew services start mysql          # Homebrew MySQL: user root, no password

cd Ceylon-Crown-Tea-Website
npm run build                      # installs everything and builds the website
npm start                          # starts website + API on http://localhost:8080
```

Open **http://localhost:8080**. The footer should say **"Live – connected to MySQL database"**.
Staff login: `admin@ceyloncrowntea.lk` / `CrownAdmin123!`

If your MySQL root user has a password, copy `backend/.env.example` to `backend/.env` and change `DB_URL`, e.g.
`DB_URL=mysql://root:YourPassword@localhost:3306/ceyloncrown`

**While editing the design**, run the API and the website separately for instant reloads:
```bash
npm run dev:api      # terminal 1 – API on :8080
npm run dev:web      # terminal 2 – website on :5173 (talks to the API automatically)
```

---

## 2. Put the project on GitHub

In VS Code: **Source Control → Publish to GitHub** (private is fine). The included `.gitignore` keeps out `node_modules`, `dist` and `.env`.

---

## 3A. Deploy on Railway (recommended – app + MySQL together)

Railway offers a free trial and then a paid plan; check current pricing at railway.com.

1. **railway.com → New Project → Deploy from GitHub repo** → choose your repository.
   Leave **Root Directory** empty (the project root). Railway runs `npm run build` and `npm start` from `package.json`.
2. In the same project: **+ Create → Database → MySQL**.
3. Open your app service → **Variables → Raw Editor**, paste, and replace the secret:
   ```
   DB_URL=${{MySQL.MYSQL_URL}}
   JWT_SECRET=paste the output of: openssl rand -base64 48
   ADMIN_EMAIL=admin@ceyloncrowntea.lk
   ADMIN_PASSWORD=choose-a-strong-password
   ```
   (`${{MySQL.MYSQL_URL}}` means "use the MySQL service's connection string". Type it exactly.)
4. **Settings → Networking → Generate Domain** (port `8080` if asked).
5. When the deployment shows **Active**, open `https://<your-app>.up.railway.app`.
   - Footer shows **Live – connected to MySQL database**
   - `https://<your-app>.up.railway.app/api/health` returns `"status":"ok"`

## 3B. Deploy on Render + Aiven (free tiers)

Render does not host MySQL, so the database comes from Aiven.

1. **aiven.io** → Create service → **MySQL → Free plan**. When it is running, copy the **Service URI** (it starts with `mysql://avnadmin:...`).
2. **render.com → New → Web Service** → connect your GitHub repository.
   - **Root Directory:** leave empty
   - **Runtime:** Node
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Instance type:** Free (sleeps when unused – the first visit after a break takes about a minute)
3. **Environment** variables:
   ```
   DB_URL=<your Aiven Service URI>?ssl=true
   JWT_SECRET=<openssl rand -base64 48>
   ADMIN_PASSWORD=choose-a-strong-password
   ```
   If the Aiven URI already ends with `?ssl-mode=REQUIRED`, keep it as it is instead of adding `?ssl=true`.
4. **Create Web Service** → wait for **Live** → open `https://<name>.onrender.com`.

---

## API reference

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/health` | anyone | Server + database check |
| GET | `/api/products`, `/api/products/:id`, `/api/categories` | anyone | Catalogue |
| POST | `/api/auth/register`, `/api/auth/login` | anyone | Accounts (returns a JWT) |
| GET | `/api/auth/me` · POST `/api/auth/change-password` | signed in | Profile / password |
| POST | `/api/orders` | anyone (guest or signed in) | Place order – prices, discount, delivery and stock are calculated on the server |
| GET | `/api/orders/track?id=&email=` | anyone | Track an order |
| GET | `/api/orders/mine` · DELETE `/api/orders/:id` | customer / business | Order history |
| POST | `/api/enquiries` · GET `/api/enquiries/mine` | business | Wholesale quote requests |
| GET/PATCH | `/api/admin/orders`, `/api/admin/enquiries` | staff | Manage orders & quotes |
| POST/PATCH/DELETE | `/api/admin/products`, `/api/admin/categories` | staff | Catalogue & stock |
| GET/POST/PATCH | `/api/admin/batches` | staff | Batch & quality register |
| GET/POST | `/api/admin/accounts`, `/api/admin/staff` | staff | Accounts & staff logins |

## Database tables

`users`, `categories`, `products`, `product_sizes`, `orders`, `order_items`, `enquiries`, `batches` (created automatically in `backend/db.js`).

## Troubleshooting (check the deploy logs)

| Message | Fix |
|---|---|
| `Could not start – database error: connect ECONNREFUSED` | MySQL is not running / `DB_URL` host is wrong |
| `Access denied for user` | Wrong user or password in `DB_URL` |
| `Unknown database` | Create it, or use the database name your host gives you |
| Footer says **Demo mode** on your live site | The website cannot reach `/api/health` – check the backend logs |
| `vite: not found` during build | Use the root `npm run build` (it installs the website's build tools) |
