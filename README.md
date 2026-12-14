# MONETA

MONETA shows how much of this month's budget is left when your money is spread across
several bank cards and cash. Upload your Kaspi Gold and Halyk card PDF statements, add the
cash you spent, and get one total with spending by category, the remaining budget and the
dates every source covers.

No bank login is needed. Statements are read once and never stored.

## Features

- **Statement import.** Kaspi Gold and Halyk card PDF statements are parsed on upload. The
  file is processed in memory and discarded; only the transactions are kept, with card and
  account numbers masked to their last four digits.
- **Complete imports or none.** A row that starts with a date but can't be read rejects the
  whole file instead of being skipped, and a Kaspi statement whose own summary
  ("Покупки - 10 800,00 ₸") disagrees with the rows read is rejected too. The message says
  what happened and what to upload instead; nothing is saved.
- **Common coverage date.** Every account must be covered from the first day of the month.
  The overview runs to the last date that all accounts cover, so a newer statement from one
  bank never makes the total look smaller than it is.
- **Cash that is counted on purpose.** The cash amount has no default: a blank field blocks
  the calculation, an explicit 0 is accepted. Cash spent after the common date can be
  recorded separately.
- **No silent deletions.** Re-uploading the same statement adds nothing. Rows that look like
  duplicates, and transfers that look like they moved between your own accounts, are shown
  to you to confirm. The total stays hidden until every question is answered. ATM
  withdrawals are never counted as purchases.
- **Own transfers with one account.** When the other bank isn't in the review, no pair can
  be found, so a transfer to your own card would look like spending. Press **Mine** on the
  row: it stays in the list but counts 0 in spending and income. **Undo** restores it.
- **Overview.** Remaining budget, total spent, income, spending by category and by day,
  the full transaction list, and the rows after the common date kept outside the total.
- **Category details.** Choose a category in the chart or the list under it to see the
  transactions behind its amount for the review's period (`?category=` in the URL, so the
  view can be shared and reloaded). Cash has no individual transactions and says so.
- **Editable categories.** Changing a category moves money between categories; the total
  stays the same.
- **Review history** per month, and **Delete my data**, which removes the account,
  transactions, every review and the analytics events.
- **Learn.** 5 thirty-second "Money Minute" videos (saving, budgeting, an emergency
  fund, compound interest, diversification) and 15 short money tips shown one at a time
  (arrows, ← → keys or swipe), with a tip of the day on the overview. Tips can be hidden. General education, not personal advice. The
  section is behind a build-time toggle: `VITE_FEATURE_LEARN=false` leaves it out.
- **Finance news.** Today's finance headlines for Kazakhstan (the tenge, the National Bank
  base rate, inflation, gold, deposits, investing and prices) on a **News** page, with a
  topic filter, and as a short block of three headlines at the top of the overview and at
  the end of the Learn page. On the overview the three headlines are cards with a picture
  and a one-line summary (swiped sideways on phones); elsewhere they are a plain list. Each
  headline shows its source and time and opens the publisher's site in a new tab.
  Headlines are in the language chosen in MONETA, from public news sources with no API key
  and no machine translation:

  | Language | Headline list | Overview cards |
  |---|---|---|
  | English | Google News search, English edition | Bing News search, English |
  | Русский | Google News search, Russian edition | Bing News search, Russian |
  | Қазақша | Bing News search, Kazakh, then Russian headlines if there are fewer than 6 | Bing News search, Kazakh, then Russian if there are fewer than 3 |

  Google News has no Kazakh edition (it answers with its Russian one), so Kazakh comes
  from Bing. A note says when some headlines are in Russian. Each feed is downloaded only
  when someone opens news in that language, then cached by the backend for 30 minutes for
  everyone; the browser keeps each language's news too, so switching back is instant. If a
  download fails, the last good copy (up to a day old) is shown, then English falls back to
  Russian, and only then does the page say news is unavailable. Only the title, source,
  time, link and (for the cards) a summary line and thumbnail link are kept. Thumbnails
  load from `www.bing.com` without a referrer. MONETA adds no advice of its own.
  `VITE_FEATURE_NEWS=false` leaves it out.
