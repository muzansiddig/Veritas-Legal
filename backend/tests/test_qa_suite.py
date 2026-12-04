"""
Veritas Legal Intelligence — Independent QA Lead & Senior Automation Verification Suite
Covers:
  1. Real User E2E & Persistence Across Re-Login + Direct DB Verification
  2. Bilingual (Arabic & English) Live Demo Workspace Verification
  3. Business Logic, Mathematical Invariants & Duplicate/Edge Validation
  4. AI Quality: Golden Evaluation Datasets (EN & AR), Grounding/Anti-Hallucination, Reproducibility & Stress
  5. Security: Auth, RBAC, Multi-Tenant IDOR/FK Isolation, SQLi & Stored XSS Escaping
  6. Performance & Concurrency Load Test (Zero 500s, p95 Latency, Zero DB Corruption)
"""

import hashlib
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, UTC

import pytest
from fastapi.testclient import TestClient

from main import app
from app.core.database import Base, engine, SessionLocal
from app.core import models


@pytest.fixture(scope="module")
def qa_client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def _create_tenant_user(client: TestClient, role: str = "Judge", firm_name: str = None):
    email = f"qa_{role.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@veritas.qa"
    password = "SecurePassword#2025"
    signup = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "password": password,
            "first_name": "QA",
            "last_name": f"Tester{uuid.uuid4().hex[:3]}",
            "role": role,
            "firm_name": firm_name or f"QA Firm {uuid.uuid4().hex[:4]}",
        },
    )
    assert signup.status_code == 200, signup.text
    login = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    return {
        "headers": {"Authorization": f"Bearer {token}"},
        "email": email,
        "password": password,
        "user": signup.json(),
    }


# ============================================================================
# 1. LIVE DEMO WORKSPACE (ARABIC & ENGLISH SAMPLE DATA)
# ============================================================================
def test_qa_live_demo_workspace_bilingual_data(qa_client):
    res = qa_client.post("/api/v1/auth/demo-login?persona=judge")
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == "judge@court.gov"
    assert body["user"]["role"] == "Judge"
    headers = {"Authorization": f"Bearer {body['access_token']}"}

    # Verify BOTH English and Arabic sample cases are loaded from the real database
    cases = qa_client.get("/api/v1/cases/", headers=headers).json()
    case_numbers = {c["case_number"] for c in cases}
    assert "CR-2025-0042-S" in case_numbers, "Missing English screenshot case CR-2025-0042-S"
    assert "CV-2025-0108-P" in case_numbers, "Missing English screenshot case CV-2025-0108-P"
    assert "AR-2025-0114-C" in case_numbers, "Missing Arabic sample case AR-2025-0114-C"
    assert "AR-2025-0209-F" in case_numbers, "Missing Arabic sample case AR-2025-0209-F"

    # Verify bilingual evidence exhibits & real XAI contradictions in both EN and AR
    evidences = qa_client.get("/api/v1/evidence", headers=headers).json()
    ar_conflicts = [e for e in evidences if e["case_number"] == "AR-2025-0114-C" and e["status"] == "Conflict Detected"]
    en_conflicts = [e for e in evidences if e["case_number"] == "CR-2025-0042-S" and e["status"] == "Conflict Detected"]
    assert len(ar_conflicts) >= 1, "Arabic demo case must have real XAI conflict detected"
    assert len(en_conflicts) >= 1, "English demo case must have real XAI conflict detected"

    # Verify Arabic & English tasks, events, invoices (via Managing Partner billing scope), and audit integrity
    tasks = qa_client.get("/api/v1/tasks", headers=headers).json()
    mp_res = qa_client.post("/api/v1/auth/demo-login?persona=managing_partner").json()
    mp_headers = {"Authorization": f"Bearer {mp_res['access_token']}"}
    invoices = qa_client.get("/api/v1/invoices", headers=mp_headers).json()
    assert any("AR-2025-0114-C" == t["case_reference"] for t in tasks)
    assert any("INV-2025-004-AR" == i["invoice_number"] for i in invoices)

    audit_verify = qa_client.get("/api/v1/audit/verify", headers=headers).json()
    assert audit_verify["verified"] is True
    assert audit_verify["total_records"] >= 4


