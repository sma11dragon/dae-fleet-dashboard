# DAE Fleet Dashboard

Fleet management web dashboard for DAE IT — live at [fleet.daeit.com.sg](https://fleet.daeit.com.sg).

Built with Next.js (App Router), PostgreSQL, and Redis. Supports multi-company, multi-country deployments across Malaysia (MY) and Thailand (TH).

## Roles

| Role | Path | Description |
|------|------|-------------|
| Super Admin | `/super` | Cross-company overview and configuration |
| Company Admin | `/company` | Company-level fleet and spending analytics |
| Fleet Manager | `/fleet` | Vehicle tracking, fuel, and driver management |
| Driver | `/driver` | Personal trip history and fuel card usage |
| TRD | `/trd` | Thai regulatory and reporting dashboard |

## Tech Stack

- **Framework**: Next.js (App Router) + TypeScript
- **Auth**: next-auth
- **Database**: PostgreSQL (`pg`)
- **Cache**: Redis (`ioredis`)
- **i18n**: next-intl (English, Chinese, Thai)
- **Maps**: Leaflet
- **Charts**: Recharts
- **UI**: shadcn/ui + Tailwind CSS
- **AI**: OpenAI (fleet AI queries)

## Getting Started

```bash
npm install
npm run dev
```

App runs at [http://localhost:3000](http://localhost:3000).

### Environment Variables

Create `.env.local`:

```bash
DATABASE_URL=postgresql://user:password@host:port/database
REDIS_URL=redis://localhost:6379
NEXTAUTH_SECRET=your-secret
NEXTAUTH_URL=http://localhost:3000
OPENAI_API_KEY=sk-...
```

### Database

Migrations and seed files are in `db/`. Run them in order against your PostgreSQL instance.

```bash
psql $DATABASE_URL -f db/schema.sql
# then apply migrations as needed
psql $DATABASE_URL -f db/migration_*.sql
```

## Development Commands

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint
```

## Reclaiming Disk Space

`node_modules/` and `.next/` can grow to 500 MB+. Safe to delete and restore:

```bash
rm -rf node_modules .next
npm install
npm run dev
```

## Repository

GitHub: [sma11dragon/dae-fleet-dashboard](https://github.com/sma11dragon/dae-fleet-dashboard)
