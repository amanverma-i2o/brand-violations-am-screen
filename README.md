# Brand Violation AM Screen

Internal dashboard for reviewing brand violations across Amazon and Walmart, managing case data and notes, handling keyword sets, and submitting enforcement actions.

## What This Repo Contains

- Next.js frontend with the main UI in `components/brand-violation-manager.tsx`
- Next.js API routes under `app/api/`
- PostgreSQL-backed persistence for violations, case data, selections, notes, keywords, and enforcement
- CSV-to-Postgres migration tooling in `scripts/`

## Quick Start

```bash
pnpm dev
```

Useful commands:

```bash
pnpm build
pnpm start
pnpm lint
pnpm db:migrate
```

## Important Notes

- The app now depends on PostgreSQL and DB credentials being available through Secret Manager or `DATABASE_URL`.
- The app now targets the `i2oretail_dev` schema in the configured PostgreSQL database.
- In this environment, Webpack-based dev has been more reliable than Turbopack because of a Windows symlink issue with `pg`.
- Local dev can feel slower than production because the app still has a large client component and API routes compile on first request.

## Key Docs

- [System Overview](c:/Users/Admin/OneDrive%20-%20I2O%20Retail%20Inc/Documents/workspace/Brand%20Violations/bran-violation-am-screen/docs/SYSTEM_OVERVIEW.md)
- [Migration Plan](c:/Users/Admin/OneDrive%20-%20I2O%20Retail%20Inc/Documents/workspace/Brand%20Violations/bran-violation-am-screen/docs/MIGRATION_PLAN.md)
- [UAT Guide](c:/Users/Admin/OneDrive%20-%20I2O%20Retail%20Inc/Documents/workspace/Brand%20Violations/bran-violation-am-screen/docs/UAT_Brand_Violation_Manager.md)
- [Agent/Repo Notes](c:/Users/Admin/OneDrive%20-%20I2O%20Retail%20Inc/Documents/workspace/Brand%20Violations/bran-violation-am-screen/CLAUDE.md)

## Current Architecture

```text
Browser UI
  -> BrandViolationManager
  -> /api/*
  -> lib/db.ts
  -> PostgreSQL
```

The AM violations flow now uses:
- a lightweight list payload for the main table
- a full detail payload loaded on demand for the AM detail modal and PDF export

## Main Functional Areas

- AM violation review
- suspect vs master comparison
- case tracking and note history
- keyword management
- enforcement submission and status tracking
- reseller view and grouping
- PDF evidence generation