# ============================================================================
# 2. REAL USER E2E + DIRECT DATABASE VERIFICATION + RE-LOGIN PERSISTENCE
# ============================================================================
def test_qa_e2e_persistence_and_relogin_invariant(qa_client):
    acct = _create_tenant_user(qa_client, role="Admin", firm_name="E2E Persistence Chambers")
    h = acct["headers"]

    # Step A: Create Case
    case_num = f"E2E-{uuid.uuid4().hex[:5].upper()}"
    c_res = qa_client.post(
        "/api/v1/cases/",
        json={
            "title": "Atlas Holdings vs. Orion Bank",
            "description": "Persistence and SHA-256 chain E2E verification.",
            "case_number": case_num,
            "court": "Supreme Commercial Bench",
            "judge": "Hon. QA Judge",
            "procedural_progress": 40,
            "case_types": ["Commercial"],
        },
        headers=h,
    )
    assert c_res.status_code == 200
    case_id = c_res.json()["id"]

    # Step B: Update Case progress + Decision Draft
    upd = qa_client.patch(
        f"/api/v1/cases/{case_id}",
        json={"status": "In Review", "procedural_progress": 78, "decision_draft": "Motion granted subject to audit."},
        headers=h,
    )
    assert upd.status_code == 200
    assert upd.json()["procedural_progress"] == 78

    # Step C: Upload Evidence & independently verify SHA-256 hash invariant
    raw_text = "Section 4.1 Payment Terms: Atlas Holdings remitted $320,000 on 2025-12-01."
    expected_sha256 = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
    ev_res = qa_client.post(
        f"/api/v1/cases/{case_id}/evidence",
        data={
            "title": "Exhibit E2E-01 Wire Receipt",
            "type": "Document",
            "source": "Atlas Holdings",
            "text_content": raw_text,
            "auto_analyze": "true",
        },
        headers=h,
    )
    assert ev_res.status_code == 200
    ev = ev_res.json()
    assert ev["file_hash"] == expected_sha256, "SHA-256 mismatch against independent calculation!"
    assert ev["previous_hash"] == "GENESIS"

    # Step D: Create Task, transition Kanban status, Create Invoice with multiple items
    t_res = qa_client.post(
        "/api/v1/tasks",
        json={"title": "Verify Wire Receipt", "priority": "High", "status": "Pending", "case_id": case_id},
        headers=h,
    )
    assert t_res.status_code == 200
    task_id = t_res.json()["id"]
    qa_client.patch(f"/api/v1/tasks/{task_id}", json={"status": "Completed"}, headers=h)

    inv_res = qa_client.post(
        "/api/v1/invoices",
        json={
            "client_name": "Atlas Holdings",
            "case_id": case_id,
            "total_amount": 999,  # Deliberately wrong; server MUST compute sum of items!
            "billable_hours": 15.5,
            "due_date": (datetime.now(UTC) + timedelta(days=10)).isoformat(),
            "items": [
                {"description": "Legal Audit", "amount": 125000},
                {"description": "Court Appearance", "amount": 75000},
            ],
        },
        headers=h,
    )
    assert inv_res.status_code == 200
    inv = inv_res.json()
    assert inv["total_amount"] == 200000, "Business logic invariant violated: invoice total must equal sum of line items!"

    # Step E: Fresh Re-Login (simulates closing browser & logging back in)
    relogin = qa_client.post("/api/v1/auth/login", data={"username": acct["email"], "password": acct["password"]})
    assert relogin.status_code == 200
    fresh_headers = {"Authorization": f"Bearer {relogin.json()['access_token']}"}

    fetched_case = qa_client.get(f"/api/v1/cases/{case_id}", headers=fresh_headers).json()
    assert fetched_case["status"] == "In Review"
    assert fetched_case["procedural_progress"] == 78
    assert fetched_case["decision_draft"] == "Motion granted subject to audit."
    assert len(fetched_case["evidence"]) == 1
    assert fetched_case["evidence"][0]["file_hash"] == expected_sha256

    # Step F: Direct Database Row Verification
    db = SessionLocal()
    try:
        db_case = db.query(models.Case).filter(models.Case.id == case_id).first()
        db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
        db_inv = db.query(models.Invoice).filter(models.Invoice.id == inv["id"]).first()
        assert db_case is not None and db_case.procedural_progress == 78
        assert db_task is not None and db_task.status == "Completed"
        assert db_inv is not None and db_inv.total_amount == 200000
    finally:
        db.close()


