# open-astra

open-astra is an open-source platform for managing Digital Product Passports (DPPs) built on the IEC 63278 Asset Administration Shell (AAS) model.

## Running locally (no Docker required)

```bash
npm install
npm run dev:next
```

- **Next.js Web App**: <http://localhost:3002>
- **Express 5 API**: <http://127.0.0.1:4001> (proxied via `/api/*`)
- Local MongoDB replica set (`rs0`), local S3 storage (`.local/s3`), and local SMTP mail sink (`.local/mail`) are started automatically by `scripts/dev-local.mjs`.
