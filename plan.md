# EventFlow — Production-Grade Microservices Plan

> Status: **Draft / In Progress**
> Scope: `microservice-nest-app` monorepo (`api-gateway`, `auth-service`, `event-service`, `libs/common`, `libs/database`, `libs/kafka`)
> Goal: take the current working dev/prototype microservices skeleton to a production-grade architecture.

---

## 1. Current State Snapshot

| Item | Current |
| --- | --- |
| Apps | `api-gateway` (3000, HTTP), `auth-service` (3001, HTTP), `event-service` (3003, HTTP) |
| Libs | `common`, `database`, `kafka` |
| Auth | JWT HS256 shared secret; access 15m + refresh 7d (no refresh/revoke endpoint); gateway verifies at edge; auth-service verifies `/profile` |
| Service calls | Plain HTTP to hardcoded `http://localhost:<port>` |
| Messaging | Kafka **producer only** (`producerOnlyMode: true`); no consumers, no retries/DLQ/outbox |
| Database | One shared Postgres DB for all services (Drizzle + migrations) |
| Infra | `docker-compose.yaml`: Zookeeper + Kafka (single broker) + Kafka UI + Postgres + Redis; app containers commented out |
| Ops | No Dockerfile, no CI/CD, no health checks, no graceful shutdown, no observability |
| Config | Custom `.env` upward loader + raw `process.env`; no schema validation |
| Runtime | Node v26 (non-LTS), pnpm 11 |
| Tests | Scaffold specs only; no meaningful e2e/contract tests |

### Verdict

**Dev-complete prototype, ~30–40% production readiness.**
Domain logic and build setup are solid; the gaps are security, reliability, observability, and operations.

### What is already good

- Clear app/lib separation and per-app `dist` builds; lint/build green.
- DTO validation (`ValidationPipe` + `class-validator`).
- Password hashing (bcrypt), duplicate-email handling, consistent error mapping in auth.
- Gateway verifies JWT at the edge; event-service enforces ownership/admin (`assertCanModify`).
- Drizzle schema + migrations; `.env` gitignored.
- Kafka connect is non-blocking (services survive broker downtime).

---

## 2. Target Architecture

```
Client --HTTPS--> LB / Ingress (TLS, WAF, rate limit)
                     │
                     ▼
              api-gateway (public only)
              - global JWT guard + @Public()
              - strips client x-user-* headers
              - sets x-user-id / x-user-role from verified token
              - CORS allowlist, helmet, throttler, timeouts
                     │ private network / mTLS
          ┌──────────┼───────────────┐
          ▼          ▼               ▼
   auth-service   event-service   future services
   (internal)     (internal)      (internal)
        │              │
        └──── Kafka (consumers + outbox + DLQ) ────┘
        │
   Postgres (per-service schema/DB)   Redis (cache/rate-limit/refresh tokens)
```

### Guiding principles

1. **Gateway is the only public entry point.** Internal services are never publicly reachable.
2. **Verify at the edge; enforce authorization in each service.** Never trust client-supplied identity headers.
3. **No dual writes.** Use a transactional outbox for Kafka publishing.
4. **Fail safely.** Timeouts, retries (idempotent only), circuit breakers, graceful shutdown, health checks.
5. **Everything observable.** Request/correlation IDs across HTTP + Kafka, structured logs, metrics, traces.
6. **Config as code + secrets from a manager.** No `.env` in production images.
7. **One source of truth for shared code.** Auth primitives live in a shared lib, not duplicated per app.

### Auth propagation — Plan A vs Plan B

| | **Plan A (baseline)** | **Plan B (independent + combined)** |
| --- | --- | --- |
| Verification | Gateway only (auth-service keeps `/profile` guard) | Every service verifies JWT itself |
| Identity transport | Gateway sets `x-user-id` / `x-user-role` headers | Gateway forwards `Authorization: Bearer <token>`; services derive `req.user` |
| Services directly usable? | No — internal only; headers are spoofable if exposed | Yes — each service can authenticate a bearer token on its own |
| Cost | One verification per request | Double verification on gateway→service calls (cheap, stateless) |
| Requirement | Strict private network / mTLS | Shared `libs/auth` + shared verification key (HS256 dev, RS256/JWKS prod) |

