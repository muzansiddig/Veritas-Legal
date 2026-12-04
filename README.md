<div align="center">

# ⚖️ Veritas Legal Intelligence

**Enterprise-Grade AI Legal Operating System & Judicial Intelligence Platform**

*Modular Monolith • Multi-Tenant RBAC • Bilingual (AR/EN) Explainable AI (XAI) • Cryptographic SHA-256 Audit Ledger • Offline-First PWA*

[![Live Demo](https://img.shields.io/badge/Live%20Platform-Vercel%20Production-0f172a?style=for-the-badge&logo=vercel&logoColor=white)](https://veritas-legal-teal.vercel.app)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12-059669?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React%2019-TypeScript%20%2B%20Vite%20PWA-1d4ed8?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B%20Ready-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Security](https://img.shields.io/badge/Security-CSP%20%E2%80%A2%20CORS%20%E2%80%A2%20JWT%20Revocation-0f766e?style=for-the-badge&logo=shield&logoColor=white)](#enterprise-security--cryptographic-integrity)
[![QA Suite](https://img.shields.io/badge/QA%20%26%20Security%20Suite-15%2F15%20Passing-16a34a?style=for-the-badge&logo=pytest&logoColor=white)](#qa-testing-methodology--verified-results)

---

**[🚀 Live Platform](https://veritas-legal-teal.vercel.app)** · **[📘 OpenAPI Spec](https://veritas-legal-teal.vercel.app/api/v1/openapi.json)** · **[🧰 Tech Stack](#technology-stack)** · **[🏗️ Architecture](#system-architecture)** · **[🔐 RBAC Matrix](#role-based-workspaces--rbac-matrix)** · **[🤖 XAI Engine](#bilingual-xai-document-intelligence-ar--en)** · **[🧪 Tests & Live Results](#qa-testing-methodology--verified-results)** · **[📄 Full QA Report](docs/QA_VERIFICATION_RESULTS.md)**

</div>

---

## Executive Overview

**Veritas Legal Intelligence (Enterprise v2)** is a full-stack legal operations and document intelligence SaaS platform engineered for law firms, judicial chambers, and legal compliance teams. It unifies **case management, cryptographic evidence custody, operational Kanban workflows, court session scheduling, financial ledgering, and Bilingual (Arabic & English) Explainable AI (XAI) document analysis** inside a strictly isolated multi-tenant architecture.

> **Instant Bilingual Live Demo:** Visit **[veritas-legal-teal.vercel.app](https://veritas-legal-teal.vercel.app)** and click **`Explore live demo workspace (sample Arabic & English data)`** to evaluate real database-backed Arabic & English cases, contracts, forensic contradiction alerts, tasks, hearings, and financial records.

---

## Technology Stack

| Layer | Technologies & Libraries | Engineering Purpose |
| :--- | :--- | :--- |
| **Frontend UI & Routing** | **React 19**, **TypeScript 5.9**, **Vite 7**, **React Router v7** (`React.lazy` code splitting), **Tailwind CSS**, **Lucide Icons** | Responsive institutional UI (`Desktop` + `390×844` mobile slide-over drawer), WCAG 2.1 AA ARIA landmarks/labels, bilingual RTL (`dir="auto"`), safe zero-XSS Markdown rendering (`SafeMarkdown.tsx`) |
| **Offline-First PWA** | **vite-plugin-pwa**, **Workbox (`sw.js`)**, **IndexedDB (`offlineDb.ts`)**, **TanStack Query / Axios** | Resilient offline access to judicial records with automatic GET caching and background mutation sync queue |
| **Backend API** | **FastAPI**, **Python 3.12**, **Pydantic v2 / pydantic-settings**, **Uvicorn**, **Starlette Middleware** | Domain-driven Modular Monolith (`/api/v1`), strict schema boundary validation (`422`), sliding-window API rate limiter (`429`), security headers middleware |
| **Database & ORM** | **SQLAlchemy 2.x**, **PostgreSQL 15+** (`psycopg[binary]` v3 + `psycopg2-binary`), **SQLite** (local dev/demo fallback), **Deterministic UUIDv5** seeding | ACID multi-tenant isolation (`firm_id` scoping on every query & FK), connection pooling (`pool_pre_ping`), automatic `DATABASE_URL` / `POSTGRES_URL` / `NEON_DATABASE_URL` detection |
| **Security & Cryptography** | **JWT (HS256 + `jti`)**, **`HttpOnly; Secure; SameSite=Lax` Cookies**, **Server-Side `RevokedToken` Ledger**, **bcrypt (`passlib`)**, **SHA-256 Hash Chaining**, **Jinja2 (`autoescape=True`)** | Granular 6-designation RBAC (22 permissions), immediate logout revocation, strict CORS allowlist, tamper-evident audit & evidence custody chains, XSS-safe HTML dossier export |
| **Bilingual XAI & Search Engine** | **Veritas-XAI-Ensemble-v2**, **pypdf** + stream OCR fallback, **Regex/NLP Clause & NER Pipeline**, **Arabic Orthographic Normalization**, **`difflib.SequenceMatcher` Fuzzy Search** | Deterministic, zero-hallucination EN/AR contract analysis, ambiguity/redline detection, cross-exhibit contradiction & temporal conflict engine, docket-scoped Q&A with out-of-scope abstention, typo-tolerant search |
| **Infrastructure & CI/CD** | **Vercel Services (Beta)** (`vercel.json` edge security headers + unified rewrites), **Docker Compose** (PostgreSQL + FastAPI + Nginx), **GitHub Actions / Git Deploy** | Dual deployment parity: single-command Docker stack locally or serverless Vite + FastAPI production on Vercel |
| **QA & Test Automation** | **Pytest**, **Starlette `TestClient`**, **HTTPX**, **ThreadPoolExecutor Concurrency Harness**, **Live Chromium Browser E2E**, **Live HTTPS Security Probes**, **Static AST/Regex Audits** | Independent black-box + white-box verification across desktop, mobile, API contracts, security headers, AI accuracy, and concurrency |

---

## System Architecture

Veritas is engineered as a **Domain-Driven Modular Monolith** deployed via **Docker Compose** or **Vercel Services** with unified routing across the React PWA frontend and FastAPI backend.

```mermaid
flowchart LR
    subgraph Client["Frontend — React 19 + TypeScript + Vite PWA"]
        UI["6 Role-Scoped Workspaces<br/>Responsive Mobile Drawer • WCAG ARIA • dir='auto'"]
        IDB["IndexedDB Offline Cache<br/>& Background Sync Queue"]
        UI <--> IDB
    end

    subgraph Edge["Unified Ingress (Vercel Services / Nginx)"]
        GW["Security Headers (CSP, HSTS, XFO)<br/>/api/* & /health → Backend<br/>/* → Code-Split SPA Frontend"]
    end

    subgraph API["Backend — FastAPI Modular Monolith (/api/v1)"]
        RL["Sliding-Window Rate Limiter & Strict CORS"]
        AUTH["JWT + HttpOnly Cookie Auth • RevokedToken Store • RBAC"]
        CASES["Cases, Timeline, Fuzzy Search & HTML Dossier Exporter"]
        XAI["Bilingual (AR/EN) XAI Engine<br/>OCR • Clauses • NER • Conflicts • Grounded Abstention"]
        OPS["Tasks Kanban, Calendar & Financial Ledger"]
        AUDIT["SHA-256 Hash-Chained Audit Ledger"]
    end

    subgraph Data["Persistence & Storage"]
        DB[("PostgreSQL 15+ (Managed Prod)<br/>Deterministic UUIDv5 Demo Seed")]
        VAULT[("Evidence Vault<br/>SHA-256 Chained Files")]
    end

    Client --> GW --> RL --> AUTH
    AUTH --> CASES & XAI & OPS & AUDIT
    CASES & XAI & OPS & AUDIT --> DB
    CASES --> VAULT
```

---

## Role-Based Workspaces & RBAC Matrix

Every **Professional Designation** receives its own dedicated landing dashboard, dynamically filtered navigation, route-level guards (`HTTP 403`), and backend permission enforcement (`require_permission`).

| Professional Designation | Dedicated Workspace | Core Capabilities | Enforced Restrictions (`403 Forbidden`) |
| :--- | :--- | :--- | :--- |
| **Judge** | **Judicial Oversight Bench** | Active case oversight, **Decision Drafts**, **Cryptographic Case Lock**, evidence verification, AI conflict scans, analytics & audit verification | Blocked from issuing billing invoices (`billing:write`) & user provisioning (`admin:manage_users`) |
| **Managing Partner** | **Executive Firm & Financial Command** | Realized revenue & receivables, contract exposure valuation, high-risk matter portfolio, case locks, **Financial Ledger**, & **Team RBAC Provisioning** | Blocked from submitting judicial rulings (`cases:decision_draft`) |
| **Lawyer** | **Litigation & Case Preparation Desk** | Case creation & updates, exhibit filing, contract XAI & redlines, court deadlines, calendar & client billing | Blocked from locking cases, submitting judicial rulings, or managing RBAC users |
| **Legal Assistant / Paralegal** | **Operations & Filing Coordination Desk** | Exhibit upload & OCR ingestion, Kanban deadline execution, court session scheduling, HTML dossier export | Blocked from creating/editing/locking cases, Financial Ledger (`billing:*`), & System Admin |
| **Audit Officer** | **Compliance & Cryptographic Audit Desk** | **Independent Read-Only Scope**: 1-click **SHA-256 Audit Chain Verification**, evidence custody inspection, XAI conflict watch & compliance analytics | Strictly read-only — blocked from all create/update/delete mutations |
| **Admin / Owner** | **Enterprise System Control Center** | Multi-tenant isolation oversight, full RBAC directory management, AI telemetry, offline PWA diagnostics & unrestricted module access | Full enterprise authority |

---

## Bilingual XAI Document Intelligence (AR & EN)

The built-in **Veritas-XAI-Ensemble-v2** pipeline analyzes uploaded files (`PDF`, `TXT`, `MD`, images) and pasted legal documents in **both English and Arabic** with strict tenant grounding:

- **OCR & Document Parsing:** Extracts text from PDFs (`pypdf` + built-in stream parser fallback), structured text files, and forensic metadata from image exhibits.
- **12-Category Legal Clause Extraction:** Identifies *Indemnification (التعويض)*, *Limitation of Liability (تحديد المسؤولية)*, *Termination (الإنهاء والفسخ)*, *Confidentiality / NDA (السرية)*, *Payment Terms & Penalties (شروط الدفع والغرامات)*, *IP / Patents (الملكية الفكرية)*, *Governing Law*, *Arbitration (التحكيم)*, *Force Majeure*, *Warranties*, *Non-Compete*, and *Sworn Custody Attestations* with verbatim excerpts.
- **Named Entity Recognition (NER):** Extracts organizations, judicial officers/witnesses, monetary figures (`USD`, `EUR`, `SAR`, `AED`, `دولار`, `ريال`), dates/timestamps, docket references, and statutes/articles.
- **Ambiguity Detection & Redline Suggestions:** Flags vague EN & AR drafting (`reasonable efforts`, `sole discretion`, `unlimited liability`, `بذل الجهود المعقولة`, `حسب تقديره المنفرد`, `مسؤولية غير محدودة`) with actionable redlines.
- **Cross-Exhibit Contradiction & Temporal Conflict Detection:** Compares timestamps and factual polarities across exhibits within a case, raising deduplicated canonical `TEMPORAL_CONFLICT` and `FACTUAL_CONTRADICTION` flags.
- **Docket-Scoped Bilingual Legal Assistant with Abstention Guardrails:** Automatically extracts docket numbers (`CR-/CV-/CIV-/AR-`), replies in Arabic when queried in Arabic, renders clean XSS-safe Markdown, and **abstains with low confidence (`0.18`, `0` citations)** on external statutory/case-law queries outside the tenant repository.

---

## Enterprise Security & Cryptographic Integrity

- **Strict Origin Allowlist (CORS):** Explicit trusted origin allowlist (`ALLOWED_ORIGINS` + Vercel production origin); untrusted cross-origin preflights are rejected (`HTTP 400`, no `Access-Control-Allow-Origin` reflection).
- **Edge & API HTTP Security Headers:** Full `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Rate Limiting & Session Revocation:** Sliding-window rate limiter (`30 req/min` on auth, `45 req/min` on AI, `150 req/min` default) with `X-RateLimit-*` & `Retry-After` headers, dual Bearer + `HttpOnly` cookie transport, and immediate server-side JWT `jti` revocation on `POST /api/v1/auth/logout`.
- **Fail-Closed Secret Enforcement:** Removes hardcoded signing secrets; refuses production boot with managed PostgreSQL unless a strong `SECRET_KEY` (`>= 32` chars) is configured.
- **Multi-Tenant Isolation & SHA-256 Custody/Audit Chains:** Every query and foreign key enforces `firm_id` isolation (`404` on cross-tenant IDOR/FK linking); every exhibit and mutation is SHA-256 hash-chained and verifiable via `GET /api/v1/audit/verify`.

---

## QA Testing Methodology & Verified Results

Veritas underwent an exhaustive, independent multi-layer quality audit (live desktop & mobile browser E2E, live production HTTPS security/API/AI probes, static security & WCAG audit, and automated regression testing), followed by full remediation and live re-verification. See the full evidence log in **[`docs/QA_VERIFICATION_RESULTS.md`](docs/QA_VERIFICATION_RESULTS.md)**.

### 1. Automated Backend & Security Suite (`15/15 Passing`)

| Test Suite (`backend/tests/`) | Verified Invariants & Coverage | Result |
| :--- | :--- | :---: |
| **`test_api.py` (6 suites)** | Health, JWT `/me`, full Case + Evidence + XAI Contradiction + HTML Dossier lifecycle, multi-tenant isolation, Quick-Analyze & Assistant, Tasks/Events/Invoices/Analytics/Audit Chain | ✅ **6/6 Passed** |
| **`test_qa_live_demo_workspace_bilingual_data`** | Bilingual EN/AR demo workspace, 6 dockets, cross-exhibit conflicts in both languages, SHA-256 audit chain integrity | ✅ **Passed** |
| **`test_qa_e2e_persistence_and_relogin_invariant`** | End-to-end CRUD + independent SHA-256 digest verification + fresh JWT re-login + direct SQLAlchemy DB assertions | ✅ **Passed** |
| **`test_qa_validation_boundaries_and_duplicates`** | Authoritative server-side invoice totals, `409 Conflict` duplicate dockets, `422` negative/range/backwards-date validation | ✅ **Passed** |
| **`test_qa_ai_golden_datasets_grounding_and_reproducibility`** | EN (`$850K`) & AR (`$1.8M`) golden contracts, verbatim excerpt grounding, 100% determinism, empty/null-byte/`150KB` guardrails | ✅ **Passed** |
| **`test_qa_security_rbac_tenant_isolation_sqli_and_xss`** | `401` unauthenticated/forged JWT, Stored XSS escaping in HTML dossier (`&lt;script&gt;`), SQLi payload resilience, cross-tenant IDOR & FK linking defense | ✅ **Passed** |
| **`test_qa_performance_concurrent_load`** | 40 parallel requests across 8 worker threads hitting 8 core endpoints — `100% HTTP 200`, zero DB lock errors | ✅ **Passed** |
| **`test_qa_all_six_designations_rbac_matrix`** | Verified `200` allow & `403` deny boundaries across all 6 Professional Designations (`9`–`22` permissions) | ✅ **Passed** |
| **`test_qa_remediation_security_headers_cors_and_logout_revocation`** | Untrusted CORS rejection, trusted origin allow, `X-Frame-Options`/`nosniff`/`X-RateLimit-Limit` headers, server-side `POST /auth/logout` revocation (`401` on token reuse) | ✅ **Passed** |
| **`test_qa_remediation_ai_abstention_arabic_scoping_and_fuzzy_search`** | External NY UCC § 2-302 abstention (`confidence < 0.35`, `0` citations), Arabic `AR-2025-0114-C` docket scoping, empty-doc score `0`, fuzzy search `Sterlng`, deduplicated conflict alerts | ✅ **Passed** |

### 2. Live Production Re-Verification Benchmarks (`https://veritas-legal-teal.vercel.app`)

| Quality Metric / Audit Check | Before Remediation | After Remediation (Live Verified) | Status |
| :--- | :--- | :--- | :---: |
| **HTTP Security Headers (`/login`)** | Missing `CSP`, `XFO`, `XCTO`, `Referrer`, `Permissions` | All 6 headers active (`CSP`, `DENY`, `nosniff`, `strict-origin`, `Permissions-Policy`, `HSTS`) | ✅ **Verified** |
| **Untrusted CORS Preflight (`Origin: untrusted-origin.example`)** | Reflected untrusted origin with `Allow-Credentials: true` | **`HTTP 400`**, `Access-Control-Allow-Origin: null` (blocked cleanly) | ✅ **Verified** |
| **API Rate Limiting & JWT Logout Revocation** | No rate limiter; logout left JWT valid 24h | `X-RateLimit-Limit: 30` on auth; `POST /auth/logout` immediately invalidates token (`401`) | ✅ **Verified** |
| **AI External Statutory Query (`NY UCC § 2-302`)** | `confidence: 0.94` citing unrelated `Exhibit P-022` | **`confidence: 0.18`**, **`0` citations**, explicit out-of-scope abstention | ✅ **Verified** |
| **AI Arabic Docket-Scoped Query (`AR-2025-0114-C`)** | Replied in English dumping all 8 firm conflicts + raw `**` | Replied in **Arabic**, scoped strictly to 3 `AR-2025-0114-C` exhibits, formatted HTML (`<strong>/<ul>/<li>`) | ✅ **Verified** |
| **Typo-Tolerant Legal Search (`query=Sterlng`)** | `0` results | **`7` results**, top hit **`State vs. Sterling Global`** | ✅ **Verified** |
| **Case Procedural Timeline (`GET /cases/{id}/timeline`)** | `HTTP 404` across serverless containers | **`HTTP 200`** with **5 chronological events** (deterministic UUIDv5 IDs) | ✅ **Verified** |
| **Mirrored Conflict Alert Deduplication** | Duplicate symmetric pairs (`P-022 ↔ W-04`) | Canonical 1-per-pair alerts (`no_mirror_dups: true`) | ✅ **Verified** |
| **Mobile Layout (`390×844` Viewport)** | Open `256px` sidebar crushed `<main>` to `134.4px` | Full-width `390.4px` content + collapsible slide-over drawer, zero clipping | ✅ **Verified** |
| **Analytics Exposure KPI (`$5,960,000`)** | Clipped right card border | Fits cleanly inside card (`scrollWidth <= clientWidth`) | ✅ **Verified** |
| **WCAG Accessibility & Arabic RTL (Static Audit)** | `0` ARIA/label bindings, `0` `dir="auto"` attributes | **`109`** ARIA/role/`htmlFor` attributes + **`22`** `dir="auto"` attributes | ✅ **Verified** |
| **Frontend JS Main Bundle (`vite build`)** | `518.30 kB` (`143.57 kB` gzip) unsplit | **`333.99 kB`** (`109.28 kB` gzip) + route-level `React.lazy` chunks + Workbox `sw.js` | ✅ **Verified** |
| **Browser Console & Unexpected HTTP Errors** | `404` on case timelines | **`0` uncaught JS console errors**, **`0` unexpected HTTP errors** | ✅ **Verified** |

> **Production Persistence Note:** `/health` reports `persistence_mode: "managed_postgres"` once a managed PostgreSQL database (`DATABASE_URL` or `POSTGRES_URL`, e.g., Neon Postgres via Vercel Storage) and a 64-character `SECRET_KEY` are attached in Vercel Project Settings. Without an external Postgres database configured, Vercel serverless automatically operates in `ephemeral_sqlite_demo` mode using deterministic UUIDv5 seeded bilingual data.

Run the entire QA suite locally:
```bash
cd backend
python -m pytest tests/test_api.py tests/test_qa_suite.py -v
```

---

## Quick Start

### Option 1: Docker Compose (Full Stack — Recommended)

```bash
git clone https://github.com/muzansiddig/Veritas-Legal.git
cd Veritas-Legal
docker-compose up --build
```
- **Frontend UI (Nginx + SPA + API Proxy):** `http://localhost`
- **Backend FastAPI Docs (Swagger):** `http://localhost:8000/docs`
- **PostgreSQL 15:** `localhost:5432`

### Option 2: Local Development

**Backend (Python 3.12+)**
```powershell
# Windows PowerShell
cd backend; pip install -r requirements.txt; python -m uvicorn main:app --reload --port 8000
```
```bash
# macOS / Linux
cd backend && pip install -r requirements.txt && python -m uvicorn main:app --reload --port 8000
```

**Frontend (Node.js 20+)**
```powershell
# Windows PowerShell
cd frontend; npm.cmd install; npm.cmd run dev
```
```bash
# macOS / Linux
cd frontend && npm install && npm run dev
```

### Option 3: Vercel Cloud Deployment (Vercel Services)

The repository includes a production-hardened [`vercel.json`](vercel.json) configured for **Vercel Services**:
- `frontend` builds from `frontend/` (Vite SPA + Workbox PWA).
- `backend` deploys from `backend/` (`main:app` FastAPI Python 3.12).
- Edge security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) apply across all routes.

**Production Environment Variables (Vercel Project Settings):**
| Variable | Description |
| :--- | :--- |
| `DATABASE_URL` *(or `POSTGRES_URL`)* | Managed PostgreSQL connection string (Neon Postgres / Supabase via Vercel Storage) |
| `SECRET_KEY` | Cryptographically strong random 64-char secret for JWT signing (`>= 32` chars required in prod) |
| `ENVIRONMENT` | `production` (enforces PostgreSQL SSL `require` and fail-closed `SECRET_KEY` validation) |
| `ALLOWED_ORIGINS` | Optional comma-separated additional trusted frontend origins |

---

## Seeded Demo Personas

All 6 Professional Designations are pre-seeded with deterministic UUIDv5 IDs in the live demo workspace (Password for all: `veritas2025`, or 1-click via **Explore live demo workspace**):

| Designation | Email | Dedicated Dashboard |
| :--- | :--- | :--- |
| **Judge** | `judge@court.gov` | Judicial Oversight Bench |
| **Managing Partner** | `counsel@sterlinglaw.com` | Executive Firm & Financial Command |
| **Lawyer** | `lawyer@sterlinglaw.com` | Litigation & Case Preparation Desk |
| **Legal Assistant** | `assistant@sterlinglaw.com` | Operations & Filing Coordination Desk |
| **Audit Officer** | `audit@court.gov` | Compliance & Cryptographic Audit Desk |
| **Admin** | `admin@veritas.gov` | Enterprise System Control Center |

---

## Project Structure

```text
Veritas-Legal/
├── vercel.json                        # Vercel Services (frontend Vite + backend FastAPI) + Edge Security Headers
├── docker-compose.yml                 # Multi-container stack (PostgreSQL 15 + FastAPI + Nginx)
├── docs/
│   └── QA_VERIFICATION_RESULTS.md     # Complete QA Audit, Test Matrix & Live Re-Verification Evidence
├── backend/
│   ├── main.py                        # FastAPI entrypoint, strict CORS, security headers & rate limiter
│   ├── requirements.txt               # Python dependencies (FastAPI, SQLAlchemy, psycopg, pypdf, pytest)
│   ├── app/
│   │   ├── auth/                      # JWT + HttpOnly cookie auth, /demo-login, /logout revocation, /me
│   │   ├── cases/                     # Dockets, lock immutability, evidence upload & SHA-256 custody chain
│   │   ├── analysis/                  # Bilingual (AR/EN) OCR, Clauses, NER, Ambiguity, Conflicts, Grounded Q&A
│   │   └── core/                      # Models (+ RevokedToken), RBAC, rate_limit, fuzzy search, HTML exporter, UUIDv5 seed
│   └── tests/
│       ├── test_api.py                # Core API integration tests (6 suites)
│       └── test_qa_suite.py           # Independent QA, Security, AI Golden, RBAC, Load & Remediation suite (9 suites)
└── frontend/
    ├── nginx.conf                     # Production SPA routing & /api reverse proxy
    ├── vite.config.ts                 # Vite + Workbox PWA manifest & service worker config
    └── src/
        ├── App.tsx                    # React.lazy route-level code splitting & RBAC route guards
        ├── config/rbac.ts             # Role definitions & granular permission helpers
        ├── context/AuthContext.tsx    # Session management, server logout revocation & offline state
        ├── services/
        │   ├── api.ts                 # Typed Axios client (withCredentials) + IndexedDB offline fallback
        │   └── offlineDb.ts           # IndexedDB cache & background sync queue
        ├── components/
        │   ├── Layout.tsx             # Responsive mobile drawer, WCAG ARIA navigation & global fuzzy search
        │   └── SafeMarkdown.tsx       # Zero-XSS bilingual Markdown renderer (dir="auto")
        └── pages/                     # 6 Role Dashboards + Archive, Evidence, Timeline, Tasks, AI Hub, Analytics, Billing, Calendar, Admin
```

---

<div align="center">

Built with **FastAPI · React 19 · TypeScript · PostgreSQL · Docker · Vercel Services**

**Veritas Legal Intelligence** — *Judicial-Grade Precision, Explainable AI, and Cryptographic Integrity.*

</div>
