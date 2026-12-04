from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse, FileResponse, PlainTextResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta
import difflib
import os
import re
from app.core import models, database, security, exporter
from app.analysis import service as ai_service
from . import legacy_schemas as schemas

router = APIRouter()


# ========================
# DASHBOARD SUMMARY
# ========================
@router.get("/dashboard/summary", tags=["dashboard"])
def get_dashboard_summary(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    fid = current_user.firm_id
    cases = db.query(models.Case).filter(models.Case.firm_id == fid).order_by(models.Case.registered_at.desc()).all()
    evidences = db.query(models.Evidence).filter(models.Evidence.firm_id == fid).all()
    tasks = db.query(models.Task).filter(models.Task.firm_id == fid).all()
    events = db.query(models.Event).filter(models.Event.firm_id == fid).order_by(models.Event.start_time.asc()).all()
    jobs = (
        db.query(models.AnalysisJob)
        .filter(models.AnalysisJob.firm_id == fid)
        .order_by(models.AnalysisJob.created_at.desc())
        .limit(20)
        .all()
    )

    active_cases = [c for c in cases if c.status not in ("Closed",)]
    conflict_evidences = [e for e in evidences if e.status == "Conflict Detected"]
    pending_tasks = [t for t in tasks if t.status != "Completed"]
    verified_ev = [e for e in evidences if e.status == "Verified"]
    avg_progress = int(sum((c.procedural_progress or 0) for c in cases) / len(cases)) if cases else 0

    ai_alerts = []
    seen_alert_keys = set()
    for job in jobs:
        res = job.result or {}
        ev = job.evidence
        case = ev.case if ev else None
        for flag in res.get("risk_flags", []):
            flag_type = flag.get("type", "ALERT")
            conflicting_id = flag.get("conflicting_citation")
            if conflicting_id and ev:
                pair_key = tuple(sorted([str(ev.id), str(conflicting_id)]))
                dedup_key = (case.id if case else None, flag_type, pair_key)
            else:
                dedup_key = (case.id if case else None, flag_type, str(ev.id if ev else ""), flag.get("message", "")[:60])
            if dedup_key in seen_alert_keys:
                continue
            seen_alert_keys.add(dedup_key)
            ai_alerts.append({
                "type": flag_type,
                "severity": flag.get("severity", "MEDIUM"),
                "title": flag_type.replace("_", " ").title(),
                "message": flag.get("message", ""),
                "case_id": case.id if case else None,
                "case_number": case.case_number if case else "N/A",
                "evidence_id": ev.id if ev else None,
            })

    return {
        "kpis": {
            "active_cases": len(active_cases),
            "total_cases": len(cases),
            "hearings_scheduled": len(events),
            "pending_decisions": len([c for c in cases if c.status in ("In Review", "Hearing Set", "Pending", "Active") and not c.decision_draft]),
            "conflict_alerts": len(conflict_evidences),
            "pending_evidence": len([e for e in evidences if e.status in ("Pending", "Conflict Detected")]),
            "verified_evidence": len(verified_ev),
            "open_tasks": len(pending_tasks),
            "readiness_score": avg_progress,
        },
        "active_filings": [
            {
                "id": c.id,
                "case_number": c.case_number,
                "title": c.title,
                "parties": c.parties or {},
                "status": c.status,
                "judge": c.judge,
                "court": c.court,
                "procedural_progress": c.procedural_progress or 0,
                "evidence_count": len(c.evidence),
                "has_conflict": any(e.status == "Conflict Detected" for e in c.evidence),
            }
            for c in cases[:8]
        ],
        "ai_alerts": ai_alerts[:6],
        "upcoming_events": [
            {
                "id": ev.id,
                "title": ev.title,
                "event_type": ev.event_type,
                "start_time": ev.start_time,
                "location": ev.location,
                "case_id": ev.case_id,
            }
            for ev in events[:5]
        ],
    }


# ========================
# ANALYTICS
# ========================
@router.get("/analytics", tags=["analytics"])
def get_judicial_analytics(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    fid = current_user.firm_id
    cases = db.query(models.Case).filter(models.Case.firm_id == fid).all()
    evidences = db.query(models.Evidence).filter(models.Evidence.firm_id == fid).all()
    tasks = db.query(models.Task).filter(models.Task.firm_id == fid).all()
    invoices = db.query(models.Invoice).filter(models.Invoice.firm_id == fid).all()
    jobs = db.query(models.AnalysisJob).filter(models.AnalysisJob.firm_id == fid).all()
    audit_status = security.verify_audit_chain(db, fid)

    status_counts = {}
    for c in cases:
        status_counts[c.status] = status_counts.get(c.status, 0) + 1

    ev_status_counts = {}
    for e in evidences:
        ev_status_counts[e.status] = ev_status_counts.get(e.status, 0) + 1

    risk_buckets = {"LOW (0-24)": 0, "MODERATE (25-49)": 0, "ELEVATED (50-74)": 0, "CRITICAL (75-100)": 0}
    for e in evidences:
        rs = e.risk_score or 0
        if rs >= 75:
            risk_buckets["CRITICAL (75-100)"] += 1
        elif rs >= 50:
            risk_buckets["ELEVATED (50-74)"] += 1
        elif rs >= 25:
            risk_buckets["MODERATE (25-49)"] += 1
        else:
            risk_buckets["LOW (0-24)"] += 1

    total_clauses = sum(len((j.result or {}).get("clauses", [])) for j in jobs)
    total_ambiguities = sum(len((j.result or {}).get("ambiguities", [])) for j in jobs)
    total_flags = sum(len((j.result or {}).get("risk_flags", [])) for j in jobs)
    avg_latency_ms = int(sum((j.latency_ms or 0) for j in jobs) / len(jobs)) if jobs else 0
    doc_financial_exposure = sum(float((j.result or {}).get("financial_exposure_usd", 0) or 0) for j in jobs)

    settled_cents = sum(i.total_amount for i in invoices if i.status in ("Settled", "Paid"))
    pending_cents = sum(i.total_amount for i in invoices if i.status not in ("Settled", "Paid"))
    total_hours = sum(i.billable_hours or 0 for i in invoices)

    task_completion = (
        round((len([t for t in tasks if t.status == "Completed"]) / len(tasks)) * 100, 1) if tasks else 100.0
    )

    return {
        "overview": {
            "total_cases": len(cases),
            "total_evidence": len(evidences),
            "total_xai_jobs": len(jobs),
            "avg_ai_latency_ms": avg_latency_ms,
            "total_clauses_extracted": total_clauses,
            "total_ambiguities_flagged": total_ambiguities,
            "total_risk_flags": total_flags,
            "task_completion_rate": task_completion,
            "audit_chain_verified": audit_status["verified"],
            "audit_records_count": audit_status["total_records"],
        },
        "case_status_distribution": [{"label": k, "count": v} for k, v in status_counts.items()],
        "evidence_status_distribution": [{"label": k, "count": v} for k, v in ev_status_counts.items()],
        "risk_distribution": [{"label": k, "count": v} for k, v in risk_buckets.items()],
        "financials": {
            "settled_revenue_usd": settled_cents / 100.0,
            "unsettled_receivables_usd": pending_cents / 100.0,
            "total_billed_usd": (settled_cents + pending_cents) / 100.0,
            "verified_billable_hours": round(total_hours, 1),
            "detected_document_exposure_usd": doc_financial_exposure,
        },
        "case_risk_matrix": [
            {
                "id": c.id,
                "case_number": c.case_number,
                "title": c.title,
                "status": c.status,
                "progress": c.procedural_progress or 0,
                "evidence_count": len(c.evidence),
                "max_risk_score": max([e.risk_score or 0 for e in c.evidence], default=0),
                "conflicts": len([e for e in c.evidence if e.status == "Conflict Detected"]),
            }
            for c in cases
        ],
    }


# ========================
# EVIDENCE LIBRARY (FIRM-WIDE)
# ========================
@router.get("/evidence", tags=["evidence"])
def list_all_evidence(
    case_id: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    q = db.query(models.Evidence).filter(models.Evidence.firm_id == current_user.firm_id)
    if case_id:
        q = q.filter(models.Evidence.case_id == case_id)
    if status_filter and status_filter.lower() != "all":
        q = q.filter(models.Evidence.status == status_filter)

    items = q.order_by(models.Evidence.created_at.desc()).all()
    output = []
    for ev in items:
        latest_job = (
            db.query(models.AnalysisJob)
            .filter(models.AnalysisJob.evidence_id == ev.id)
            .order_by(models.AnalysisJob.created_at.desc())
            .first()
        )
        output.append({
            "id": ev.id,
            "case_id": ev.case_id,
            "case_number": ev.case.case_number if ev.case else "N/A",
            "case_title": ev.case.title if ev.case else "Unassigned",
            "title": ev.title,
            "type": ev.type,
            "source": ev.source,
            "file_name": ev.file_name,
            "file_hash": ev.file_hash,
            "previous_hash": ev.previous_hash,
            "file_size": ev.file_size,
            "extracted_text": ev.extracted_text,
            "status": ev.status,
            "risk_score": ev.risk_score or 0,
            "audit_chain": ev.audit_chain or [],
            "collected_at": ev.collected_at,
            "created_at": ev.created_at,
            "latest_analysis": latest_job.result if latest_job else None,
            "reasoning_path": latest_job.reasoning_path if latest_job else [],
        })
    return output


@router.patch("/evidence/{evidence_id}/status", tags=["evidence"])
def update_evidence_status(
    evidence_id: str,
    new_status: str = Query(...),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("evidence:verify")),
):
    ev = db.query(models.Evidence).filter(
        models.Evidence.id == evidence_id,
        models.Evidence.firm_id == current_user.firm_id,
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    ev.status = new_status
    chain = list(ev.audit_chain or [])
    chain.append({
        "action": f"STATUS_CHANGED_TO_{new_status.upper()}",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "user": current_user.email,
    })
    ev.audit_chain = chain
    db.commit()

    security.log_audit(
        db, current_user.id, current_user.firm_id, "UPDATE_EVIDENCE_STATUS", "evidence", ev.id, {"status": new_status}
    )
    return {"id": ev.id, "status": ev.status}


@router.get("/evidence/{evidence_id}/download", tags=["evidence"])
def download_evidence(
    evidence_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    ev = db.query(models.Evidence).filter(
        models.Evidence.id == evidence_id,
        models.Evidence.firm_id == current_user.firm_id,
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence not found")

    security.log_audit(
        db, current_user.id, current_user.firm_id, "DOWNLOAD_EVIDENCE", "evidence", ev.id, {"title": ev.title}
    )

    if ev.storage_path and os.path.isfile(ev.storage_path):
        return FileResponse(ev.storage_path, filename=ev.file_name or f"{ev.title}.txt")

    return PlainTextResponse(
        content=ev.extracted_text or f"Veritas Evidence Record: {ev.title}\nSHA-256: {ev.file_hash}",
        headers={"Content-Disposition": f'attachment; filename="{ev.file_name or ev.id}.txt"'},
    )


# ========================
# FIRM-WIDE TIMELINE
# ========================
@router.get("/timeline", tags=["timeline"])
def get_firm_timeline(
    case_id: Optional[str] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    q = db.query(models.Case).filter(models.Case.firm_id == current_user.firm_id)
    if case_id:
        q = q.filter(models.Case.id == case_id)
    cases = q.all()

    all_events = []
    for c in cases:
        all_events.extend(ai_service.AIService.generate_timeline(c))

    all_events.sort(key=lambda x: x["date"], reverse=True)
    return all_events


def _verify_case_belongs_to_firm(db: Session, case_id: Optional[str], firm_id: str) -> Optional[models.Case]:
    if not case_id:
        return None
    case = db.query(models.Case).filter(models.Case.id == case_id, models.Case.firm_id == firm_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Referenced case not found in your firm tenant.")
    return case


# ========================
# TASKS (HEARINGS & DEADLINES)
# ========================
@router.post("/tasks", response_model=schemas.Task, tags=["tasks"])
def create_task(
    task: schemas.TaskCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("tasks:write")),
):
    payload = task.model_dump()
    if not payload.get("assignee_name"):
        payload["assignee_name"] = f"{current_user.first_name} {current_user.last_name}"
    if payload.get("case_id"):
        case = _verify_case_belongs_to_firm(db, payload["case_id"], current_user.firm_id)
        if case and not payload.get("case_reference"):
            payload["case_reference"] = case.case_number

    db_task = models.Task(**payload, firm_id=current_user.firm_id)
    db.add(db_task)
    db.commit()
    db.refresh(db_task)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "CREATE_TASK", "tasks", db_task.id, {"title": db_task.title, "priority": db_task.priority}
    )
    return db_task


@router.get("/tasks", response_model=List[schemas.Task], tags=["tasks"])
def list_tasks(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    return (
        db.query(models.Task)
        .filter(models.Task.firm_id == current_user.firm_id)
        .order_by(models.Task.created_at.desc())
        .all()
    )


@router.patch("/tasks/{task_id}", response_model=schemas.Task, tags=["tasks"])
def update_task(
    task_id: str,
    task_update: schemas.TaskUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("tasks:write")),
):
    db_task = db.query(models.Task).filter(
        models.Task.id == task_id,
        models.Task.firm_id == current_user.firm_id,
    ).first()
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")

    updates = task_update.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(db_task, k, v)
    db.commit()
    db.refresh(db_task)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "UPDATE_TASK", "tasks", db_task.id, updates
    )
    return db_task


@router.delete("/tasks/{task_id}", tags=["tasks"])
def delete_task(
    task_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("tasks:write")),
):
    db_task = db.query(models.Task).filter(
        models.Task.id == task_id,
        models.Task.firm_id == current_user.firm_id,
    ).first()
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")

    db.delete(db_task)
    db.commit()
    security.log_audit(db, current_user.id, current_user.firm_id, "DELETE_TASK", "tasks", task_id)
    return {"deleted": True, "id": task_id}


# ========================
# CALENDAR / SESSIONS
# ========================
@router.post("/events", response_model=schemas.Event, tags=["calendar"])
def create_event(
    event: schemas.EventCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("calendar:write")),
):
    _verify_case_belongs_to_firm(db, event.case_id, current_user.firm_id)
    db_event = models.Event(**event.model_dump(), firm_id=current_user.firm_id)
    db.add(db_event)
    db.commit()
    db.refresh(db_event)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "SCHEDULE_SESSION", "events", db_event.id, {"title": db_event.title}
    )
    return db_event


@router.get("/events", response_model=List[schemas.Event], tags=["calendar"])
def list_events(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    return (
        db.query(models.Event)
        .filter(models.Event.firm_id == current_user.firm_id)
        .order_by(models.Event.start_time.asc())
        .all()
    )


# ========================
# BILLING / FINANCIAL LEDGER
# ========================
@router.post("/invoices", response_model=schemas.Invoice, tags=["billing"])
def create_invoice(
    invoice: schemas.InvoiceCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("billing:write")),
):
    _verify_case_belongs_to_firm(db, invoice.case_id, current_user.firm_id)
    count = db.query(models.Invoice).filter(models.Invoice.firm_id == current_user.firm_id).count()
    inv_num = invoice.invoice_number or f"INV-{datetime.utcnow().year}-{count + 1:03d}"

    # Mathematical Invariant: when line items are present, server computes authoritative total
    total = sum(i.amount for i in invoice.items) if invoice.items else invoice.total_amount

    db_invoice = models.Invoice(
        invoice_number=inv_num,
        client_name=invoice.client_name or "Institutional Client",
        case_id=invoice.case_id,
        total_amount=total,
        billable_hours=invoice.billable_hours or 0.0,
        status=invoice.status or "Pending",
        due_date=invoice.due_date,
        firm_id=current_user.firm_id,
    )
    db.add(db_invoice)
    db.flush()

    for item in invoice.items:
        db_item = models.InvoiceItem(**item.model_dump(), invoice_id=db_invoice.id)
        db.add(db_item)

    db.commit()
    db.refresh(db_invoice)

    security.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "CREATE_INVOICE",
        "invoices",
        db_invoice.id,
        {"invoice_number": inv_num, "total_cents": db_invoice.total_amount},
    )
    return db_invoice


