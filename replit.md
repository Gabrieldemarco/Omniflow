# OmniFlow AI — CRM Platform

## Overview

Full-stack CRM automation SaaS platform. Features: Unified Omnichannel Inbox, AI Sales Agents, Visual Automation Builder (ReactFlow drag-and-drop), Sales Pipeline (Kanban), Marketing Campaigns (with Resend email sending), Advanced Analytics, AI Knowledge Base, Conversation Intelligence, Real-time WebSockets, Stripe Billing, Multi-provider Authentication System, Support Tickets, Super-Admin Panel, and complete Multi-Tenant Workspace Isolation.

## Super-Admin Panel (`/admin/panel`)

Comprehensive tabbed dashboard only accessible to super-admins (`scope: "GLOBAL"` in JWT):

- **Clientes tab** — workspace list with usage, plan, status; password reset for any user (fetches workspace members first)
- **Tickets tab** — support ticket inbox with thread view, reply, status/priority management
- **Facturación tab** — MRR, ARR stats, plan distribution chart, active subscriptions list
- **Precios tab** — edit monthly/annual prices for each plan (stored in `plan_pricing` DB table)

### New DB tables:
- `support_tickets` — workspace_id, user_id, subject, message, status, priority
- `support_ticket_replies` — ticket_id, sender_type (user|admin), message
- `plan_pricing` — plan, monthly_price_cents, annual_price_cents, currency

### New API endpoints (all protected by `requireSuperAdmin`):
- `GET/PATCH /api/internal-admin/tickets` — list all tickets, update status/priority
- `POST /api/internal-admin/tickets/:id/reply` — admin reply to ticket
- `POST /api/internal-admin/users/:userId/reset-password` — reset any user's password
- `GET /api/internal-admin/billing/revenue` — revenue stats (MRR, ARR, by-plan breakdown)
- `GET/PATCH /api/internal-admin/pricing/:plan` — read/update plan pricing
- `GET /api/internal-admin/workspaces/:id/users` — list workspace members for password reset UI

## Landing Page (`/`)

Full marketing landing page shown to unauthenticated users:
- **Header** — sticky nav with logo, Features/Precios/Login links, CTA buttons
- **Hero** — gradient headline, dual CTAs, trust badges, stats (5K+ teams, 2M+ chats, 98% uptime)
- **Features** — 4 feature cards (Inbox Omnicanal, Agentes IA, Pipeline CRM, Analytics)
- **Pricing** — monthly/annual toggle, 3 plan cards (Starter, Pro, Enterprise) with real prices from DB via public API
- **Login** — embedded full auth panel (Google, Facebook, Email, WhatsApp, Magic Link)
- **Footer** — links and copyright

Public pricing endpoint: `GET /api/public/pricing` (no auth required) — returns plan prices for landing page.

Routes: `/` → Landing (unauthenticated), `/login` → direct Login page, all else → Landing (unauthenticated)

## Support Tickets (User-facing, `/support`)

- Users can submit tickets with subject, message, priority
- Thread-style conversation with support (user ↔ admin replies)
- Ticket status: open → in_progress → resolved → closed
- Route: `GET/POST /api/support/tickets`, `POST /api/support/tickets/:id/reply`

## Navigation Rules

- Regular users: see all CRM features + "Soporte" link (`/support`)
- Super-admin: sees only "Panel Admin" (`/admin/panel`) + "Clientes" + "Equipo"
- Route guard `SuperAdminGuard` in `App.tsx` protects `/admin/panel`, `/admin/clients`, `/admin/workspace/:id`
- Auth context detects `scope: "GLOBAL"` JWT and validates via `/api/internal-admin/me` (not `/api/auth/user`)

## Multi-Tenant Workspace Isolation

Every API route enforces workspace isolation. No data leakage between tenants is possible.