- **Markets (Yahoo Finance).** Exchange rates against the tenge (dollar, euro, rouble,
  yuan), crypto, Kazakh companies (Kaspi.kz, Halyk Bank, Kazatomprom) and world markets as
  cards with a month's sparkline; a card opens a large chart with 1W/1M/6M/1Y/5Y periods
  and a price card for any date (mouse, finger or arrow keys). Yahoo has no RUB/KZT or
  CNY/KZT pair, so those are worked out through the dollar. Below: market headlines from
  Yahoo Finance (in English) and a link to the Kazakhstan news. The overview shows a small
  strip of the main rates. Prices are read on the server from Yahoo's public chart
  endpoint, only for the listed instruments, and cached for 10 minutes; if Yahoo doesn't
  answer, the last good copy (up to a day old) is shown. Data may be delayed; MONETA gives
  no advice. `VITE_FEATURE_MARKETS=false` leaves it out.
- **Clear statement upload.** A large upload area with drag and drop and a short "How
  do I get the PDF?" note for Kaspi and Halyk.
- **Loans kept apart.** An incoming credit or loan (кредит, несие, займ) is shown as a
  loan: it isn't counted as income or spending, and the income figure says how much was
  left out.
- **Semester Pass.** `/pass` shows what the free overview includes and what the Pass
  (2 990 ₸ per 5-month semester, no auto-renewal) adds. There is no payment yet: a student
  can reserve the Pass and cancel the reservation at any time.
- **Questions page.** `/faq` is public: how to get the statement PDFs, what MONETA keeps,
  who can see it, how to delete it, the price, and the team's Telegram contact when
  `VITE_SUPPORT_TELEGRAM` is set. Sign-in, the upload step, Settings and the Pass link to it.
- **Activity page (DAU/MAU).** Staff accounts get `/stats` in the account menu: daily
  and monthly active students, DAU/MAU and sign-ups for 30, 60 or 90 days, with a CSV
  download for Google Sheets or Looker Studio. A student counts once a day when the app
  loads (`GET /api/auth/me/`) or a statement is uploaded. Generated demo purchases from
  `add_daily_activity` count as a separate, labelled "demo activity" series. Superusers and
  `@moneta.test` accounts are left out. To give a teammate access, tick *Staff status*
  for their account in the Django admin.
- **Sign-up source.** A link such as `/?src=kbtu-chat` (or `?utm_source=`) tags the
  visitor; the first tag is kept in the browser and saved on the account at sign-up as
  `signup_source`, shown and filterable in the Django admin.
- **Profile settings.** Edit your name, change your login email (it changes only after you
  open the link sent to the new address, valid for 24 hours) and change your password with
  the current one.
- **Product analytics.** `review_completed` is recorded the first time a complete review's
  overview opens (accounts, own transfers excluded, spending, remaining budget);
  `category_detail_opened` when a category is opened, `own_transfer_marked` when a
  transfer is marked or the mark undone, `learn_card_opened` and
  `learn_video_played` for the Learn section, and `news_opened` (headline id, source and
  where it was opened) for news. `statement_imported` (bank, layout, rows, time) and
  `statement_rejected` (bank, error code) record every upload; `pass_reserved` and
  `pass_reservation_cancelled` record the Pass. Only ids, counts and totals are kept.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Recharts, React Router |
| Backend | Python 3.13, Django 5.2, Django REST Framework, SimpleJWT, drf-spectacular |
| Parsing | pdfplumber |
| Database | PostgreSQL 17 (SQLite fallback for quick local runs) |
| Tooling | pytest, Vitest, black, flake8, ESLint, Docker, GitHub Actions |

## Getting started

### Requirements

- Python 3.12 or newer
- Node.js 20.19+ or 22.12+
- Docker (optional, for PostgreSQL)

