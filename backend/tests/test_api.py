import pytest
from fastapi.testclient import TestClient
from main import app
from app.core.database import Base, engine, SessionLocal
from app.core import models
from datetime import datetime, timedelta
import uuid


@pytest.fixture(scope="module")
def test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module")
def client(test_db):
    with TestClient(app) as c:
        yield c


def _register_and_login(client, role="Judge", firm_name=None):
    email = f"user_{uuid.uuid4().hex[:8]}@court.gov"
    signup_res = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "password": "password123",
            "first_name": "Vance",
            "last_name": "Sterling",
            "role": role,
            "firm_name": firm_name or f"Chambers {uuid.uuid4().hex[:4]}",
        },
    )
    assert signup_res.status_code == 200
    login_res = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "password123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, signup_res.json()


@pytest.fixture(scope="module")
def auth_headers(client):
    headers, _ = _register_and_login(client, role="Admin", firm_name="Primary Judicial Chambers")
    return headers


def test_root_and_health(client):
    r1 = client.get("/")
    assert r1.status_code == 200
    assert "Veritas Legal Intelligence" in r1.json()["message"]

    r2 = client.get("/health")
    assert r2.status_code == 200
    assert r2.json()["status"] == "healthy"
    assert r2.json()["ai_engine"] == "Veritas-XAI-Ensemble-v2"


def test_auth_me(client, auth_headers):
    res = client.get("/api/v1/auth/me", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["role"] == "Admin"
    assert data["firm_id"] is not None
    assert "cases:decision_draft" in data["permissions"]
    assert "billing:write" in data["permissions"]


def test_full_case_evidence_xai_contradiction_and_dossier(client, auth_headers):
    case_num = f"CR-2025-{uuid.uuid4().hex[:4].upper()}"
    case_res = client.post(
        "/api/v1/cases/",
        json={
            "title": "State vs. Nexus Corp",
            "description": "Server breach and contract indemnification review.",
            "case_number": case_num,
            "court": "District Court of Appeals",
            "judge": "Hon. Vance Sterling",
            "case_types": ["Criminal", "Corporate"],
            "procedural_progress": 55,
        },
        headers=auth_headers,
    )
    assert case_res.status_code == 200
    case_id = case_res.json()["id"]

    # Upload Exhibit 1 (Forensic log)
    ev1_res = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        data={
            "title": "Exhibit P-100 Forensic Log",
            "type": "Forensic Log",
            "source": "Public Safety Office",
            "auto_analyze": "true",
            "text_content": (
                "On 2025-10-14 at 14:00 UTC the North Gate server room was unlocked and breached "
                "causing $1,500,000 in damages. Nexus Corp shall indemnify under unlimited liability "
                "using reasonable efforts as soon as practicable."
            ),
        },
        headers=auth_headers,
    )
    assert ev1_res.status_code == 200
    ev1 = ev1_res.json()
    assert ev1["file_hash"]
    assert ev1["risk_score"] > 30

    # Upload Exhibit 2 (Contradictory witness statement on same date with different time & polarity)
    ev2_res = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        data={
            "title": "Exhibit W-09 Witness Affidavit",
            "type": "Witness Statement",
            "source": "Defense Counsel",
            "auto_analyze": "true",
            "text_content": (
                "Under penalty of perjury, Witness John testifies that on 2025-10-14 at 16:00 UTC "
                "the North Gate room was locked and secured with authorized access only."
            ),
        },
        headers=auth_headers,
    )
    assert ev2_res.status_code == 200
    ev2 = ev2_res.json()
    assert ev2["status"] == "Conflict Detected"
    assert ev2["previous_hash"] == ev1["file_hash"]

    # Verify XAI job has clauses, ambiguities, contradictions, and reasoning path
    job_res = client.get(f"/api/v1/analysis/{ev2['id']}/status", headers=auth_headers)
    assert job_res.status_code == 200
    result = job_res.json()["result"]
    flag_types = {f["type"] for f in result["risk_flags"]}
    assert "TEMPORAL_CONFLICT" in flag_types or "FACTUAL_CONTRADICTION" in flag_types
    assert len(result["reasoning_path"]) >= 5

    # Export HTML Dossier
    export_res = client.get(f"/api/v1/cases/{case_id}/export", headers=auth_headers)
    assert export_res.status_code == 200
    assert "Veritas Judicial Intelligence" in export_res.text
    assert case_num in export_res.text

    # Lock Case & ensure immutability
    lock_res = client.post(f"/api/v1/cases/{case_id}/lock", headers=auth_headers)
    assert lock_res.status_code == 200
    assert lock_res.json()["status"] == "Locked"

    blocked_ev = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        data={"title": "Late Exhibit", "type": "Document", "source": "Test", "text_content": "Blocked"},
        headers=auth_headers,
    )
    assert blocked_ev.status_code == 403