### Architecture:
- `authMiddleware` → parses JWT, sets `req.user` with `workspaceId`
- `workspaceMiddleware` → looks up DB membership, sets `req.workspaceId` and `req.workspace`; auto-creates workspace for new users
- `requireWorkspace` → middleware that returns `401` if `req.workspaceId` is missing; applied to ALL business routes

### Routes protected by `requireWorkspace`:
- `contacts`, `leads`, `deals`, `campaigns`, `automations`, `ai-agents`, `knowledge`
- `conversations`, `pipelines`, `team-members`, `users`, `analytics`, `channel-settings`, `search`

### DB Schema — all business tables have `workspace_id`:
- `contacts`, `leads`, `deals`, `campaigns`, `automations`, `ai_agents`, `knowledge`
- `conversations` (workspace_id scopes all messages via JOIN)
- `pipelines` (workspace_id added, column added via startup migration)
- `channel_settings` (workspace_id added; UNIQUE constraint changed from `(channel)` to `(channel, workspace_id)`)
- `team_members` (workspace_id existing, default 1)

### Incoming webhooks (WhatsApp, Telegram, webchat):
- `channel-message-handler.ts` calls `resolveWorkspaceId(channel)` → looks up `channel_settings` to find correct workspace
- Contacts and conversations created from webhooks are always assigned to the channel's configured workspace

### Startup migrations (app.ts):
- `ALTER TABLE channel_settings ADD COLUMN IF NOT EXISTS workspace_id integer NOT NULL DEFAULT 1`
- `ALTER TABLE pipelines ADD COLUMN IF NOT EXISTS workspace_id integer`
- `ALTER TABLE team_members ALTER COLUMN workspace_id SET DEFAULT 1`
- Unique constraint migration: drops `channel_settings_channel_key`, adds `channel_settings_channel_workspace_id_key`

## Quota Enforcement & Cost Protection System

A profit-safe, tenant-based quota enforcement system is implemented to prevent uncontrolled costs.

### Plan Definitions (`artifacts/api-server/src/lib/plan-config.ts`)
Single source of truth for all plan limits and feature flags:
- **FREE**: 100 contacts, 1 team member, 1 AI agent, 1 channel, 300 msg/month. No campaigns, webhooks, advanced automations, API access, data export, or WhatsApp Business.
- **STARTER**: 1k contacts, 5 members, 3 agents, 3 channels, 5k msg/month. Campaigns + data export enabled.
- **PRO**: 10k contacts, 25 members, 10 agents, 10 channels, 50k msg/month. Full feature set + API access + advanced automations + webhooks.
- **ENTERPRISE**: 999k contacts, 999 members, 99 agents, 99 channels, 999k msg/month. Everything including multi-workspace.

### Quota Guard Middleware (`artifacts/api-server/src/middleware/quotaGuard.ts`)
- `checkFeature(featureFlag)` — Blocks routes if plan doesn't support the feature (403 + upgrade prompt)
- `checkResourceLimit(limitField, table, column)` — DB count check before creation; blocks at limit
- `checkWorkspaceActive` — Blocks all ops if workspace is suspended
- `checkTrialAccess` — Blocks cost-generating ops if trial has expired without active subscription
- `trackMessageSent(workspaceId)` — Atomic counter with monthly reset; returns `{allowed, remaining}`
- `workspaceRateLimit(maxPerMinute)` — In-memory per-tenant sliding window rate limiter

### DB Schema Additions (workspaces table)
- `channels_limit` — max active channels per workspace (default 1 for FREE)
- `messages_sent_this_month` — rolling monthly counter
- `messages_reset_at` — timestamp of next monthly reset (set on first message of each month)
- `suspended_at` — non-null = workspace suspended