**Plan A** is the baseline target architecture above. **Plan B** is defined in Section 12 for cases where services must also be independently usable/secure.

---

## 3. Roadmap Overview

| Phase | Theme | Exit criterion |
| --- | --- | --- |
| **P0** | Security & safety baseline | Only gateway is public; auth enforced globally; no dual-write data loss; containers + health checks |
| **P1** | Reliability & observability | Event-driven consumers with outbox/DLQ; metrics/tracing; resilient HTTP; refresh tokens |
| **P2** | Scale & polish | API versioning/docs, HA infra, DR/backups, load tests, secret rotation |

---

## 4. P0 — Must fix before any production exposure

### 4.1 Network isolation & header trust
- [ ] Make `api-gateway` the only service with a published port; remove host ports for `auth-service` / `event-service`.
- [ ] In the gateway, **strip** incoming `x-user-id` / `x-user-role` before handling (middleware).
- [ ] Gateway sets `x-user-id` / `x-user-role` only from the verified JWT.
- [ ] Define Docker/K8s internal DNS names (`auth-service:3001`, `event-service:3003`) and replace hardcoded `localhost` URLs.
  - Files: `apps/api-gateway/src/auth/auth.service.ts`, `apps/api-gateway/src/events/events.service.ts`.
- [ ] Document that internal services must not be exposed by ingress/firewall.

**Acceptance:** From outside the private network, only port 3000 is reachable; a forged `x-user-id` from a client has no effect.

### 4.2 Gateway auth hardening
- [ ] Add a **global** `JwtAuthGuard` (`APP_GUARD`) in `apps/api-gateway/src/app.module.ts`.
- [ ] Add `@Public()` decorator + metadata; mark `/auth/login`, `/auth/register`, and public event listing as public.
- [ ] Keep auth-service's guard for its own routes (defense in depth) **or** make it internal-only and pass verified identity explicitly.
- [ ] Extract shared auth primitives into `libs/auth`: `JwtStrategy`, `JwtAuthGuard`, `@Public`, `@CurrentUser`, `RequestUser`.
- [ ] Replace `@Req() req` usage in controllers with `@CurrentUser()`.
- [ ] Add `helmet`, `@nestjs/throttler` (global + stricter on `/auth/login`), request body size limits.
- [ ] Replace `app.enableCors()` with an explicit allowlist from config.
- [ ] Add brute-force protection for login (per-IP + per-account).

**Acceptance:** Every route is protected by default; only `@Public()` routes are anonymous; login is rate-limited; security headers present.

### 4.3 Eliminate dual writes (event-service)
- [ ] Add an `outbox` table (id, topic, payload, status, attempts, created_at, published_at).
- [ ] Write domain row + outbox row in the **same DB transaction**.
- [ ] Add an outbox relay (scheduled worker or Kafka producer loop) that publishes and marks rows sent.
- [ ] Make consumers idempotent (dedupe by event id).
- [ ] Remove "DB committed then emit throws 500" behavior.

**Acceptance:** Killing Kafka mid-request never loses or duplicates events; DB and Kafka stay consistent.

### 4.4 Containerization & lifecycle
- [ ] Add a multi-stage `Dockerfile` (per app or `ARG SERVICE`) building `apps/<app>/dist`.
- [ ] Enable app services in `docker-compose.yaml` with internal service names, `depends_on` health conditions, `restart: unless-stopped`.
- [ ] Add `app.enableShutdownHooks()` to all mains; close DB pool and Kafka client on shutdown.
- [ ] Add health endpoints: `GET /health/live`, `GET /health/ready` (DB + Kafka checks) via `@nestjs/terminus`.
- [ ] Add container healthchecks wired to `/health/ready`.

**Acceptance:** `docker compose up` starts the full stack; SIGTERM drains cleanly; unhealthy services are restarted.

