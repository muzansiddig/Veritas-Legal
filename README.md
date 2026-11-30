<div align="center">

# ⚖️ Veritas Legal Intelligence

**Enterprise-Grade AI Legal Operating System & Judicial Intelligence Platform**

*Modular Monolith • Multi-Tenant RBAC • Bilingual (AR/EN) Explainable AI (XAI) • Cryptographic SHA-256 Audit Ledger • Offline-First PWA*

[![Live Demo](https://img.shields.io/badge/Live%20Platform-Vercel%20Production-0f172a?style=for-the-badge&logo=vercel&logoColor=white)](https://veritas-legal-teal.vercel.app)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-059669?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React%2019-TypeScript%20%2B%20Vite-1d4ed8?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Docker](https://img.shields.io/badge/Docker-Compose%20Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com)
[![QA Suite](https://img.shields.io/badge/QA%20%26%20Security%20Suite-13%2F13%20Passing-16a34a?style=for-the-badge&logo=pytest&logoColor=white)](#qa--automated-verification)

---

**[🚀 Live Platform](https://veritas-legal-teal.vercel.app)** · **[📘 API OpenAPI Spec](https://veritas-legal-teal.vercel.app/api/v1/openapi.json)** · **[🏗️ Architecture](#system-architecture)** · **[🔐 RBAC Matrix](#role-based-workspaces--rbac-matrix)** · **[🤖 XAI Engine](#bilingual-xai-document-intelligence-ar--en)** · **[🧪 QA Report](#qa--automated-verification)**

</div>

---

## Executive Overview

**Veritas Legal Intelligence (Enterprise v2)** is a full-stack legal operations and document intelligence SaaS platform built for law firms, judicial chambers, and legal compliance teams. It unifies **case management, cryptographic evidence custody, operational Kanban workflows, court session scheduling, financial ledgering, and Explainable AI (XAI) document analysis** inside a strictly isolated multi-tenant architecture.

> **Instant Bilingual Live Demo:** Open the live deployment at **[veritas-legal-teal.vercel.app](https://veritas-legal-teal.vercel.app)**, select any of the **6 Professional Designations**, and click **`Explore live demo workspace (sample Arabic & English data)`** to evaluate real database-backed Arabic & English cases, contracts, forensic contradiction alerts, tasks, hearings, and invoices.

---

## System Architecture

Veritas is engineered as a **Domain-Driven Modular Monolith** deployed seamlessly via **Docker Compose** or **Vercel Services (Beta)** with unified routing across the React PWA frontend and FastAPI backend.

```mermaid
flowchart LR
    subgraph Client["Frontend — React 19 + TypeScript + Vite PWA"]
        UI["6 Role-Scoped Workspaces<br/>(Judicial, Partner, Counsel, Ops, Audit, Admin)"]
        IDB["IndexedDB Offline Cache<br/>& Sync Queue"]
        UI <--> IDB
    end

    subgraph Edge["Unified Ingress (Vercel Services / Nginx)"]
        GW["Route Dispatcher<br/>/api/* & /health → Backend<br/>/* → SPA Frontend"]
    end

    subgraph API["Backend — FastAPI Modular Monolith (/api/v1)"]
        AUTH["JWT Auth & Granular RBAC Guard"]
        CASES["Cases, Timeline & HTML Dossier Exporter"]
        XAI["Bilingual (AR/EN) XAI Engine<br/>OCR • Clauses • NER • Ambiguity • Conflicts"]
        OPS["Tasks Kanban, Calendar & Financial Ledger"]
        AUDIT["SHA-256 Hash-Chained Audit Ledger"]
    end

    subgraph Data["Persistence & Storage"]
        DB[("PostgreSQL 15+ (Prod)<br/>SQLite /tmp (Demo)")]
        VAULT[("Evidence Vault<br/>SHA-256 Chained Files")]
    end

    Client --> GW
    GW --> AUTH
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

The built-in **Veritas-XAI-Ensemble-v2** pipeline analyzes uploaded files (`PDF`, `TXT`, `MD`, images) and pasted legal documents in **both English and Arabic** with zero ungrounded hallucinations:

- **OCR & Document Parsing:** Extracts text from PDFs (`pypdf` + built-in stream parser fallback), structured text files, and forensic metadata from image exhibits.
- **12-Category Legal Clause Extraction:** Identifies *Indemnification (التعويض)*, *Limitation of Liability (تحديد المسؤولية)*, *Termination (الإنهاء والفسخ)*, *Confidentiality / NDA (السرية)*, *Payment Terms & Penalties (شروط الدفع والغرامات)*, *IP / Patents (الملكية الفكرية)*, *Governing Law*, *Arbitration (التحكيم)*, *Force Majeure*, *Warranties*, *Non-Compete*, and *Sworn Custody Attestations* with verbatim excerpts.
- **Named Entity Recognition (NER):** Extracts organizations, judicial officers/witnesses, monetary figures (`USD`, `EUR`, `SAR`, `AED`, `دولار`, `ريال`), dates/timestamps, docket references, and statutes/articles.
- **Ambiguity Detection & Redline Suggestions:** Flags high-risk vague drafting (e.g., `reasonable efforts`, `sole discretion`, `as soon as practicable`, `unlimited liability`, `بذل الجهود المعقولة`, `حسب تقديره المنفرد`, `في أقرب وقت ممكن`, `مسؤولية غير محدودة`) with actionable redlines.
- **Cross-Exhibit Contradiction & Temporal Conflict Detection:** Automatically compares timestamps and factual polarities across all exhibits within a case (e.g., forensic breach logs vs. sworn witness statements) and raises `TEMPORAL_CONFLICT` / `FACTUAL_CONTRADICTION` flags.
- **Weighted Risk Scoring & Financial Insights:** Computes `0–100` risk scores, integrity scores, ambiguity indices, and peak contractual monetary exposure.
- **Explainable Reasoning Path & Grounded Assistant:** Records every analysis stage with timing and `evidence_id` citations, powering a grounded Q&A Legal Assistant scoped strictly to the authenticated tenant.

---

## Enterprise Security & Cryptographic Integrity

- **Strict Multi-Tenant Isolation:** Every query and foreign-key relationship (`cases`, `evidence`, `tasks`, `events`, `invoices`, `analysis_jobs`, `system_audits`) is strictly scoped to `current_user.firm_id`, blocking cross-tenant IDOR and foreign-key linking attacks (`404`).
- **SHA-256 Evidence Chain of Custody:** Every uploaded exhibit is hashed with `SHA-256` and cryptographically linked to `previous_hash` (`GENESIS` → `H1` → `H2` ...), with immutable **Case Lock** enforcement (`403` on locked dockets).
- **Tamper-Evident Audit Ledger:** Every mutation writes a sequential `SHA-256` hash-chained record (`previous_row_hash` + payload digest) verifiable on demand via `GET /api/v1/audit/verify`.
- **XSS, SQLi & Financial Invariant Hardening:** HTML dossier & invoice exports enforce Jinja2 `autoescape=True`; ORM parameterized queries block SQL injection; server-side billing enforces `total_amount == sum(items)` and rejects negative values or out-of-range fields (`422`).
- **Offline-First Progressive Web App (PWA):** Automatic `IndexedDB` caching (`veritas_legal_pwa_v2`) + Workbox Service Worker (`sw.js`) keep judicial records accessible offline and synchronize queued changes on reconnection.

---

## QA & Automated Verification

Verified with an independent **QA Lead & Automation Suite** ([`test_api.py`](backend/tests/test_api.py) + [`test_qa_suite.py`](backend/tests/test_qa_suite.py)) comparing independent expected outcomes against live API & direct database state:

| Verification Domain | Coverage | Status |
| :--- | :--- | :---: |
| **Live Bilingual Demo Workspace** | `POST /auth/demo-login`, English & Arabic dockets, cross-exhibit XAI conflicts in both languages, SHA-256 audit verification | ✅ Passed |
| **Real User E2E & Re-Login Persistence** | Full CRUD lifecycle + independent `SHA-256` digest check + fresh JWT re-login + direct SQLAlchemy row verification | ✅ Passed |
| **Business Logic & Boundaries** | Authoritative server-side invoice totals, `409 Conflict` duplicate prevention, `422` negative/range/date validation | ✅ Passed |
| **Bilingual AI Golden Evaluation** | EN & AR contracts, exact monetary valuation (`$850K` / `$1.8M`), anti-hallucination substring grounding, determinism, `150KB`/null-byte guardrails | ✅ Passed |
| **Security & Multi-Tenant Isolation** | `401` tampered JWT, Stored XSS escaping in HTML export, SQLi resilience, cross-tenant IDOR & FK linking defense | ✅ Passed |
| **6-Designation RBAC Matrix** | Allow (`200`) & Deny (`403`) enforcement verified across all 6 Professional Designations | ✅ Passed |
| **Concurrency & Load Benchmark** | 40 concurrent requests across 8 workers hitting 8 core endpoints — `100% HTTP 200`, zero DB lock/corruption errors | ✅ Passed |
| **Frontend Build & PWA** | `tsc -b && vite build` — 0 TypeScript errors, Workbox `sw.js` & `manifest.webmanifest` generated | ✅ Passed |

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

The repository includes a production-ready [`vercel.json`](vercel.json) configured for **Vercel Services**:
- `frontend` builds from `frontend/` (Vite SPA + PWA).
- `backend` deploys from `backend/` (`main:app` FastAPI Python 3.12).
- Public rewrites route `/api/*`, `/health`, `/docs`, and `/openapi.json` to `backend` and all SPA routes to `frontend`.

**Recommended Production Environment Variables (Vercel Project Settings):**
| Variable | Description |
| :--- | :--- |
| `DATABASE_URL` | Managed PostgreSQL connection string (e.g., Neon Postgres / Supabase) |
| `SECRET_KEY` | Strong random 256-bit secret for JWT signing |
| `ENVIRONMENT` | `production` (enforces PostgreSQL & SSL mode `require`) |

---

## Seeded Demo Personas

All 6 Professional Designations are pre-seeded in the live demo workspace (Password for all: `veritas2025`, or 1-click via **Explore live demo workspace**):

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
├── vercel.json                    # Vercel Services (frontend Vite + backend FastAPI)
├── docker-compose.yml             # Multi-container stack (PostgreSQL + FastAPI + Nginx)
├── backend/
│   ├── main.py                    # FastAPI entrypoint & /api/v1 mount
│   ├── requirements.txt           # Python dependencies (FastAPI, SQLAlchemy, psycopg, pypdf)
│   ├── app/
│   │   ├── auth/                  # JWT auth, /demo-login, /me, firm provisioning
│   │   ├── cases/                 # Dockets, lock immutability, evidence upload & SHA-256 chain
│   │   ├── analysis/              # Bilingual (AR/EN) OCR, Clauses, NER, Ambiguity, Conflicts, XAI
│   │   └── core/                  # Models, RBAC matrix, SHA-256 audit ledger, HTML exporter, seed
│   └── tests/
│       ├── test_api.py            # Core API integration tests
│       └── test_qa_suite.py       # Independent QA, Security, AI Golden, RBAC & Load suite
└── frontend/
    ├── nginx.conf                 # Production SPA routing & /api reverse proxy
    ├── vite.config.ts             # Vite + Workbox PWA manifest & service worker config
    └── src/
        ├── config/rbac.ts         # Role definitions & granular permission helpers
        ├── context/AuthContext.tsx# Live session, permissions & online/offline state
        ├── services/
        │   ├── api.ts             # Typed API client with IndexedDB offline fallback
        │   └── offlineDb.ts       # IndexedDB cache & sync queue engine
        ├── components/Layout.tsx  # Permission-filtered navigation, global search & live health
        └── pages/                 # 6 Role Dashboards + Archive, Evidence, Timeline, Tasks, AI Hub, Analytics, Billing, Calendar, Admin
```

---

<div align="center">

Built with **FastAPI · React · TypeScript · PostgreSQL · Docker · Vercel Services**

**Veritas Legal Intelligence** — *Judicial-Grade Precision, Explainable AI, and Cryptographic Integrity.*

</div>
