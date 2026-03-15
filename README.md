# Shoes City

A starter e-commerce project for Shoes City.

## Stack
- Frontend: Next.js + TypeScript + Tailwind
- Backend: Node.js + Express + TypeScript
- Database: PostgreSQL
- Payments: M-Pesa STK Push
- Maps: Leaflet + OpenStreetMap reverse geocoding

## What is included
- public browsing
- login/register by email and password
- protected wishlist/checkout pattern
- map-based delivery estimate
- M-Pesa STK integration scaffold
- admin route and admin APIs
- PostgreSQL schema and seed

## Run

### Database
```bash
psql -U postgres -d shoescity -f database/schema.sql
psql -U postgres -d shoescity -f database/seed.sql
```

### API
```bash
cd apps/api
cp .env.example .env
npm install
npm run dev
```

### Web
```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev
```

## Demo accounts
- admin@shoescity.com / ChangeMe123!
- customer@shoescity.com / ChangeMe123!