### 4.5 Config & runtime baseline
- [ ] Adopt `@nestjs/config` with schema validation (Joi/Zod) for all env vars.
- [ ] Fail fast on missing/invalid config (replace ad-hoc `process.env` checks).
- [ ] Pin Node **LTS** (e.g. 22/24 LTS) and add `engines` + `packageManager` to `package.json`.
- [ ] Ensure `.env` is never baked into images; use runtime env/secret injection.
- [ ] Move secrets to a manager (Vault / AWS Secrets Manager / K8s Secrets) for prod.

**Acceptance:** App refuses to boot with invalid config; production images contain no secrets; runtime is an LTS Node.

---

## 5. P1 — Reliability & observability

### 5.1 Auth evolution
- [ ] Implement `POST /auth/refresh`, `POST /auth/logout`.
- [ ] Refresh-token rotation + revocation (hash + store in Redis/DB; `jti`).
- [ ] Add `iss`, `aud`, `jti` claims; validate them in strategies.
- [ ] Switch to **RS256/ES256**; auth-service exposes `/.well-known/jwks.json`; gateway/services verify via cached JWKS.
- [ ] Keep HS256 only for local/dev.

**Acceptance:** Access tokens are short-lived; refresh rotates and old refresh tokens are rejected; key rotation works without redeploying verifiers.

### 5.2 Event-driven messaging
- [ ] Add Kafka consumers (`@EventPattern`) where needed (notifications, analytics, etc.).
- [ ] Add retry policy + Dead Letter Queue for failed consumers.
- [ ] Version event schemas (e.g. `event.created.v1`) and document payload contracts.
- [ ] Add consumer idempotency and poison-message handling.
- [ ] Emit `event.published` (currently a TODO in `event-service.service.ts`).

**Acceptance:** Consumers process/retry/dead-letter correctly; malformed events don't stall partitions; replays are safe.

### 5.3 Inter-service resilience
- [ ] Configure `HttpModule` timeouts; retries only for idempotent calls; circuit breaker for downstream failures.
- [ ] Add bulkheads/concurrency limits for gateway → services.
- [ ] Map downstream errors to consistent gateway responses.

**Acceptance:** A slow/down downstream service fails fast with 503 and doesn't exhaust gateway resources.

### 5.4 Data layer
- [ ] Split database per service (or at minimum separate schemas + credentials).
- [ ] Add connection pool tuning + SSL config.
- [ ] Run migrations as a deploy job (not at app boot).
- [ ] Add indexes (`events.organizer_id`, `events.status`, `users.email` already unique).
- [ ] Add pagination/filtering to list endpoints; enforce `limit` caps.
- [ ] Add soft-delete/audit fields where needed.

**Acceptance:** No cross-service table access; migrations are reproducible in CI; list endpoints are paginated and indexed.

### 5.5 Observability
- [ ] Structured JSON logging with request/correlation IDs.
- [ ] Propagate correlation IDs through HTTP headers and Kafka message headers.
- [ ] OpenTelemetry tracing (HTTP + Kafka + DB).
- [ ] Prometheus metrics (request latency/rate/errors, Kafka lag, DB pool).
- [ ] Error tracking (Sentry or equivalent).
- [ ] Dashboards + alerting (error rate, latency, consumer lag, DB saturation).

**Acceptance:** A single request is traceable end-to-end; dashboards exist for golden signals; alerts fire on SLO breach.

### 5.6 Testing & CI
- [ ] Meaningful unit tests (auth service, event service, guards).
- [ ] E2E tests for auth + events through the gateway.
- [ ] Contract tests for Kafka events.
- [ ] CI pipeline: install → lint → typecheck → test → build → migration check → image build.
- [ ] Security scanning (deps + container images).

**Acceptance:** CI is required to merge; coverage thresholds set; pipeline blocks on lint/test/build failures.

---

## 6. P2 — Scale & polish

### 6.1 API quality
- [ ] API versioning (`/v1`).
- [ ] OpenAPI/Swagger (disabled or auth-protected in prod).
- [ ] Consistent error envelope (`code`, `message`, `details`, `requestId`).
- [ ] Idempotency keys for write endpoints.
- [ ] Document pagination/filter contracts.