### Enforcement Points
| Route | Guard Applied |
|---|---|
| `POST /api/contacts` | Resource limit (contacts) — already existed |
| `POST /api/ai-agents` | Resource limit (AI agents) — already existed |
| `POST /api/team-members` | Resource limit (team members) + workspace active |
| `PUT /api/settings/channels/:channel` | Channel count limit + trial access |
| `POST /api/campaigns` | Feature flag (canUseCampaigns) + trial + rate limit |
| `POST /api/automations` | Advanced trigger type check + trial + rate limit |
| `POST /api/conversations/:id/messages` | Message quota tracking + trial + workspace active |
| AI auto-reply (channel-message-handler) | Message quota check before each AI send |

### Usage Stats API
`GET /api/billing/usage` — Returns current usage vs limits for all resources + full plan feature flags. Used by frontend to show upgrade prompts.

## Multi-provider Authentication System

### Auth methods implemented:
1. **Email + Password** — bcrypt hash, registration/login flow
2. **Google OAuth** — ID token verification via `google-auth-library`, auto account linking
3. **Facebook OAuth** — Access token verification via Facebook Graph API
4. **WhatsApp OTP** — 6-digit code via WhatsApp Business API (console fallback when unconfigured)
5. **Magic Link** — Cryptographically secure single-use tokens, 15-minute expiry, email delivery via Resend

### New DB tables:
- `otp_codes` — phone OTP codes with 10-min expiry, attempt tracking (max 5)
- `magic_link_tokens` — single-use magic links for login + email verification
- `login_attempts` — brute-force protection, auto-lock after 5 failures for 15 min

### New columns on `users`:
- `phone_number` (unique), `auth_providers` (text[]), `google_id`, `facebook_id`
- `birth_date`, `company_name` — for onboarding
- `profile_completed`, `email_verified`, `phone_verified` (booleans)
- `locked_until`, `last_login_at`

### Account linking: same email → providers merged, no duplicate users
### Onboarding: `PUT /api/auth/onboarding` — sets profileCompleted=true, called after social login
### Anti-fraud: DB-backed attempt tracker, per-identifier lockout, rate limiters on all endpoints

### Frontend pages:
- `login.tsx` — 3 tabs (Email, WhatsApp OTP, Magic Link) + Google + Facebook social buttons
- `magic-verify.tsx` — `/auth/magic?token=...` page (works unauthenticated)
- `onboarding.tsx` — existing page redirected to when `profileCompleted=false`
- `auth-context.tsx` — extended AuthUser with new fields (phoneNumber, profileCompleted, etc.)

### Env vars to configure:
- `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` — enables Google OAuth token verification
- `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_ID` — enables real WhatsApp OTP delivery
- `RESEND_API_KEY` — email delivery (magic links, password reset, verify email)

## Real-time WebSockets

- `ws` package installed on api-server; WebSocketServer mounted on same HTTP server at `/ws` path
- `broadcast(event, data)` lives in `artifacts/api-server/src/lib/ws.ts` (shared module, no circular deps). Re-exported from `index.ts`
- Conversations route (`conversations.ts`) broadcasts `new_message` after insert and `conversation_update` after PUT
- Deals route (`deals.ts`) broadcasts `deal_update` after PUT
- Frontend: `artifacts/omniflow/src/hooks/use-realtime.ts` — auto-reconnects every 3s, invalidates React Query cache on events (new_message, conversation_update, deal_update, contact_update, new_lead)
- Hook activated via `<RealtimeProvider />` component in `App.tsx` (AuthGate section)

## Conversation Intelligence

- New page at `/conversation-intelligence` with Brain icon in sidebar
- 4 KPI cards: Total Conversations, CSAT Score, Positive Sentiment, Resolution Rate
- 5 tabs: Resumen (overview + radar chart), Sentimiento (sentiment trends + pie chart), Agentes (agent performance table), Coaching IA (AI coaching insights), Temas (top topics with progress bars)
- Connects to real data from `/api/analytics/conversations` and `/api/ai-agents`

## Campaign Email Sending