### 1. Configure the environment

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
|---|---|---|
| `SECRET_KEY` | dev-only key | Django secret key; set a long random value outside development |
| `DEBUG` | `true` | Django debug mode |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated host names |
| `ACTIVITY_CSV_TOKEN` | unset (disabled) | Secret token for the aggregate activity CSV used by Google Sheets |
| `DATABASE_URL` | SQLite file | e.g. `postgres://moneta:moneta@localhost:5432/moneta` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origins allowed to call the API |
| `FRONTEND_URL` | `http://localhost:5173` | Base of the email confirmation link |
| `EMAIL_BACKEND` | console backend | Prints emails to the backend log in development; use `django.core.mail.backends.smtp.EmailBackend` in production |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS` | `localhost`, `25`, empty, empty, `false` | SMTP settings |
| `DEFAULT_FROM_EMAIL` | `MONETA <no-reply@moneta.local>` | Sender of confirmation emails |
| `NEWS_QUERY`, `NEWS_QUERY_EN` | finance terms + `Казахстан when:2d`; the same in English | Google News search queries for the Russian and English headline lists (see `backend/moneta_backend/settings.py`) |
| `NEWS_FEATURED_QUERY`, `NEWS_FEATURED_QUERY_EN`, `NEWS_FEATURED_QUERY_KK` | `Нацбанк Казахстан`, `Kazakhstan National Bank tenge`, `Ұлттық банк теңге` | Bing News search queries for the overview cards (and the Kazakh list); plain words only (Bing's RSS returns nothing for `OR` or quotes) |
| `NEWS_COUNTRY` | `KZ` | Country for the Russian Google News edition and the Bing searches |
| `NEWS_CACHE_SECONDS`, `NEWS_TIMEOUT_SECONDS` | `1800`, `5` | How long headlines are cached and how long to wait for the feed |
| `NEWS_PICTURE_QUERIES`, `NEWS_PICTURE_QUERIES_EN`, `NEWS_PICTURE_QUERIES_KK` | `курс тенге,инфляция Казахстан,…` | Bing News searches whose recent headlines with a picture are mixed into the headline list, so it has previews; empty turns it off |
| `NEWS_YAHOO_QUERIES` | `^GSPC,bitcoin,gold,KSPI` | Yahoo Finance news searches (tickers or words) merged into the world markets feed |
| `MARKETS_CACHE_SECONDS`, `MARKETS_TIMEOUT_SECONDS` | `600`, `5` | How long Yahoo Finance prices are cached and how long to wait for Yahoo |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `moneta` | Used by the Docker Compose database |
| `SEED_DEMO` | `true` | `docker compose up` creates the [demo account](#demo-account) on first start; `false` skips it |
| `DEMO_PASSWORD` | `moneta-demo-2026` | Password of the demo account, read by `seed_demo` |
| `VITE_API_URL` (frontend) | `/api` | API base URL for the built frontend |
| `VITE_FEATURE_LEARN` (frontend) | `true` | `false` builds the app without the Learn section |
| `VITE_FEATURE_NEWS` (frontend) | `true` | `false` builds the app without the News page and the headline blocks |
| `VITE_FEATURE_MARKETS` (frontend) | `true` | `false` builds the app without the Markets page and the rates strip |
| `VITE_GA_MEASUREMENT_ID` (frontend) | empty | A Google Analytics 4 ID (`G-…`); when set, page views are sent to GA4 (no user id, email or statement data) and the questions page says so |
| `VITE_SUPPORT_TELEGRAM` (frontend) | empty | The team's Telegram username (with or without `@`); the questions page shows it as the contact |

Without `DATABASE_URL` the backend uses `backend/db.sqlite3`.

### 2. Start the database

```bash
docker compose up -d db
```

### 3. Run the backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver
```

The API runs on http://localhost:8000. Interactive API docs: http://localhost:8000/api/docs/.

### 4. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. In development Vite proxies `/api` to the backend on port 8000.

### Run everything in Docker

```bash
docker compose up --build
```