### 6.2 Infrastructure HA & DR
- [ ] Kafka: multi-broker, replication factor ≥ 3, KRaft (drop Zookeeper), TLS/SASL.
- [ ] Postgres: managed/HA, backups + PITR, read replicas where needed.
- [ ] Redis: HA/cluster if used for critical paths.
- [ ] Private subnets, no public DB/Kafka/Redis; TLS/mTLS in transit.
- [ ] Runbooks for failover, restore, and incident response.

### 6.3 Performance & cost
- [ ] Load tests (k6/Artillery) for auth + events + Kafka throughput.
- [ ] Capacity planning + autoscaling policies.
- [ ] Caching strategy (Redis) for read-heavy event listings.
- [ ] Cost/observability review.

### 6.4 Governance
- [ ] Secret rotation policy and automation.
- [ ] Dependency update policy (Renovate/Dependabot).
- [ ] Architecture Decision Records (ADRs) for auth, messaging, and data ownership.
- [ ] On-call + SLO/SLI definitions.

---

## 7. Cross-Cutting Checklist

- [ ] Every service: `/health/live`, `/health/ready`, graceful shutdown.
- [ ] Every outbound call: timeout + retry policy + circuit breaker.
- [ ] Every write: validation + authorization + idempotency (where applicable).
- [ ] Every log: structured + correlation ID + no secrets/PII.
- [ ] Every secret: from secret manager, rotatable.
- [ ] Every deploy: migrations gated, rollback plan, image pinned by digest.
- [ ] Every service: documented owner, SLO, and runbook.

---

## 8. Milestones

| Milestone | Contains | Definition of done |
| --- | --- | --- |
| **M1 — Safe to expose** | 4.1–4.5 | Only gateway public, global auth, outbox, containers, health checks, config validation |
| **M2 — Operable** | 5.4–5.6 | Tracing/metrics/logs, CI/CD, pagination/indexes, resilient HTTP |
| **M3 — Event-driven & scalable** | 5.1–5.3 | Consumers + DLQ, refresh/rotation, JWKS, HA infra |
| **M4 — Production** | 6.x | Versioned API, DR/backups, load-tested, runbooks, SLOs |

---

## 9. Risks & Notes

- **Header spoofing risk:** event-service currently trusts `x-user-id`; only safe behind private networking or with its own verification (mitigated by Plan B, Section 12).
- **Dual-write risk:** current emit-after-commit can lose/duplicate events on failure.
- **Duplicate JWT logic:** gateway + auth-service strategies must stay in sync until moved to `libs/auth`.
- **Kafka is write-only today:** calling this "event-driven" is premature until consumers exist.
- **Non-LTS Node (v26):** pin an LTS for production builds.
- **Stray Unix sockets** `api-gateway` / `auth-service` at repo root are dev artifacts; clean up/ignore.

---

## 10. Verification Commands

```bash
pnpm install
pnpm build
pnpm lint
pnpm test

# infra
docker compose up -d
pnpm db:migrate

# smoke (after containerization)
curl -s http://localhost:3000/health/ready
curl -s -X POST http://localhost:3000/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"a@b.com","password":"password123","username":"demo"}'
curl -s -X POST http://localhost:3000/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"a@b.com","password":"password123"}'
# use returned access_token
curl -s -X POST http://localhost:3000/events -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Demo","description":"d","date":"2027-01-01T10:00:00.000Z","location":"NYC","capacity":10,"price":0}'
```

---

## 11. Suggested First Sprint (P0 slice)

1. `libs/auth` shared lib (`JwtStrategy`, `JwtAuthGuard`, `@Public`, `@CurrentUser`, `RequestUser`).
2. Global gateway guard + `@Public` on login/register/public listings; strip client `x-user-*`.
3. Helmet + throttler + CORS allowlist.
4. Transactional outbox in event-service.
5. Dockerfiles + compose app services + health checks + graceful shutdown.
6. `@nestjs/config` validation + Node LTS pin.

> Track progress by checking boxes above. Keep each PR scoped to one workstream and update this file as items complete.

---

## 12. Plan B — Per-Service JWT Verification (Independent + Combined Usage)

> Use this variant when `auth-service` and `event-service` must be usable **both** directly (separately) and behind the gateway (combined), without trusting forwarded identity headers.