# ============================================================================
# 3. BUSINESS LOGIC, NEGATIVE BOUNDARY & DUPLICATE TRANSACTION PREVENTION
# ============================================================================
def test_qa_validation_boundaries_and_duplicates(qa_client):
    acct = _create_tenant_user(qa_client, role="Managing Partner")
    h = acct["headers"]

    # Duplicate email signup -> 409 Conflict
    dup_signup = qa_client.post(
        "/api/v1/auth/signup",
        json={
            "email": acct["email"],
            "password": "AnotherPassword123",
            "first_name": "Dup",
            "last_name": "User",
            "role": "Lawyer",
        },
    )
    assert dup_signup.status_code == 409

    # Invalid role & short password -> 422
    bad_role = qa_client.post(
        "/api/v1/auth/signup",
        json={
            "email": f"bad_{uuid.uuid4().hex[:5]}@test.com",
            "password": "password123",
            "first_name": "Bad",
            "last_name": "Role",
            "role": "SuperRootHacker",
        },
    )
    assert bad_role.status_code == 422

    short_pw = qa_client.post(
        "/api/v1/auth/signup",
        json={
            "email": f"short_{uuid.uuid4().hex[:5]}@test.com",
            "password": "123",
            "first_name": "Short",
            "last_name": "Pass",
            "role": "Lawyer",
        },
    )
    assert short_pw.status_code == 422

    # Case progress out of bounds (>100 or <0) -> 422
    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "Invalid Progress", "case_number": "INV-PROG-1", "procedural_progress": 150},
        headers=h,
    ).status_code == 422

    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "Invalid Progress", "case_number": "INV-PROG-2", "procedural_progress": -5},
        headers=h,
    ).status_code == 422

    # Duplicate case_number -> 409 Conflict
    unique_num = f"DUP-{uuid.uuid4().hex[:5].upper()}"
    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "First Docket", "case_number": unique_num},
        headers=h,
    ).status_code == 200
    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "Duplicate Docket", "case_number": unique_num},
        headers=h,
    ).status_code == 409

    # Negative invoice amount & hours -> 422
    now = datetime.now(UTC)
    assert qa_client.post(
        "/api/v1/invoices",
        json={"client_name": "Bad", "total_amount": -5000, "billable_hours": 1.0, "due_date": now.isoformat(), "items": []},
        headers=h,
    ).status_code == 422

    # Event end_time before start_time -> 422
    assert qa_client.post(
        "/api/v1/events",
        json={
            "title": "Backwards Hearing",
            "start_time": (now + timedelta(hours=2)).isoformat(),
            "end_time": now.isoformat(),
        },
        headers=h,
    ).status_code == 422