This starts PostgreSQL and the backend, applies migrations and creates the
[demo account](#demo-account) on first start. Run the frontend with `npm run dev` as above
and log in with the demo account.

## Demo account

A ready-made account to try the app without real bank files:

| | |
|---|---|
| Email | `demo@moneta.test` |
| Password | `moneta-demo-2026` (or `DEMO_PASSWORD` if set) |
| Name | Demo Student |
| Accounts | Kaspi Gold ••1234 and Halyk card ••5678 |
| Data | Synthetic October 2026 statements already imported, and a draft review with a 100 000 ₸ budget waiting for the cash amount |

Finish the draft (enter cash, answer the two questions about a possible own transfer and a
possible duplicate) to see the overview. It's a local test account only; never use it in a
deployment others can reach.

**With Docker** the account is created automatically: the backend container runs
`manage.py seed_demo --if-missing` before starting the server. An existing demo account
keeps its data, so restarting the containers keeps what you did in it; only its password is
set back to `DEMO_PASSWORD` if it differs (for example an account left from an older seed).
Set `SEED_DEMO=false` in `.env` to skip it.

**Without Docker**, or to reset the account to its starting state:

```bash
cd backend
.venv/bin/python manage.py seed_demo
```

Without `--if-missing` the command deletes the demo account and creates it again. In the
Docker setup: `docker compose exec backend python manage.py seed_demo`. After a reset, log
out and in again in the browser: the old login belongs to the deleted user.

### Mock accounts

`seed_mock_accounts` creates `student01@moneta.test` … `student20@moneta.test`, each with a
Kaspi Gold card (and a Halyk card for most), statements for the last three full months
and the current month so far, cash entered and every flagged item answered. Names,
budgets and spending differ per student but are the same on every run. `student19` and
`student20` leave the current month as a draft, to try the review flow. All of them
share one password, taken from `MOCK_PASSWORD` or `--password`:

```bash
cd backend
.venv/bin/python manage.py seed_mock_accounts --password <choose-one>
```

Without `--if-missing` existing mock accounts are deleted and created again. The Vercel
build runs it with `--if-missing --skip-without-password`, so the accounts appear once
`MOCK_PASSWORD` is set in the project and keep what was done in them afterwards.

### Demo activity on real accounts

`seed_activity` fills existing accounts (by email) with the same kind of data as the
mock accounts, so a few genuine sign-ups look active for a demo. It never creates users
and never changes passwords, each email gets different data (seeded from the email), and
a month the account already has is skipped, so re-running is safe:

```bash
cd backend
.venv/bin/python manage.py seed_activity --email someone@example.com
```

The Vercel build also runs it for the comma-separated emails in the `SEED_ACTIVITY_EMAILS`
project variable (`--skip-if-empty`, so an unset variable is fine). Add an email there and
redeploy to fill that account. `--draft-current` leaves the current month as a draft.

### Sample statements

To try the upload step with PDF files, generate synthetic statements:

```bash
cd backend
.venv/bin/python manage.py make_sample_statements --out samples
```

It writes Kaspi Gold and Halyk card statements in every supported layout (Russian, Kazakh
and English) to `backend/samples/`. It needs a TrueType font with Cyrillic glyphs; one is
found automatically on macOS and most Linux systems, or pass `--font /path/to/font.ttf`.

### Pilot build

`docker-compose.pilot.yml` runs PostgreSQL, the API under gunicorn and the built
frontend behind nginx on http://localhost:8080. `manage.py seed_pilot` creates fresh
test logins, `manage.py pilot_report` counts what each login did (including the final
totals), and `docs/pilot/smoke_check.py` runs reference case C1 against a running build. The full pilot
kit (task script, observation sheet, consent note, reference cases, release note) is in
[`docs/pilot/`](docs/pilot/README.md).

### Launch measurement

- `manage.py launch_report` prints sign-ups by source, 7-day activation (KR1.1), the share of
  uploads that imported (KR1.2) with the rejection reasons, and Pass reservations among
  activated students (KR2.1). Staff and `@moneta.test` accounts are left out; add
  `--exclude a@x,b@y` or `--exclude-env DAILY_ACTIVITY_EMAILS` to leave out others, such as
  accounts that receive generated demo activity.
- `manage.py activity_report --days 30` prints DAU, MAU and sign-ups per day, app visits
  and demo activity apart; `--csv activity.csv` writes the same table for a spreadsheet.
  `manage.py backfill_activity` rebuilds past days from sign-ups, uploads, app events and
  generated purchases; the deploy build runs it, and re-running adds nothing twice.
- `manage.py measure_processing --trials 20` times parse, import, cash and overview for the
  Kaspi and Halyk sample statements on this machine (NFR2: 60 s in 19 of 20 trials). Each
  trial runs in a transaction that is rolled back, so nothing is kept.
- `manage.py send_test_email you@example.com` sends one message with the current `EMAIL_*`
  settings, to check SMTP before relying on the email-change link.

To use the Django admin, create a superuser with `.venv/bin/python manage.py createsuperuser`
and open http://localhost:8000/admin/.

## How a review works

1. **Accounts and budget.** Choose the month, the accounts you used and your monthly
   spending budget.
2. **Statements.** Upload a PDF for each account, starting on the 1st of the month. MONETA
   shows what each file covers and the common date.
3. **Cash.** Enter the cash you spent up to the common date, or 0.
4. **Check.** Answer the flagged duplicates and transfers.
5. **Overview.** See the remaining budget. Mark transfers to your own accounts that aren't
   in the review, open a category to see its transactions, and start a newer review later
   to extend the dates.

Remaining budget is the monthly budget minus net spending up to the common date. It is not
your bank balance.

## API

All endpoints are under `/api/` and, except register, login and refresh, require
`Authorization: Bearer <access token>`.

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register/` | Create an account (`email`, `password`, `full_name`, optional `source` tag); returns tokens |
| POST | `/auth/login/` | Get `access` and `refresh` tokens |
| POST | `/auth/refresh/` | Exchange a refresh token for a new access token |
| GET, PATCH, DELETE | `/auth/me/` | Current user; `PATCH` changes `full_name` (1–150 characters); `DELETE` removes the user and all their data |
| POST | `/auth/me/email/` | Ask to change the email (`new_email`, `password`); mails a link to the new address |
| POST | `/auth/me/email/confirm/` | Apply the change (`token` from the link, valid 24 h); no login needed |
| POST | `/auth/me/password/` | Change the password (`current_password`, `new_password`); returns new tokens |
| GET, POST | `/accounts/` | List or add bank accounts (`bank`: `kaspi` or `halyk`, `label`) |
| PATCH, DELETE | `/accounts/{id}/` | Rename or remove an account |
| GET, POST | `/reviews/` | List reviews or start one (`month`, `budget_kzt`, `accounts`) |
| GET, PATCH, DELETE | `/reviews/{id}/` | A review; month, budget and accounts can change while it is a draft |
| GET | `/reviews/{id}/coverage/` | Coverage per account, common date and missing inputs |
| POST | `/reviews/{id}/statements/` | Upload a PDF (multipart: `account`, `file`, up to 10 MB) |
| POST | `/reviews/{id}/submit/` | Declare cash (`cash_kzt`, optional `later_cash_kzt`, `later_cash_until`) and calculate |
| POST | `/reviews/{id}/reopen/` | Return a review to draft to add statements or change cash |
| GET | `/reviews/{id}/flags/` | Open questions about duplicates and transfers |
| POST | `/flags/{id}/resolve/` | Answer a flag: `keep_both`, `same_purchase`, `own_transfer` or `not_own_transfer` |
| GET | `/reviews/{id}/overview/` | Totals, categories, daily spending, transactions; `409` until the review is complete |
| PATCH | `/transactions/{id}/` | Change a transaction's `category` |
| POST | `/transactions/{id}/own-transfer/` | Mark a transfer as your own (`{"own": true}`) or undo it (`false`); complete reviews only |
| POST | `/events/` | Record a frontend analytics event (`name`: `category_detail_opened`, `learn_card_opened`, `learn_video_played` or `news_opened`; optional `review`; `properties`) |
| GET | `/categories/` | Available categories |
| GET | `/stats/activity/?days=N` | Staff only. DAU/MAU per day for the last N days (7–180, default 60): `dau_app`, `dau_demo`, `dau`, `mau_app`, `mau`, `signups`, plus `today` and `stickiness` |
| GET | `/stats/activity.csv?token=TOKEN&days=N` | Aggregate activity CSV. Requires `ACTIVITY_CSV_TOKEN`. Includes daily product event counts. Omit `days` for recorded activity and event history up to 730 days. See the [Looker Studio setup guide](docs/looker-studio.md). |
| GET, POST, DELETE | `/pass/` | The Semester Pass reservation: `reserved`, `reserved_at`, `price_kzt`; `POST` reserves (201 the first time), `DELETE` cancels. No payment |
| GET | `/news/?limit=N` | Finance headlines in the request's `Accept-Language` (`en`, `kk` or `ru`; English otherwise), newest first (`limit` 1–30, default 10): `items` with `id`, `title`, `source`, `published_at`, `url` and `lang` (the headline's own language), plus `lang` (the language asked for); `available` is `false` with no items when no feed can be read |
| GET | `/news/featured/?limit=N` | Recent headlines with a picture for the overview cards (`limit` 1–6, default 3): the same fields plus `summary` and `image` (a 640×360 thumbnail on `www.bing.com`); only items from the last 4 days that have a picture |

Validation errors use one shape, with stable codes the frontend can rely on:

```json
{ "errors": [{ "code": "cash_missing", "message": "Enter the cash you spent, or 0 if you spent none. A blank field can't be counted." }] }
```

The OpenAPI schema is served at `/api/schema/`.

## Supported statements

| Bank | Statement | Notes |
|---|---|---|
| Kaspi | Kaspi Gold statement (PDF, Russian) | Card ending read from the header |
| Halyk | Card account statement (PDF, Russian) | Tenge accounts only; wrapped descriptions are joined |

Other files are rejected with a message that says what to upload instead. Two more codes
protect the totals: `unreadable_rows` (a dated row the parser couldn't read) and
`totals_mismatch` (the Kaspi summary block disagrees with the rows). The parsers live
in `backend/ledger/parsers/`. To support a new layout, add a module with `matches(text)` and
`parse(lines)` and register it in `parsers/__init__.py`.

## Testing and code quality

```bash
cd backend
.venv/bin/black --check .
.venv/bin/flake8 .
.venv/bin/pytest -q
```

```bash
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

The backend tests run a full reference month through the API: imports, coverage, cash
validation, duplicate and transfer questions, category changes, the overview totals and
data deletion. An end-to-end test goes from registration through a one-account review with
an own transfer to the overview and the analytics event. Synthetic 50-, 100- and 500-row
Kaspi and Halyk statements check that row counts and sums match what was generated. CI runs all of the above on every push and pull request, with the backend
tests on PostgreSQL.

## Project structure

```
backend/
  moneta_backend/        settings and URL configuration
  users/                 email login, registration, profile, email and password change
  ledger/
    models.py            accounts, reviews, statement imports, transactions, flags
    parsers/             in-memory PDF reading and the Kaspi and Halyk parsers
    services/
      intake.py          coverage, common date and input validation
      ingest.py          storing statements without duplicating rows
      reconcile.py       duplicate and transfer questions and their answers
      overview.py        totals, categories and rows outside the period
      own_transfers.py   marking a single transfer as the student's own
      events.py          server-side analytics events
      categories.py      default category rules
    management/commands/ make_sample_statements, seed_demo, seed_pilot, pilot_report,
                         launch_report, measure_processing, activity_report,
                         backfill_activity
    tests/
frontend/
  src/
    components/          layout, cards, charts, shared UI
    pages/               overview, history, learn, settings, sign-in
    pages/review/        the review steps
    lib/                 API client, queries, types, formatting
  public/learn/          learning card images and videos
  Dockerfile, nginx.conf static build served by nginx, /api proxied to Django
docs/pilot/              pilot kit for the five-student test
docker-compose.yml       PostgreSQL and backend for development
docker-compose.pilot.yml PostgreSQL, gunicorn and nginx for the pilot
.github/workflows/ci.yml lint, type checks, tests and build
```

## Deployment notes

- The backend image (`backend/Dockerfile`) runs Gunicorn and serves static files with
  WhiteNoise. Set `SECRET_KEY`, `DEBUG=false`, `ALLOWED_HOSTS`, `DATABASE_URL` and
  `CORS_ALLOWED_ORIGINS`, then run `python manage.py migrate` on release.
- The frontend builds to static files with `npm run build` (`frontend/dist`). Serve them
  from any static host and either proxy `/api` to the backend or build with `VITE_API_URL`
  pointing at it.
- Email changes need a real SMTP provider: set `EMAIL_BACKEND` to the SMTP backend and the
  `EMAIL_*` values, then check them with `manage.py send_test_email`.
- Keep request timeouts above 60 seconds on any proxy in front of the API, so large
  statements have time to process.

## Known limitations

- Only Kaspi Gold and Halyk card statements in tenge are supported.
- The parsers are tuned on synthetic statements. Bank layouts change, so check them
  against real statements with personal details removed before relying on the totals.
- There is no live bank connection; each review needs fresh statements.
- Changing the password issues new tokens, but tokens issued before stay valid until they
  expire (no token blacklist yet).
- The frontend bundle is not code-split yet.
