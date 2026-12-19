# 🌾 Paddy Purchase & Farmer Payment Management System

A digital bill book for a paddy purchasing business: farmers, purchase bills, automatic
calculations, pending / completed payments, farmer-wise reports, PDF bills and Excel export.

**Stack:** React 18 + Vite, Tailwind CSS, Supabase (PostgreSQL + Auth). Hosting: Vercel.

> All files are in ONE flat folder (no sub-folders). Extract the ZIP once and everything is there.

---

## 1. Install dependencies

You need **Node.js 18 or newer** (https://nodejs.org – choose "LTS").

Open a terminal inside this folder and run:

```bash
npm install
```

## 2. Configure Supabase (one time, ~10 minutes)

1. Go to https://supabase.com → **New project** (choose a region close to you, e.g. Mumbai). Save the database password.
2. Open **SQL Editor → New query**, paste the whole content of `supabase_schema.sql`, click **Run**.
   You should see "Success". This creates the tables `farmers`, `purchases`, `payments`, `business_settings`,
   the security rules and the payment function.
3. Create the login for your father: **Authentication → Users → Add user → Create new user**.
   Enter an email + a strong password and tick **Auto Confirm User**.
4. Stop strangers from registering: **Authentication → Sign In / Providers → Email** → turn **OFF**
   "Allow new users to sign up" (older dashboards: Authentication → Settings → "Enable email signups" OFF). Save.
5. Get your keys: **Project Settings → API**. Copy
   * **Project URL**
   * **anon public** key  (never use or share the `service_role` key)

## 3. Connect the database

Copy `.env.example` to a new file named `.env` (same folder) and fill it in:

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

The anon key is meant to be public. Your data is still safe because every table has Row Level Security:
without logging in, nobody can read or write anything. No secret key is used in the frontend.

## 4. Run locally

```bash
npm run dev      # opens http://localhost:5173
npm test         # checks all calculations and the paid/pending logic (16 tests)
npm run build    # production build into the "dist" folder
```

Log in with the user from step 2.3. First go to **Settings** and enter the business name, address and phone
(they are printed on every bill).

## 5. Deploy online with Vercel

1. Create a free account at https://github.com and a new **private** repository.
   Upload all files of this folder to it (drag & drop in the GitHub page works; do NOT upload `.env`).
2. Go to https://vercel.com → **Add New → Project** → import that repository.
3. Vercel detects **Vite** automatically (Build command `npm run build`, Output directory `dist`).
4. Open **Environment Variables** and add the same two values:
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Click **Deploy**. In 1–2 minutes you get a link like `https://your-app.vercel.app` – open it on any phone or computer.

(If you change the environment variables later, click **Redeploy**.)

---

## How the app works

| Page | What it does |
|---|---|
| **Dashboard** | Totals: farmers, bags, weight, purchase amount, paid, pending + latest bills |
| **Paddy Purchase Entry** | Search/select farmer (or **Add a Farmer**), enter date, bags, weight, deduction, rate. Results update live. **Save Purchase** creates a unique bill (PB-000001, …) with status PENDING |
| **Pending Payments** | All unpaid bills. **Payment Done** asks for confirmation and the actual payment date, then moves the bill to Payment Completed. Edit / delete allowed here only |
| **Payment Completed** | All paid bills with search, date filters (purchase date or payment date) and totals |
| **Farmer Reports** | Pick a farmer: info, every bill, bags, net KG, purchase amount, paid, pending. Filter by date and status |
| **Settings** | Business name / address / phone for the bills |

Formulas (done to the paisa, no rounding errors, identical in the app and the database):

```
Net Weight        = Total Weight - Weight Deduction
Gross Paddy Amt   = Net Weight x Paddy Rate
Commission (2%)   = Gross Paddy Amount x 2 / 100
Final Payable     = Gross Paddy Amount - Commission
```

Safety rules enforced by the database itself:

* Net weight can never be negative; bags, weight and rate must be positive.
* Bill numbers and farmer IDs are unique and generated automatically. Old bills are never overwritten.
* The 4 calculated amounts are stored as *generated columns*, so they always match the inputs.
* A **PAID** bill cannot be edited or deleted; each payment is stored once in the `payments` ledger (cannot be changed).
* A farmer who has bills cannot be deleted. Duplicate farmers (same name + village) are blocked.
* Every delete asks for confirmation.

## Backups

* Supabase keeps automatic daily backups on paid plans. On the free plan, take your own copy:
  **Export to Excel** (Dashboard → "Export all to Excel") regularly, e.g. every Sunday.
* The database is plain, relational PostgreSQL (4 tables) – easy to back up with `pg_dump` or the Supabase dashboard.

## Fixing a payment marked by mistake (admin only)

Paid bills are locked in the app on purpose. If "Payment Done" was clicked by mistake, run this once in the
Supabase **SQL Editor** (change the bill number):

```sql
begin;
alter table public.purchases disable trigger trg_protect_paid;
delete from public.payments
 where purchase_id = (select id from public.purchases where bill_no = 'PB-000012');
update public.purchases set payment_status = 'PENDING', payment_date = null
 where bill_no = 'PB-000012';
alter table public.purchases enable trigger trg_protect_paid;
commit;
```

## Troubleshooting

* **"Supabase is not connected yet"** → the `.env` file is missing/incorrect (or Vercel variables are not set). Restart `npm run dev` after editing `.env`.
* **"Could not load data"** → `supabase_schema.sql` was not run, or you are not logged in with a valid user.
* **Wrong email or password** → create/reset the user in Supabase → Authentication → Users.
* **PDF bill** is generated from the on-screen bill, so farmer names in Kannada / Telugu / Tamil / Hindi print correctly.

## Files in this folder

`index.html, main.jsx, App.jsx, index.css` – app entry · `Sidebar.jsx, Dashboard.jsx, FarmerManagement.jsx,
PurchaseEntry.jsx, PurchaseForm.jsx, PurchaseBill.jsx, PaidTransactions.jsx, PendingTransactions.jsx, Reports.jsx,
Settings.jsx, Login.jsx, ui.jsx` – components · `api.js, supabaseClient.js, utils.js` – database & logic ·
`supabase_schema.sql` – database · `calc.test.mjs` – tests · config: `package.json, vite.config.js,
tailwind.config.js, postcss.config.js, .env.example, .gitignore`.