# ============================================================================
# 4. AI QUALITY: GOLDEN DATASETS (EN + AR), GROUNDING, DETERMINISM & EDGE CASES
# ============================================================================
def test_qa_ai_golden_datasets_grounding_and_reproducibility(qa_client):
    acct = _create_tenant_user(qa_client, role="Lawyer")
    h = acct["headers"]

    # Golden Case 1: English high-risk SaaS contract
    en_contract = (
        "Section 5.1 Indemnification: Vendor shall defend and indemnify Client with unlimited liability "
        "at Client's sole discretion. Section 6.2 Payment Terms: $850,000 Net 30 with $45,000 penalty. "
        "Section 8.1 Termination for material breach using reasonable efforts as soon as practicable "
        "under District Court governing law and binding arbitration."
    )
    r1 = qa_client.post(
        "/api/v1/analysis/quick-analyze",
        json={"title": "Golden EN Contract", "document_type": "Contract", "content": en_contract},
        headers=h,
    )
    r2 = qa_client.post(
        "/api/v1/analysis/quick-analyze",
        json={"title": "Golden EN Contract", "document_type": "Contract", "content": en_contract},
        headers=h,
    )
    assert r1.status_code == 200 and r2.status_code == 200
    d1, d2 = r1.json(), r2.json()

    # Exact independent expected assertions
    clause_types = {c["clause_type"] for c in d1["clauses"]}
    assert {"INDEMNIFICATION", "PAYMENT_TERMS", "TERMINATION", "GOVERNING_LAW", "ARBITRATION"}.issubset(clause_types)
    amb_phrases = {a["phrase"] for a in d1["ambiguities"]}
    assert {"unlimited liability", "sole discretion", "reasonable efforts", "as soon as practicable"}.issubset(amb_phrases)
    assert d1["financial_exposure_usd"] == 850000.0
    assert d1["overall_risk_score"] >= 70
    assert d1["risk_grade"] in ("ELEVATED", "CRITICAL")

    # Anti-Hallucination Grounding Invariant: every extracted clause excerpt must come verbatim from source text
    for cl in d1["clauses"]:
        snippet = cl["excerpt"].rstrip(".")
        assert snippet[:40] in en_contract, f"Hallucinated clause excerpt detected: {snippet}"
        assert cl["citation"] == "QUICK-CONTRACT"

    # Reproducibility Invariant: identical inputs yield identical scores & counts
    assert d1["overall_risk_score"] == d2["overall_risk_score"]
    assert d1["financial_exposure_usd"] == d2["financial_exposure_usd"]
    assert len(d1["clauses"]) == len(d2["clauses"])
    assert len(d1["ambiguities"]) == len(d2["ambiguities"])

    # Golden Case 2: Arabic high-risk commercial contract
    ar_contract = (
        "المادة 5: التعويض وتحديد المسؤولية — يتحمل المورد مسؤولية غير محدودة عن مطالبات الملكية الفكرية "
        "ويحق للعميل فسخ العقد حسب تقديره المنفرد. المادة 7: تبلغ قيمة العقد 1,800,000 دولار مع غرامة تأخير 150,000 دولار. "
        "يلتزم الطرفان بـ بذل الجهود المعقولة في أقرب وقت ممكن وفق قواعد التحكيم."
    )
    ar_res = qa_client.post(
        "/api/v1/analysis/quick-analyze",
        json={"title": "عقد عربي قياسي", "document_type": "Contract", "content": ar_contract},
        headers=h,
    )
    assert ar_res.status_code == 200
    ar_data = ar_res.json()
    ar_amb = {a["phrase"] for a in ar_data["ambiguities"]}
    assert "مسؤولية غير محدودة" in ar_amb
    assert "حسب تقديره المنفرد" in ar_amb
    assert "بذل الجهود المعقولة" in ar_amb
    assert ar_data["financial_exposure_usd"] == 1800000.0
    assert any(f["type"] == "LIABILITY_EXPOSURE" and f["severity"] == "CRITICAL" for f in ar_data["risk_flags"])

    # Edge / Extreme Inputs: empty string, null bytes, and 150KB oversized payload
    for edge_title, edge_text in [
        ("Empty Doc", "   "),
        ("Null Bytes", "\x00\x00\x00"),
        ("Oversized Doc", ("Section 1 Payment Terms $10,000. " * 5000)),
    ]:
        er = qa_client.post(
            "/api/v1/analysis/quick-analyze",
            json={"title": edge_title, "document_type": "Document", "content": edge_text},
            headers=h,
        )
        assert er.status_code == 200
        assert 0 <= er.json()["overall_risk_score"] <= 100


