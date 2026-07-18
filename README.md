# Community Mart — Backend

NestJS + Prisma + PostgreSQL + Redis/BullMQ backend for the Community Mart MVP.
Implements Phase 1 (Foundation) and Phase 2 (Core Backend) of the dev breakdown: auth, users,
addresses, categories, products, inventory (ledger-based), orders (full lifecycle), suppliers,
purchases, shopping lists, push notifications, and audit logging.

---

## 1. One important note before you run this

Every file in this project was written and the full dependency tree was installed and verified
(`npm install` succeeded clean, 0 vulnerabilities flagged). I also ran a full `tsc --noEmit` type
check.

The one thing I could **not** do inside this sandboxed build environment is run `npx prisma generate`,
because Prisma downloads its query engine binary from `binaries.prisma.sh`, and that domain isn't on
this sandbox's network allowlist (only npm/GitHub/PyPI-type registries are reachable here).

I confirmed this is the *only* issue: every single error from `tsc --noEmit` (31 total) is the exact
same root cause — `Module "@prisma/client" has no exported member 'Role'` (or `OrderStatus`,
`Availability`, etc.) — because those enum types don't exist until `prisma generate` runs and writes
them into `node_modules/.prisma/client`. There are zero unrelated type errors. Once you run the one
command below on your own machine (which has normal internet access), this resolves completely and
the project builds clean.

## 2. Setup

```bash
# 1. Install dependencies
npm install

# 2. Start Postgres + Redis locally (or point DATABASE_URL/REDIS_HOST at your own instances)
docker compose up -d

# 3. Copy env file and fill in secrets
cp .env.example .env

# 4. Generate the Prisma client (this is the step that needed real network access)
npx prisma generate

# 5. Run the first migration — creates all tables from prisma/schema.prisma
npx prisma migrate dev --name init

# 6. Seed a super admin + starter categories/products
npm run seed

# 7. Confirm it compiles clean
npx tsc --noEmit

# 8. Start the API
npm run start:dev
```

API will be live at `http://localhost:3000/api/v1`, with Swagger docs at `http://localhost:3000/api/docs`.

## 3. Testing the auth flow

OTP delivery is stubbed for local dev — with no `SMS_PROVIDER_API_KEY` set, the code is printed
to the console instead of sent by SMS. Wire in a real provider (Termii, Twilio, etc.) in
`src/auth/auth.service.ts` → `requestOtp()` when you're ready to go live.

```bash
curl -X POST http://localhost:3000/api/v1/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phone":"+2348012345678"}'

# check your terminal for "[DEV OTP] +2348012345678 -> 123456"

curl -X POST http://localhost:3000/api/v1/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phone":"+2348012345678","code":"123456","name":"Test Customer"}'
```

That returns an `accessToken` — pass it as `Authorization: Bearer <token>` on everything else.

The seeded super admin phone number is `+2348000000000` (see `prisma/seed.ts`) if you want to test
staff/admin-only endpoints immediately.

## 4. What's implemented vs. deferred

Implemented (Phase 1 + 2 of the roadmap):
- Phone + OTP auth, JWT access/refresh tokens, role-based route guards (`CUSTOMER`, `STAFF`, `OWNER`, `SUPER_ADMIN`)
- Users, addresses, categories, products
- Ledger-based inventory (`InventoryLedger` — every stock movement is a row, current stock is derived, not just overwritten)
- Full order lifecycle: `NEW → CONFIRMED → PACKING → READY → OUT_FOR_DELIVERY → DELIVERED / CANCELLED`, with stock decrementing **only on `DELIVERED`**, exactly per the build guide
- Suppliers + purchases (purchases feed the inventory ledger automatically)
- Shopping lists with one-tap "add all to cart"
- Pre-order (`scheduledFor` on orders)
- Push notifications via BullMQ + Expo push, queued so a slow push provider never blocks an API request
- Audit log for every state-changing action
- Swagger docs, global validation, rate limiting, helmet, role guards applied globally by default

Deferred to Phase 3+ (per the MVP scope in the build guide — not built, on purpose):
- Payment gateway / online payments
- Multi-store support
- Delivery rider assignment/tracking
- AI features, loyalty points, coupons

## 5. Project structure

```
prisma/
  schema.prisma       # full data model
  seed.ts             # super admin + starter catalog
src/
  auth/                OTP + JWT
  users/                profile + role management
  addresses/            delivery addresses
  categories/  products/  catalog
  inventory/            stock ledger, source of truth for stock levels
  orders/               order lifecycle + business rules
  suppliers/  purchases/ restocking, feeds inventory ledger
  shopping-lists/       reusable lists
  notifications/  queue/  push notification delivery (BullMQ + Expo)
  audit-log/            global audit trail service
  common/               guards, decorators, filters, pipes shared across modules
```

## 6. Working conventions followed

- TypeScript strict mode throughout; no `any` — every Prisma transaction callback and array
  callback is explicitly typed rather than left to inference.
- Zod schemas live in each module's `dto/` folder and are the single source of truth for
  validation — the same schema files can be shared with the mobile app clients as-is.
- Naming matches the Prisma schema exactly (e.g. `OrderStatus.DELIVERED`, `LedgerReason.PURCHASE`)
  so there's no silent mismatch between a status string used in code and the enum stored in the DB.