- Backend: `POST /api/campaigns/:id/send` sends emails via Resend to all workspace contacts with emails
- Personalization tokens: `{nombre}`, `{name}`, `{email}` in campaign content
- Falls back to demo mode when `RESEND_API_KEY` is not set (records sent_count, returns demo message)
- Frontend: Spanish UI with "Enviar" button, loading spinner, and Alert showing send result or demo instructions

## Multi-tenant Architecture & Billing

- **Workspaces**: Each user gets a workspace auto-created on first login (via `workspaceMiddleware` in `artifacts/api-server/src/middleware/workspace.ts`). All data (contacts, leads, deals, conversations, campaigns, automations, knowledge, ai_agents, team_members) has a `workspace_id` column.
- **Schema tables**: `workspacesTable` and `workspaceMembersTable` in `lib/db/src/schema/workspaces.ts`. Exported in `lib/db/src/schema/index.ts`.
- **Default workspace**: ID=1, slug="default-workspace", owner=55763043 (Gabriel). All existing data migrated.
- **Billing routes**: `artifacts/api-server/src/routes/billing.ts` — GET /api/billing/workspace, PUT /api/billing/workspace, GET /api/billing/plans, POST /api/billing/checkout, POST /api/billing/portal, GET /api/billing/subscription.
- **Stripe**: packages `stripe` + `stripe-replit-sync` installed. `stripeClient.ts`, `webhookHandlers.ts`, `stripeStorage.ts` in api-server/src/. Stripe webhook registered BEFORE express.json() in app.ts. Seed script: `scripts/src/seed-products.ts`. Plans: Starter $29/mo, Pro $79/mo, Enterprise $199/mo.
- **Frontend pages**: `/billing` (plan cards + toggle mensual/anual), `/workspace` (workspace settings + limits + members). Both accessible from sidebar navigation.
- **Plan limits**: `contactsLimit`, `teamMembersLimit`, `aiAgentsLimit`, `messagesLimit` columns in workspaces table.
- **IMPORTANT**: Stripe integration must be connected via Replit integrations to enable real payments. Run `pnpm --filter @workspace/scripts exec tsx src/seed-products.ts` after connecting Stripe to create the 3 plans.

## Authentication & Multilanguage

- Auth: **Email/password + JWT**. Backend: `artifacts/api-server/src/lib/auth.ts` (bcryptjs + jsonwebtoken). Routes: `artifacts/api-server/src/routes/auth.ts` (`/auth/register`, `/auth/login`, `/auth/user`, `/auth/logout`). Middleware: `authMiddleware.ts` reads JWT from `Authorization: Bearer` header OR `auth_token` cookie.
- Frontend: `artifacts/omniflow/src/contexts/auth-context.tsx` provides `AuthProvider/useAuth`. Token stored in `localStorage` as `omniflow_token`. All API calls inject `Authorization: Bearer <token>` header.
- **Shared API fetch utility**: `artifacts/omniflow/src/lib/api-fetch.ts` — auto-injects JWT from localStorage. Also handled in `lib/api-client-react/src/custom-fetch.ts` (orval-generated hooks).
- **No more `credentials: "include"` anywhere** in the frontend — all auth via Bearer token.
- Login page: `artifacts/omniflow/src/pages/login.tsx` — email/password form + register toggle + show/hide password. `AuthGate` in `App.tsx` shows login when not authenticated.
- i18n: react-i18next with auto-detection, EN/ES toggle in sidebar. Translation files at `artifacts/omniflow/src/i18n/` (en.ts, es.ts). Covers: common, nav, dashboard, inbox, pipeline, contacts, leads, campaigns, automations (builder), aiAgents, knowledge, analytics, auth, settings, adminUsers, notifications, onboarding, billing, errors, channels, workspace.
- DB schema: `lib/db/src/schema/auth.ts` has `usersTable` (varchar UUID id, password_hash column). `lib/db/src/schema/users.ts` has `teamMembersTable` (CRM team, integer id). IMPORTANT: API routes that reference `assignedToId` (integer) must import `teamMembersTable`, NOT `usersTable`.