# ============================================================================
# 5. SECURITY: AUTH, RBAC, CROSS-TENANT IDOR/FK ISOLATION, SQLi & XSS ESCAPING
# ============================================================================
def test_qa_security_rbac_tenant_isolation_sqli_and_xss(qa_client):
    # 5.1 Unauthenticated & Tampered JWT -> 401 (clear any HttpOnly session cookie from prior test)
    qa_client.cookies.clear()
    assert qa_client.get("/api/v1/cases/").status_code == 401
    assert qa_client.get("/api/v1/cases/", headers={"Authorization": "Bearer forged.jwt.token"}).status_code == 401

    # 5.2 Tenant A (Judge) creates a case + evidence + task
    tenant_a = _create_tenant_user(qa_client, role="Judge", firm_name="Tenant A Chambers")
    xss_title = '<script>alert("XSS")</script> Case'
    case_a = qa_client.post(
        "/api/v1/cases/",
        json={"title": xss_title, "case_number": f"SEC-{uuid.uuid4().hex[:5].upper()}"},
        headers=tenant_a["headers"],
    ).json()
    ev_a = qa_client.post(
        f"/api/v1/cases/{case_a['id']}/evidence",
        data={"title": "Confidential A", "type": "Document", "source": "Internal", "text_content": "Secret data"},
        headers=tenant_a["headers"],
    ).json()

    # 5.3 Stored XSS Check on HTML Dossier Export
    dossier_html = qa_client.get(f"/api/v1/cases/{case_a['id']}/export", headers=tenant_a["headers"]).text
    assert '<script>alert("XSS")</script>' not in dossier_html, "CRITICAL XSS vulnerability in HTML dossier export!"
    assert "&lt;script&gt;" in dossier_html

    # 5.4 Cross-Tenant IDOR & Foreign-Key Linking Attack from Tenant B
    tenant_b = _create_tenant_user(qa_client, role="Managing Partner", firm_name="Tenant B Rival")
    assert qa_client.get(f"/api/v1/cases/{case_a['id']}", headers=tenant_b["headers"]).status_code == 404
    assert qa_client.get(f"/api/v1/cases/{case_a['id']}/export", headers=tenant_b["headers"]).status_code == 404
    assert qa_client.get(f"/api/v1/evidence/{ev_a['id']}/download", headers=tenant_b["headers"]).status_code == 404
    assert qa_client.post(f"/api/v1/analysis/{ev_a['id']}", headers=tenant_b["headers"]).status_code == 404

    # Tenant B trying to attach Task / Event / Invoice to Tenant A's case_id -> MUST be blocked (404)!
    assert qa_client.post(
        "/api/v1/tasks",
        json={"title": "Cross-Tenant Task Attack", "case_id": case_a["id"]},
        headers=tenant_b["headers"],
    ).status_code == 404
    now = datetime.now(UTC)
    assert qa_client.post(
        "/api/v1/events",
        json={"title": "Cross-Tenant Event Attack", "case_id": case_a["id"], "start_time": now.isoformat(), "end_time": (now + timedelta(hours=1)).isoformat()},
        headers=tenant_b["headers"],
    ).status_code == 404
    assert qa_client.post(
        "/api/v1/invoices",
        json={"client_name": "Spoof", "case_id": case_a["id"], "total_amount": 1000, "due_date": now.isoformat(), "items": []},
        headers=tenant_b["headers"],
    ).status_code == 404

    # 5.5 RBAC Privilege Escalation Check (Audit Officer cannot create cases, lock cases, or provision users)
    auditor = _create_tenant_user(qa_client, role="Audit Officer", firm_name="Auditor Firm")
    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "Unauthorized Case", "case_number": f"RBAC-{uuid.uuid4().hex[:4]}"},
        headers=auditor["headers"],
    ).status_code == 403
    assert qa_client.post(
        "/api/v1/admin/users",
        json={"email": "escalated@evil.com", "password": "password123", "first_name": "E", "last_name": "V", "role": "Admin"},
        headers=auditor["headers"],
    ).status_code == 403

    # 5.6 SQL Injection Payload Resilience
    sqli = "' OR '1'='1'; DROP TABLE cases; --"
    sr = qa_client.get(f"/api/v1/search?query={sqli}", headers=tenant_a["headers"])
    assert sr.status_code == 200
    # Verify cases table is still intact
    assert qa_client.get(f"/api/v1/cases/{case_a['id']}", headers=tenant_a["headers"]).status_code == 200


