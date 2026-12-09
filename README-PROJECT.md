# Ceylon Crown Tea – E-Commerce Website

A full-stack e-commerce website for **Ceylon Crown Tea Factory** (Group 07, IS3109 Digital Innovation).
Content comes from the Group 07 Business Plan; colours, logo, product photos and contact details come from the promotional leaflet.

| Part | Technology |
|---|---|
| Website | React 18 + TypeScript + Vite + Tailwind CSS |
| Backend API | Node.js + Express (REST, JWT sign-in, bcrypt passwords) |
| Database | MySQL (tables and sample data created automatically) |

## Run it (Mac)

```bash
brew services start mysql     # Homebrew MySQL: root user, no password
npm run build                 # from the project folder – installs and builds everything
npm start                     # website + API on http://localhost:8080
```

Staff login: `admin@ceyloncrowntea.lk` / `CrownAdmin123!`. Customers can buy without an account.
To put it online, follow **DEPLOY.md** (Railway, or Render + Aiven).

### Two data modes

- **Live mode:** when the website can reach the backend, everything (accounts, orders, stock, quotes, batches) is saved in **MySQL** and shared by all visitors. The footer shows *"Live – connected to MySQL database"*.
- **Demo mode:** if the website is opened without a backend (e.g. as a static file or preview), it still works fully but saves data only in that browser. The footer shows *"Demo mode"*.

## Features

| Area | Features |
|---|---|
| Guest shopping | Buy without logging in: browse, add to cart and **check out as a guest**; **Track order** by order number + email. Guest orders appear in *My orders* if the guest later registers with the same email |
| Sign-in | 5-second photo slideshow with animated text; **Tea lover**, **Business** and **Staff** accounts; bcrypt-hashed passwords; JWT sessions |
| Home / shop | Full-width hero banner (photos change every 5 s, text animates in); "Why Ceylon Crown"; categories; search, filter and sort; process section; contact band |
| Product page | Pack-size picker, quantity, live stock, tasting notes |
| Cart & checkout | Multi-item cart; **server-side pricing** (the browser cannot change prices); free delivery over LKR 7,500; automatic wholesale discounts; stock checked and reduced on every order |
| My account | Order history with status, **Order again**, profile picture, password change |
| Wholesale desk | Bulk quote requests, volume pricing, staff replies |
| Admin dashboard | Sales analytics, low-stock alerts, order status updates, quote replies, product/stock/category editor, **batch & quality register**, staff accounts |

## Editing content

- Sample products, prices and categories: `backend/db.js` (loaded on first start) – after that, edit them in the admin dashboard
- Demo-mode products and contact details: `frontend/src/data.ts`
- Hero slideshow images and headlines: `heroSlides` in `frontend/src/App.tsx`
- Colours and fonts: `frontend/src/styles.css`
- Images: `frontend/public/images/` (keep the file names to swap photos)
- Business rules (delivery fee, wholesale tiers): top of `backend/server.js` and `frontend/src/data.ts`

All prices are illustrative academic figures from the business plan, and payments are simulated – no real money is taken.
