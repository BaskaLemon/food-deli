# NomNom: food delivery storefront

[![CI](https://github.com/BaskaLemon/food-deli/actions/workflows/ci.yml/badge.svg)](https://github.com/BaskaLemon/food-deli/actions/workflows/ci.yml)

**Live:** https://food-deli-seven.vercel.app

A food delivery web app built solo with Next.js. Customers browse dishes by category, add them to a cart, and order to their address. Admins manage the menu and update order status.

## Features

- Sign up, sign in and password reset by email (JWT in an httpOnly cookie)
- Menu browsing by category, cart, checkout and order history
- Admin dashboard: orders with date filters and bulk status updates, menu and category editor, image upload
- Order totals are calculated on the server from database prices

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL (Neon) · Prisma · Zustand · Vercel Blob · Jest · Playwright · GitHub Actions

## Testing

| Layer | Tool | What it covers |
| --- | --- | --- |
| Unit | Jest | Auth helpers, cart logic, order pricing and validation |
| API | Jest | Every route handler, with the database mocked: auth, orders, and admin-only access on all write routes |
| End to end | Playwright | Sign up → sign in → add to cart → checkout in a real browser against a real Postgres database, plus admin page and API protection |

```bash
bun run test            # unit + API tests
bun run test:coverage   # same, with a coverage report
bun run build && bun run test:e2e   # end-to-end (needs DATABASE_URL pointing at a throwaway database)
```

Every push and pull request runs lint, type checks, unit tests and the Playwright suite on GitHub Actions, against a fresh Postgres 16 service container.

### Bugs the tests caught

Writing the tests surfaced these, and each now has a test that fails if it comes back:

- **Anyone could create, edit or delete dishes and categories, or upload files.** Those routes never checked for an admin. They now return 401/403 unless the caller is an admin.
- **`GET /api/orders/:id` returned every order in the database, including each user's password hash, with no login.** It now returns only the signed-in user's own order.
- **The browser decided the order total.** A customer could send `total: 0.01`. The server now prices each item from the database and ignores client prices.
- **The delivery address was never saved** on orders, because the migrations had drifted from the schema. A catch-up migration fixes the column names.
- **Sign-up returned the password hash** in its response, and sign-in told attackers which emails were registered. Both fixed.
- **The menu editor page (`/food-menu`)** wasn't covered by the admin-only middleware. Now it is.

## Running locally

```bash
bun install
cp .env.example .env    # then fill in the values
bunx prisma migrate deploy
bun dev
```

Environment variables:

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail account used to send password reset emails |
| `NEXT_PUBLIC_APP_URL` | Public URL, used in reset links |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for image uploads |