## Security — Production Hardening

### 1. Workspace Isolation (Multi-tenancy)
All API routes filter data by `req.workspaceId` (set by workspace middleware). Affected routes: contacts, leads, deals, campaigns, automations, ai-agents, knowledge. All INSERT operations include `workspaceId: wsId`. All SELECT/UPDATE/DELETE filter with `and(eq(table.id, id), eq(table.workspaceId, wsId))`.

### 2. Rate Limiting
`express-rate-limit` installed. Applied to:
- `POST /auth/login`: 15 attempts per 15 min per IP, skipSuccessfulRequests
- `POST /auth/forgot-password`: 5 attempts per 15 min per IP

### 3. Password Reset Flow
- DB table: `password_reset_tokens` (user_id, token, expires_at, used) — created in `runMigrations()` in `app.ts`
- `POST /auth/forgot-password`: generates secure token, sends email via Resend if `RESEND_API_KEY` set, otherwise logs URL. Always returns safe generic response (no email enumeration).
- `POST /auth/reset-password`: validates token (not used, not expired), updates password, marks token used.
- Frontend: login.tsx has "¿Olvidaste tu contraseña?" link → inline forgot form → success screen. `/reset-password?token=xxx` page handles reset without requiring auth.

### 4. Automation Engine — Real Actions
`artifacts/api-server/src/lib/automation-engine.ts` rewritten with 5 action types:
- `notify_team`: Queries workspace members → inserts notifications in DB for each → broadcasts via WebSocket
- `send_email`: Sends transactional email via Resend (falls back to console.log if RESEND_API_KEY not set)
- `assign_agent`: Queries first active team member → updates lead/deal with assigned_to_id
- `tag_contact`: Appends tag to contact's tags array (idempotent with `NOT (tag = ANY(tags))`)
- `webhook`: POSTs JSON payload to configured URL
- `fireAutomations` now passes `workspaceId`, `contactEmail`, `name` in context. All callers (contacts.ts, leads.ts) updated.

### 5. Plan Limit Enforcement
- `POST /api/contacts`: Checks `COUNT(*) WHERE workspaceId = wsId` against `workspace.contactsLimit` → returns 403 with `code: "PLAN_LIMIT_EXCEEDED"` if exceeded.
- `POST /api/ai-agents`: Same pattern with `workspace.aiAgentsLimit`.
- Error message includes the limit value so user knows exactly what they're up against.
- `apiFetch` propagates error messages, so the toast shows the actual backend message.

### 6. Pagination on Lists
- `PaginationControls` component at `artifacts/omniflow/src/components/ui/pagination-controls.tsx` — reusable, shows "X–Y de Total", first/prev/next/last buttons, hides when only 1 page.
- **Contacts page**: 20 per page, resets to page 1 on search change, uses `useListContacts({ search, limit: 20, page })`.
- **Leads page**: 20 per page, resets to page 1 on status filter change, passes `page` and `limit` to `fetchLeads`.
- Both pages show pagination controls below the table.

### 7. Global Search
- Backend: `GET /api/search?q=<term>` (min 2 chars) — parallel queries across contacts, deals, conversations (filtered by workspaceId). Returns `{ contacts, deals, conversations, total }`.
- Frontend: `SearchModal` component (`artifacts/omniflow/src/components/search-modal.tsx`) renders a trigger button "Buscar... ⌘K" in the header and a CommandDialog modal.
- Opens via button click OR `Cmd+K` / `Ctrl+K` keyboard shortcut globally.
- Debounced (300ms) search with loading state. Results grouped by type (contacts, deals, conversations). Clicking a result navigates to the relevant page.
- Integrated into `app-layout.tsx` header between search button and language toggle.

## Theme System (Light/Dark)

