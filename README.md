# DrinkDesk — Smart Drinks Shop POS & Management System

Production-grade Point of Sale (POS), inventory, supplier, HR/payroll, and reporting system built with Next.js (App Router), TypeScript, PostgreSQL, Prisma, Tailwind CSS, shadcn/ui, and Electron.

## Tech Stack

- **Frontend / Backend:** Next.js (App Router), React, TypeScript
- **Database & ORM:** PostgreSQL + Prisma (`Decimal` monetary types)
- **Styling & UI:** Tailwind CSS, shadcn/ui conventions, Lucide React
- **Validation & Security:** Zod, bcryptjs, database-backed HTTP-only sessions

## Local Setup (Windows / D: Drive)

### 1. Prerequisites
- **Node.js** 20+ (verified on `v24.18.1`)
- **PostgreSQL** 15+ installed locally (for example in `D:\PostgreSQL\17`) or hosted on Neon/Supabase/VPS

### 2. Configure Environment
Copy `.env.example` to `.env` and update `DATABASE_URL` and `SESSION_SECRET`:

```powershell
Copy-Item .env.example .env
```

Example local `DATABASE_URL`:
```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/drinkdesk?schema=public"
```

### 3. Install Dependencies
```powershell
npm install
```

### 4. Run Database Migrations & Seed
Ensure the `drinkdesk` database exists in PostgreSQL, then run:
```powershell
npx prisma migrate dev --name init
npm run db:seed
```

Default seeded Admin login (change immediately after logging in):
- **Email:** `admin@drinkdesk.local`
- **Password:** `Admin@12345`

### 5. Run Development Server
```powershell
npm run dev
```
Open `http://localhost:3000`.

## Useful Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run typecheck` — Run TypeScript compiler check
- `npm run db:generate` — Generate Prisma Client
- `npm run db:migrate` — Run Prisma development migrations
- `npm run db:seed` — Seed roles, admin user, shop settings, and categories
- `npm run db:studio` — Open Prisma Studio GUI