def test_multitenant_isolation(client, auth_headers):
    # Create case under Tenant A
    c_res = client.post(
        "/api/v1/cases/",
        json={
            "title": "Confidential Tenant A Matter",
            "description": "Strict isolation check",
            "case_number": f"ISO-{uuid.uuid4().hex[:5].upper()}",
            "court": "High Court",
            "judge": "Hon. Vance Sterling",
            "case_types": ["Civil"],
        },
        headers=auth_headers,
    )
    case_id = c_res.json()["id"]

    # Tenant B must NOT see Tenant A's case
    other_headers, _ = _register_and_login(client, role="Lawyer", firm_name="Rival Law Firm")
    get_res = client.get(f"/api/v1/cases/{case_id}", headers=other_headers)
    assert get_res.status_code == 404


def test_quick_analyze_and_assistant(client, auth_headers):
    qa_res = client.post(
        "/api/v1/analysis/quick-analyze",
        json={
            "title": "Master SaaS Agreement",
            "document_type": "Contract",
            "content": (
                "Section 5.1 Indemnification: Vendor shall indemnify Client with unlimited liability "
                "at Client's sole discretion. Payment terms Net 30 for $250,000 with $15,000 penalty. "
                "Parties shall use reasonable efforts promptly."
            ),
        },
        headers=auth_headers,
    )
    assert qa_res.status_code == 200
    data = qa_res.json()
    assert len(data["clauses"]) >= 2
    assert len(data["ambiguities"]) >= 2
    assert data["financial_exposure_usd"] >= 250000
    assert data["overall_risk_score"] >= 50

    ask_res = client.post(
        "/api/v1/analysis/ask",
        json={"question": "What conflicts and risks exist in our cases?"},
        headers=auth_headers,
    )
    assert ask_res.status_code == 200
    assert ask_res.json()["answer"]


def test_tasks_events_invoices_dashboard_analytics_and_audit_chain(client, auth_headers):
    # Task create & status transition
    t_res = client.post(
        "/api/v1/tasks",
        json={"title": "File Appellate Brief", "priority": "Critical", "status": "Pending", "case_reference": "CR-2025-0042"},
        headers=auth_headers,
    )
    assert t_res.status_code == 200
    tid = t_res.json()["id"]

    upd = client.patch(f"/api/v1/tasks/{tid}", json={"status": "In Progress"}, headers=auth_headers)
    assert upd.status_code == 200
    assert upd.json()["status"] == "In Progress"

    # Event create
    now = datetime.utcnow()
    ev_res = client.post(
        "/api/v1/events",
        json={
            "title": "Oral Argument Session",
            "event_type": "hearing",
            "start_time": now.isoformat(),
            "end_time": (now + timedelta(hours=2)).isoformat(),
            "location": "Chamber 402",
        },
        headers=auth_headers,
    )
    assert ev_res.status_code == 200

    # Invoice create & update
    inv_res = client.post(
        "/api/v1/invoices",
        json={
            "client_name": "Sterling Global Corp",
            "total_amount": 500000,
            "billable_hours": 12.5,
            "status": "Pending",
            "due_date": (now + timedelta(days=7)).isoformat(),
            "items": [{"description": "Discovery Review", "amount": 500000}],
        },
        headers=auth_headers,
    )
    assert inv_res.status_code == 200
    inv_id = inv_res.json()["id"]
    assert client.patch(f"/api/v1/invoices/{inv_id}", json={"status": "Settled"}, headers=auth_headers).status_code == 200

    # Dashboard, Analytics, Search & Audit Chain Integrity Verification
    assert client.get("/api/v1/dashboard/summary", headers=auth_headers).status_code == 200
    assert client.get("/api/v1/analytics", headers=auth_headers).status_code == 200
    assert client.get("/api/v1/search?query=Nexus", headers=auth_headers).status_code == 200

    verify_res = client.get("/api/v1/audit/verify", headers=auth_headers)
    assert verify_res.status_code == 200
    assert verify_res.json()["verified"] is True
    assert verify_res.json()["total_records"] > 0