### 12.1 Goal

- Each service independently verifies the Bearer token and derives its own `req.user`.
- The same token works via the gateway (`client → gateway → service`) and directly (`client → service`).
- No service trusts client-supplied or internal `x-user-id` / `x-user-role` headers.

### 12.2 Flow

```
Via gateway:   client --Authorization--> gateway (verify JWT, guard)
                                         --Authorization--> event-service (verify JWT, guard) -> req.user

Direct:        client --Authorization--> event-service (verify JWT, guard) -> req.user

Public reads:  GET /events, GET /events/:id -> @Public() (no token required)
```

### 12.3 Design

- **Shared auth lib (`libs/auth`)** exports:
  - `JwtStrategy`, `JwtAuthGuard`, `RolesGuard`
  - `@Public()`, `@CurrentUser()`, `@Roles()`
  - `RequestUser` interface and JWT payload types
- **Verification key**: same `JWT_SECRET` (HS256) in dev; **RS256 + JWKS** in prod so verifiers only need the public key.
- **api-gateway**:
  - Global `JwtAuthGuard` + `@Public()` on `/auth/login`, `/auth/register`, public event reads.
  - Still strips client-supplied `x-user-*` headers.
  - `EventsService` forwards the `Authorization` header to event-service instead of (or in addition to, for logging) `x-user-id`/`x-user-role`.
- **event-service**:
  - Registers `JwtStrategy`, `JwtAuthGuard`, `RolesGuard`.
  - `@UseGuards(JwtAuthGuard)` on create/update/publish/cancel/my-events; `@Public()` on `GET /` and `GET /:id`.
  - Reads identity from `@CurrentUser()` (`user.userId`, `user.role`); removes `@Headers('x-user-id')` / `@Headers('x-user-role')`.
  - Keeps ownership/admin check (`assertCanModify`); adds `@Roles('ORGANIZER', 'ADMIN')` on create if creation should be role-gated.
- **auth-service**:
  - Keeps its own guard on `/profile`; `/login` and `/register` stay public.
  - Issues tokens with `{ sub, email, role }`; in prod moves to RS256 + `/.well-known/jwks.json`.

### 12.4 Tradeoffs vs Plan A

- **Pros:** services independently secure; no header-spoofing risk; zero-trust friendly; easy to add future services.
- **Cons:** JWT verified twice on gateway→service calls (cheap, stateless); requires shared lib + consistent key config across services; services need their own CORS/rate-limit/TLS config if directly exposed.

### 12.5 Migration tasks

- [ ] Create `libs/auth` with `JwtStrategy`, `JwtAuthGuard`, `RolesGuard`, `@Public`, `@CurrentUser`, `@Roles`, `RequestUser`.
- [ ] Register `@app/auth` path alias in `tsconfig.json` + `nest-cli.json` project (`webpack: false`, local `dist`).
- [ ] Move gateway strategy/guard/interface and auth-service strategy to `libs/auth`; remove duplicates.
- [ ] Add `JwtStrategy`/`JwtAuthGuard`/`RolesGuard` to `EventServiceModule`; replace header reads in `event-service.controller.ts` with `@CurrentUser()`.
- [ ] Mark event-service public reads with `@Public()`; guard mutating routes; add roles guard on create.
- [ ] Update gateway `EventsService` to forward `Authorization` (pass the raw header/token from the controller) to event-service; stop relying on `x-user-id`/`x-user-role`.
- [ ] Add `@Public()` to gateway login/register/public reads; add global guard.
- [ ] Tests:
  - [ ] Direct `event-service` call with valid token → 201/200.
  - [ ] Direct `event-service` call with forged `x-user-id` and no token → 401.
  - [ ] Via gateway with token → works; without token → 401.
  - [ ] Public `GET /events` works without token.

### 12.6 Acceptance criteria

- Calling any protected route on `event-service` or `auth-service` directly without a valid token returns `401`.
- Forged `x-user-id` / `x-user-role` headers have no effect anywhere.
- Same token works through gateway and directly.
- Public routes (`login`, `register`, public event reads) remain accessible without a token.