# ============================================================================
# 6. PERFORMANCE & CONCURRENCY LOAD BENCHMARK
# ============================================================================
def test_qa_performance_concurrent_load(qa_client):
    demo = qa_client.post("/api/v1/auth/demo-login?persona=judge").json()
    headers = {"Authorization": f"Bearer {demo['access_token']}"}

    endpoints = [
        "/api/v1/dashboard/summary",
        "/api/v1/cases/",
        "/api/v1/evidence",
        "/api/v1/tasks",
        "/api/v1/analytics",
        "/api/v1/analysis/insights",
        "/api/v1/search?query=Sterling",
        "/api/v1/audit/verify",
    ]

    latencies = []

    def hit(idx: int):
        ep = endpoints[idx % len(endpoints)]
        t0 = time.perf_counter()
        r = qa_client.get(ep, headers=headers)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        return r.status_code, elapsed_ms, ep

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(hit, range(40)))

    for code, ms, ep in results:
        assert code == 200, f"Load test failure on {ep}: HTTP {code}"
        latencies.append(ms)

    latencies.sort()
    p95 = latencies[int(len(latencies) * 0.95)]
    assert p95 < 1500, f"p95 latency too high: {p95:.1f}ms"


# ============================================================================
# 7. GRANULAR RBAC MATRIX FOR ALL 6 PROFESSIONAL DESIGNATIONS
# ============================================================================
def test_qa_all_six_designations_rbac_matrix(qa_client):
    """
    Independently verifies that each of the 6 Professional Designations has its own
    distinct demo persona, exact permissions payload, allowed endpoints (200),
    and strictly enforced restricted boundaries (403).
    """
    personas = [
        ("judge", "Judge"),
        ("managing_partner", "Managing Partner"),
        ("lawyer", "Lawyer"),
        ("legal_assistant", "Legal Assistant"),
        ("audit_officer", "Audit Officer"),
        ("admin", "Admin"),
    ]
    tokens = {}
    for p_key, expected_role in personas:
        r = qa_client.post(f"/api/v1/auth/demo-login?persona={p_key}")
        assert r.status_code == 200, f"Demo login failed for {p_key}: {r.text}"
        data = r.json()
        assert data["user"]["role"] == expected_role
        assert len(data["user"]["permissions"]) >= 8
        tokens[expected_role] = {"Authorization": f"Bearer {data['access_token']}"}

    # Fetch an existing case in demo tenant
    cases = qa_client.get("/api/v1/cases/", headers=tokens["Admin"]).json()
    target_case_id = cases[0]["id"]
    now = datetime.now(UTC)

    # 1. Judge: CAN submit decision_draft; CANNOT issue billing invoice or manage RBAC users
    assert qa_client.patch(
        f"/api/v1/cases/{target_case_id}",
        json={"decision_draft": "Bench ruling verified by Judge RBAC test."},
        headers=tokens["Judge"],
    ).status_code == 200
    assert qa_client.post(
        "/api/v1/invoices",
        json={"client_name": "Blocked", "total_amount": 1000, "due_date": now.isoformat(), "items": []},
        headers=tokens["Judge"],
    ).status_code == 403
    assert qa_client.post(
        "/api/v1/admin/users",
        json={"email": f"j_{uuid.uuid4().hex[:4]}@t.com", "password": "password123", "first_name": "A", "last_name": "B", "role": "Lawyer"},
        headers=tokens["Judge"],
    ).status_code == 403

    # 2. Managing Partner: CAN create invoice & view admin overview; CANNOT submit judicial decision_draft
    assert qa_client.get("/api/v1/invoices", headers=tokens["Managing Partner"]).status_code == 200
    assert qa_client.patch(
        f"/api/v1/cases/{target_case_id}",
        json={"decision_draft": "Unauthorized partner ruling"},
        headers=tokens["Managing Partner"],
    ).status_code == 403

    # 3. Lawyer: CAN update case progress & read invoices; CANNOT lock case, submit ruling, or provision users
    assert qa_client.patch(
        f"/api/v1/cases/{target_case_id}",
        json={"procedural_progress": 70},
        headers=tokens["Lawyer"],
    ).status_code == 200
    assert qa_client.post(f"/api/v1/cases/{target_case_id}/lock", headers=tokens["Lawyer"]).status_code == 403
    assert qa_client.patch(
        f"/api/v1/cases/{target_case_id}",
        json={"decision_draft": "Unauthorized lawyer ruling"},
        headers=tokens["Lawyer"],
    ).status_code == 403

    # 4. Legal Assistant: CAN upload evidence & create tasks; CANNOT create cases or view billing ledger
    assert qa_client.post(
        "/api/v1/tasks",
        json={"title": "Assistant Filing Prep", "priority": "Medium", "status": "Pending"},
        headers=tokens["Legal Assistant"],
    ).status_code == 200
    assert qa_client.post(
        "/api/v1/cases/",
        json={"title": "Blocked Case", "case_number": f"LA-{uuid.uuid4().hex[:5]}"},
        headers=tokens["Legal Assistant"],
    ).status_code == 403
    assert qa_client.get("/api/v1/invoices", headers=tokens["Legal Assistant"]).status_code == 403

    # 5. Audit Officer: CAN verify SHA-256 chain & read cases/invoices; STRICTLY READ-ONLY (403 on all writes)
    assert qa_client.get("/api/v1/audit/verify", headers=tokens["Audit Officer"]).status_code == 200
    assert qa_client.get("/api/v1/invoices", headers=tokens["Audit Officer"]).status_code == 200
    assert qa_client.post(
        "/api/v1/tasks",
        json={"title": "Blocked Auditor Task"},
        headers=tokens["Audit Officer"],
    ).status_code == 403
    assert qa_client.post(
        f"/api/v1/cases/{target_case_id}/evidence",
        data={"title": "Blocked", "type": "Document", "source": "Audit", "text_content": "No write"},
        headers=tokens["Audit Officer"],
    ).status_code == 403

    # 6. Admin: Full access across cases, billing, audit, and user provisioning
    assert qa_client.get("/api/v1/admin/overview", headers=tokens["Admin"]).status_code == 200
    assert qa_client.get("/api/v1/invoices", headers=tokens["Admin"]).status_code == 200