- Theme stored in `localStorage` as `omniflow-theme`. Applied as class on `document.documentElement` (`light` or `dark`).
- CSS variables in `artifacts/omniflow/src/index.css`: `:root` = dark (default), `.light` = light mode overrides.
- **Theme-adaptive CSS tokens**: `--surface-subtle`, `--surface-low`, `--surface-mid`, `--border-subtle`, `--text-subtle`, `--text-dim`, `--scrollbar-thumb` — auto-switch with theme. Use these instead of `rgba(255,255,255,X)`.
- **ReactFlow**: fully theme-aware via CSS variables (`--rf-bg`, `--rf-controls-bg`, etc.). No more hardcoded dark colors.
- **Utilities**: `.glass-panel` (semantic bg-card + border), `.glass-button` (surface-low + surface-mid on hover) — both theme-adaptive.
- **Gradients on nodes**: flow nodes use colored gradient classes (indigo, violet, etc.) — always white text since they're on colored backgrounds. These intentional exceptions remain.
- **Login page left panel**: intentionally dark (`from-[#0d0d1a] to-[#0a0a0f]`) for brand impact regardless of theme. Right panel (form) is fully theme-adaptive using semantic tokens.

## In-App Notifications

- Schema: `notifications` table (`id`, `user_id`, `type`, `title`, `body`, `read`, `link`, `created_at`) — created via direct SQL
- API route: `artifacts/api-server/src/routes/notifications.ts` — GET /api/notifications, PATCH /api/notifications/read-all, PATCH /api/notifications/:id/read, POST /api/notifications
- Frontend: Bell icon with unread badge + dropdown in `artifacts/omniflow/src/components/layout/app-layout.tsx`
- Requires JWT auth (`req.user?.id`)

## CSV Data Export

- Contacts: `GET /api/contacts/export` — CSV with BOM (UTF-8), route defined BEFORE `/:id` to avoid routing conflict
- Leads: `GET /api/leads/export` — CSV with BOM, same routing fix applied
- Deals: `GET /api/deals/export` — CSV with BOM, same routing fix applied
- Frontend: "Exportar" buttons with Download icon in `contacts.tsx`, `leads.tsx`, `pipeline.tsx`
- **IMPORTANT**: Export routes must be registered BEFORE `/:id` param routes in Express to avoid matching

## Advanced Analytics (Forecast + Funnel)

- `GET /api/analytics/forecast` — linear regression on last 6 months of deal close data, returns historical + 3-month forecast
- `GET /api/analytics/funnel` — stage-by-stage conversion rates, win rate, deal counts
- Frontend: "Forecast" tab (AreaChart with forecast overlay) + "Embudo" tab (FunnelChart + table) in `analytics.tsx`

## Onboarding Wizard

- 4-step wizard page at `/onboarding` (`artifacts/omniflow/src/pages/onboarding.tsx`)
- Step 1: Welcome + workspace name; Step 2: Invite team member; Step 3: Create AI agent; Step 4: Done + confetti animation
- Route registered in `App.tsx`

## All CRUD Operations

All pages have full Create/Read/Update/Delete:
- **Contacts**: Add Contact dialog (name, email, phone, company, channel, score) + row dropdown delete
- **Leads**: Add Lead dialog (contactName auto-creates contact) + row dropdown delete  
- **Pipeline**: Add Deal dialog (title, value, probability, stage, contactName, closeDate, tags) + card dropdown delete + drag-and-drop between stages
- **Campaigns**: Create Campaign dialog (name, type, subject, content) + Send button
- **AI Agents**: Create Agent dialog (name, persona, capabilities, channels)
- **Knowledge**: Create Article dialog (category, title, content)
- **Automations**: Create Automation dialog (name, description, trigger, action) + activate/pause/delete
- **Inbox**: Send messages + AI auto-response + AI suggestion + resolve conversation; conversations show "IA" badge when AI-handled

# Workspace

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: Replit Auth (OpenID Connect / PKCE), sessions in PostgreSQL
- **i18n**: i18next + react-i18next, supports English and Spanish

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
