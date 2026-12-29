# Bechedaw.com — Server

REST API for Bechedaw.com, a community marketplace for pre-owned goods.

**Live API:** https://bechedaw-server-henna.vercel.app
**Client site:** https://bechedaw-client-sigma.vercel.app

## Features

- JWT verification (BetterAuth JWKS) with role-based middleware
- Listing search, filtering, sorting and pagination using MongoDB queries
- Seller and listing approval, and seller applications
- Product management with ImgBB image hosting
- SSLCommerz sandbox payment with server-side validation
- Order status flow, reviews (one per delivered order) and wishlist
- Admin user moderation
- Gemini-powered assistant that recommends only real listings

## Test accounts

| Role  | Email           | Password   |
| ----- | --------------- | ---------- |
| Admin | admin@gmail.com | Admin12345 |

## Main endpoints

| Method                 | Path                             | Access                   |
| ---------------------- | -------------------------------- | ------------------------ |
| GET                    | /api/listings, /api/listings/:id | Public                   |
| POST                   | /api/assistant                   | Public                   |
| GET, POST              | /api/orders                      | Logged in                |
| POST                   | /api/reviews, /api/apply         | Logged in                |
| GET, POST, PUT, DELETE | /api/manage                      | Admin or approved seller |
| GET, PATCH, DELETE     | /api/admin/\*                    | Admin                    |

## Tech stack

Node.js, Express, MongoDB

**npm packages:** express, mongodb, jose, cors, dotenv

## Run locally

```bash
npm install
npm run dev
npm run seed   # optional sample data
```

Create `.env`:

```env
MONGODB_URI=
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000
SSL_STORE_ID=
SSL_STORE_PASSWORD=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
IMGBB_API_KEY=
```