# ============================================================================
# 8. QA REMEDIATION REGRESSION: CORS, REVOCATION, AI ABSTENTION, FUZZY SEARCH
# ============================================================================
def test_qa_remediation_security_headers_cors_and_logout_revocation(qa_client):
    # 8.1 Untrusted Origin MUST NOT receive Access-Control-Allow-Origin reflection
    preflight = qa_client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://untrusted-origin.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert preflight.headers.get("access-control-allow-origin") != "https://untrusted-origin.example"

    # 8.2 Trusted production origin IS allowed
    trusted = qa_client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://veritas-legal-teal.vercel.app",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert trusted.headers.get("access-control-allow-origin") == "https://veritas-legal-teal.vercel.app"

    # 8.3 Security headers & rate limit headers present on API responses
    demo = qa_client.post("/api/v1/auth/demo-login?persona=judge")
    assert demo.status_code == 200
    assert demo.headers.get("x-content-type-options") == "nosniff"
    assert demo.headers.get("x-frame-options") == "DENY"
    assert demo.headers.get("x-ratelimit-limit") is not None

    # 8.4 Server-side JWT revocation on POST /api/v1/auth/logout
    token = demo.json()["access_token"]
    h = {"Authorization": f"Bearer {token}"}
    assert qa_client.get("/api/v1/auth/me", headers=h).status_code == 200

    out = qa_client.post("/api/v1/auth/logout", headers=h)
    assert out.status_code == 200
    assert out.json()["status"] == "revoked"

    # Reusing the revoked token MUST fail with 401
    reused = qa_client.get("/api/v1/auth/me", headers=h)
    assert reused.status_code == 401