@router.get("/invoices", response_model=List[schemas.Invoice], tags=["billing"])
def list_invoices(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("billing:read")),
):
    return (
        db.query(models.Invoice)
        .filter(models.Invoice.firm_id == current_user.firm_id)
        .order_by(models.Invoice.created_at.desc())
        .all()
    )


@router.patch("/invoices/{invoice_id}", response_model=schemas.Invoice, tags=["billing"])
def update_invoice(
    invoice_id: str,
    inv_update: schemas.InvoiceUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("billing:write")),
):
    db_inv = db.query(models.Invoice).filter(
        models.Invoice.id == invoice_id,
        models.Invoice.firm_id == current_user.firm_id,
    ).first()
    if not db_inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    updates = inv_update.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(db_inv, k, v)
    db.commit()
    db.refresh(db_inv)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "UPDATE_INVOICE", "invoices", db_inv.id, updates
    )
    return db_inv


@router.get("/invoices/{invoice_id}/export", response_class=HTMLResponse, tags=["billing"])
def export_invoice_html(
    invoice_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    db_inv = db.query(models.Invoice).filter(
        models.Invoice.id == invoice_id,
        models.Invoice.firm_id == current_user.firm_id,
    ).first()
    if not db_inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    return exporter.generate_invoice_report(db_inv)


# ========================
# GLOBAL SEMANTIC SEARCH
# ========================
@router.get("/search", response_model=List[schemas.SearchResult], tags=["search"])
def search(
    query: str = Query(...),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    results = []
    fid = current_user.firm_id
    query_l = query.lower().strip()
    if not query_l:
        return []

    def normalize_text(text: str) -> str:
        t = (text or "").lower()
        # Normalize Arabic orthographic variants & remove diacritics for bilingual recall
        t = re.sub(r"[\u064B-\u0652\u0670]", "", t)
        t = re.sub(r"[أإآ]", "ا", t)
        t = t.replace("ة", "ه").replace("ى", "ي")
        return t

    norm_query = normalize_text(query_l)

    def calculate_relevance(text: str, q: str) -> float:
        if not text:
            return 0.0
        t = normalize_text(text)
        if q in t:
            return 0.96
        q_words = [w for w in re.findall(r"[\w\u0600-\u06FF]+", q) if len(w) > 1]
        if not q_words:
            return 0.0
        exact_hits = sum(1 for w in q_words if w in t)
        if exact_hits:
            return round(0.35 + 0.55 * (exact_hits / len(q_words)), 2)

        # Typo-tolerant fuzzy token matching (e.g. "Sterlng" -> "Sterling")
        hay_tokens = set(re.findall(r"[\w\u0600-\u06FF]+", t))
        fuzzy_scores = []
        for qw in q_words:
            if len(qw) < 4:
                continue
            best = 0.0
            for ht in hay_tokens:
                if abs(len(ht) - len(qw)) > 2:
                    continue
                ratio = difflib.SequenceMatcher(None, qw, ht).ratio()
                if ratio > best:
                    best = ratio
            if best >= 0.78:
                fuzzy_scores.append(best)
        if fuzzy_scores:
            avg_sim = sum(fuzzy_scores) / len(q_words)
            return round(min(0.84, 0.45 + 0.4 * avg_sim), 2)
        return 0.0

    cases = db.query(models.Case).filter(models.Case.firm_id == fid).all()
    for c in cases:
        haystack = f"{c.title} {c.case_number} {c.judge} {c.court} {c.description} {c.parties}"
        rel = calculate_relevance(haystack, norm_query)
        if rel > 0:
            results.append({
                "type": "Case",
                "id": c.id,
                "case_id": c.id,
                "title": c.title,
                "description": f"{c.case_number} • {c.status} • {c.court}",
                "relevance": rel,
            })

    evidences = db.query(models.Evidence).filter(models.Evidence.firm_id == fid).all()
    for e in evidences:
        haystack = f"{e.title} {e.type} {e.source} {e.extracted_text or ''}"
        rel = calculate_relevance(haystack, norm_query)
        if rel > 0:
            results.append({
                "type": "Evidence",
                "id": e.id,
                "case_id": e.case_id,
                "title": e.title,
                "description": f"{e.type} • Status: {e.status} • Risk: {e.risk_score or 0}/100",
                "relevance": rel,
            })

    tasks = db.query(models.Task).filter(models.Task.firm_id == fid).all()
    for t in tasks:
        haystack = f"{t.title} {t.case_reference or ''} {t.assignee_name or ''} {t.description or ''}"
        rel = calculate_relevance(haystack, norm_query)
        if rel > 0:
            results.append({
                "type": "Task",
                "id": t.id,
                "case_id": t.case_id,
                "title": t.title,
                "description": f"[{t.priority}] {t.status} • Case: {t.case_reference or 'General'}",
                "relevance": rel,
            })

    results.sort(key=lambda x: x["relevance"], reverse=True)
    return results[:25]


# ========================
# CRYPTOGRAPHIC AUDIT & GOVERNANCE ADMIN
# ========================
@router.get("/audit", tags=["audit"])
def get_audit_logs(
    limit: int = 100,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    logs = (
        db.query(models.SystemAudit)
        .filter(models.SystemAudit.firm_id == current_user.firm_id)
        .order_by(models.SystemAudit.timestamp.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "table_name": l.table_name,
            "record_id": l.record_id,
            "user_id": l.user_id,
            "user_email": l.user.email if l.user else "Veritas-System",
            "timestamp": l.timestamp,
            "details": l.details,
            "previous_row_hash": l.previous_row_hash,
            "row_hash": l.row_hash,
        }
        for l in logs
    ]


@router.get("/audit/verify", tags=["audit"])
def verify_firm_audit_logs(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    return security.verify_audit_chain(db, current_user.firm_id)


@router.get("/admin/overview", tags=["admin"])
def get_admin_overview(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    firm = db.query(models.Firm).filter(models.Firm.id == current_user.firm_id).first()
    users = db.query(models.User).filter(models.User.firm_id == current_user.firm_id).all()
    audit_verification = security.verify_audit_chain(db, current_user.firm_id)

    return {
        "firm": {
            "id": firm.id,
            "name": firm.name,
            "jurisdiction": firm.jurisdiction,
            "timezone": firm.timezone,
            "currency": firm.currency,
            "practice_areas": firm.practice_areas or [],
            "created_at": firm.created_at,
        }
        if firm
        else None,
        "users": [
            {
                "id": u.id,
                "email": u.email,
                "first_name": u.first_name,
                "last_name": u.last_name,
                "role": u.role,
                "is_active": u.is_active,
                "created_at": u.created_at,
            }
            for u in users
        ],
        "audit_verification": audit_verification,
        "available_roles": security.ALL_ROLES,
    }


@router.post("/admin/users", tags=["admin"])
def admin_invite_user(
    payload: schemas.AdminUserCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("admin:manage_users")),
):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered in Veritas")

    new_user = models.User(
        email=payload.email,
        hashed_password=security.get_password_hash(payload.password),
        first_name=payload.first_name,
        last_name=payload.last_name,
        role=payload.role,
        firm_id=current_user.firm_id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    security.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "PROVISION_USER",
        "users",
        new_user.id,
        {"email": new_user.email, "role": new_user.role},
    )
    return {
        "id": new_user.id,
        "email": new_user.email,
        "first_name": new_user.first_name,
        "last_name": new_user.last_name,
        "role": new_user.role,
        "is_active": new_user.is_active,
    }


@router.patch("/admin/users/{user_id}", tags=["admin"])
def admin_update_user(
    user_id: str,
    payload: schemas.AdminUserUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.require_permission("admin:manage_users")),
):
    target = db.query(models.User).filter(
        models.User.id == user_id,
        models.User.firm_id == current_user.firm_id,
    ).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found in tenant")

    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(target, k, v)
    db.commit()
    db.refresh(target)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "UPDATE_USER_RBAC", "users", target.id, updates
    )
    return {
        "id": target.id,
        "email": target.email,
        "role": target.role,
        "is_active": target.is_active,
    }