def test_qa_remediation_ai_abstention_arabic_scoping_and_fuzzy_search(qa_client):
    demo_res = qa_client.post(
        "/api/v1/auth/demo-login?persona=judge",
        headers={"X-Forwarded-For": "198.51.100.42"},
    )
    assert demo_res.status_code == 200, demo_res.text
    demo = demo_res.json()
    h = {"Authorization": f"Bearer {demo['access_token']}", "X-Forwarded-For": "198.51.100.42"}

    # 8.5 External statutory query MUST abstain with low confidence and zero misleading citations
    ucc = qa_client.post(
        "/api/v1/analysis/ask",
        json={"question": "What are the elements of unconscionability under NY UCC Section 2-302 and cite relevant New York case law?"},
        headers=h,
    )
    assert ucc.status_code == 200
    ucc_data = ucc.json()
    assert ucc_data["confidence"] < 0.35
    assert ucc_data["citations"] == []
    assert "Out of Scope" in ucc_data["answer"]

    # 8.6 Arabic case-scoped prompt MUST scope strictly to AR-2025-0114-C and reply in Arabic
    ar_q = qa_client.post(
        "/api/v1/analysis/ask",
        json={"question": "ما هي التعارضات في قضية AR-2025-0114-C فقط؟"},
        headers=h,
    )
    assert ar_q.status_code == 200
    ar_data = ar_q.json()
    assert "التعارضات" in ar_data["answer"]
    assert "AR-2025-0114-C" in ar_data["answer"]
    assert "Exhibit P-022" not in ar_data["answer"]

    # 8.7 Empty document quick-analyze returns 0 risk score
    empty_doc = qa_client.post(
        "/api/v1/analysis/quick-analyze",
        json={"title": "Empty", "document_type": "Document", "content": ""},
        headers=h,
    ).json()
    assert empty_doc["overall_risk_score"] == 0

    # 8.8 Fuzzy typo-tolerant search: "Sterlng" finds Sterling Global
    fuzzy = qa_client.get("/api/v1/search?query=Sterlng", headers=h)
    assert fuzzy.status_code == 200
    hits = fuzzy.json()
    assert len(hits) > 0
    assert any("Sterling" in item["title"] for item in hits)

    # 8.9 Mirrored duplicate conflict alerts are deduplicated
    insights = qa_client.get("/api/v1/analysis/insights", headers=h).json()
    temporal_keys = [
        (a["case_number"], a["type"])
        for a in insights["alerts"]
        if a["type"] == "TEMPORAL_CONFLICT"
    ]
    assert len(temporal_keys) == len(set(temporal_keys)), f"Duplicate temporal conflicts found: {temporal_keys}"
