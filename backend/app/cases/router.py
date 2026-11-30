from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile, Form
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session
from typing import List, Optional
import hashlib
import os
from datetime import datetime
from app.core import models, database, firebase as firebase_setup, security as auth, exporter
from app.analysis import service as ai_service
from . import schemas as case_schemas
from app.core.security import get_current_user, require_permission, has_permission

router = APIRouter(prefix="/cases", tags=["cases"])

STORAGE_ROOT = (
    "/tmp/veritas_storage"
    if os.getenv("VERCEL")
    else os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "storage"))
)
os.makedirs(STORAGE_ROOT, exist_ok=True)


@router.post("/", response_model=case_schemas.Case)
def create_case(
    case: case_schemas.CaseCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_permission("cases:create")),
):
    existing = db.query(models.Case).filter(models.Case.case_number == case.case_number.strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Case number '{case.case_number}' already exists.")

    payload = case.model_dump()
    payload["title"] = payload["title"].strip()
    payload["case_number"] = payload["case_number"].strip()
    if not payload.get("parties"):
        parts = case.title.split(" vs. ") if " vs. " in case.title else case.title.split(" v. ")
        payload["parties"] = {
            "plaintiff": parts[0].strip() if len(parts) > 1 else "Petitioner",
            "defendant": parts[1].strip() if len(parts) > 1 else "Respondent",
        }

    db_case = models.Case(**payload, firm_id=current_user.firm_id)
    db.add(db_case)
    db.flush()

    auth.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "CREATE_CASE",
        "cases",
        db_case.id,
        {"title": db_case.title, "case_number": db_case.case_number},
        commit=False,
    )

    db.commit()
    db.refresh(db_case)
    return db_case


@router.get("/", response_model=List[case_schemas.Case])
def list_cases(
    cursor: Optional[str] = None,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = db.query(models.Case).filter(models.Case.firm_id == current_user.firm_id)

    if status_filter and status_filter.lower() != "all":
        query = query.filter(models.Case.status == status_filter)

    if search:
        like = f"%{search}%"
        query = query.filter(
            (models.Case.title.ilike(like))
            | (models.Case.case_number.ilike(like))
            | (models.Case.judge.ilike(like))
            | (models.Case.court.ilike(like))
        )

    if cursor:
        query = query.filter(models.Case.id > cursor)

    return query.order_by(models.Case.registered_at.desc()).limit(limit).all()


@router.get("/{case_id}", response_model=case_schemas.Case)
def get_case(
    case_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()
    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found or access denied")
    return db_case


@router.patch("/{case_id}", response_model=case_schemas.Case)
def update_case(
    case_id: str,
    case_update: case_schemas.CaseUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_permission("cases:update")),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()
    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found")

    updates = case_update.model_dump(exclude_unset=True)
    if "decision_draft" in updates and not has_permission(current_user.role, "cases:decision_draft"):
        raise HTTPException(
            status_code=403,
            detail=f"Permission 'cases:decision_draft' required to submit judicial rulings. Current role: {current_user.role}",
        )

    if db_case.status == "Locked" and not has_permission(current_user.role, "cases:lock"):
        raise HTTPException(status_code=403, detail="Case is LOCKED and immutable.")

    for k, v in updates.items():
        setattr(db_case, k, v)

    action = "SUBMIT_DECISION_DRAFT" if "decision_draft" in updates else "UPDATE_CASE"
    auth.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        action,
        "cases",
        db_case.id,
        {"updated_fields": list(updates.keys())},
        commit=False,
    )
    db.commit()
    db.refresh(db_case)
    return db_case


@router.post("/{case_id}/lock", response_model=case_schemas.Case)
def lock_case(
    case_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_permission("cases:lock")),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()

    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found")

    db_case.status = "Locked"
    db.commit()

    auth.log_audit(
        db, current_user.id, current_user.firm_id, "LOCK_CASE", "cases", case_id, {"case_number": db_case.case_number}
    )
    db.refresh(db_case)
    return db_case


@router.post("/{case_id}/evidence", response_model=case_schemas.Evidence)
async def add_evidence(
    case_id: str,
    title: str = Form(...),
    type: str = Form("Document"),
    source: str = Form("Court Filing"),
    text_content: Optional[str] = Form(None),
    auto_analyze: bool = Form(True),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_permission("evidence:upload")),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()
    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found or access denied")

    if db_case.status == "Locked":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Case is LOCKED. No new evidence can be added for integrity reasons.",
        )

    if file is not None:
        content = await file.read()
        file_name = file.filename or f"{title}.txt"
        mime_type = file.content_type or "application/octet-stream"
        extracted_text, _ = ai_service.AIService.extract_text_from_bytes(
            content, filename=file_name, mime_type=mime_type
        )
        if text_content and text_content.strip():
            extracted_text = f"{extracted_text}\n\n{text_content.strip()}"
    elif text_content and text_content.strip():
        content = text_content.encode("utf-8")
        file_name = f"{title.lower().replace(' ', '_')}.txt"
        mime_type = "text/plain"
        extracted_text = text_content.strip()
    else:
        raise HTTPException(status_code=400, detail="Provide either an uploaded file or text_content.")

    file_hash = hashlib.sha256(content).hexdigest()

    # Upload to Firebase Storage if configured, else persist safely to local storage
    bucket = firebase_setup.get_bucket()
    if bucket:
        blob = bucket.blob(f"evidence/{case_id}/{file_hash}_{file_name}")
        blob.upload_from_string(content, content_type=mime_type)
        storage_path = blob.name
    else:
        case_dir = os.path.join(STORAGE_ROOT, case_id)
        os.makedirs(case_dir, exist_ok=True)
        safe_name = os.path.basename(file_name)
        local_path = os.path.join(case_dir, f"{file_hash[:12]}_{safe_name}")
        with open(local_path, "wb") as f:
            f.write(content)
        storage_path = local_path

    # Cryptographic chain of custody linking to previous evidence in the case
    previous_evidence = (
        db.query(models.Evidence)
        .filter(models.Evidence.case_id == case_id, models.Evidence.firm_id == current_user.firm_id)
        .order_by(models.Evidence.created_at.desc())
        .first()
    )
    previous_hash = previous_evidence.file_hash if previous_evidence else "GENESIS"

    db_evidence = models.Evidence(
        case_id=case_id,
        title=title,
        type=type,
        source=source,
        collected_at=datetime.utcnow(),
        file_hash=file_hash,
        storage_path=storage_path,
        file_name=file_name,
        mime_type=mime_type,
        file_size=len(content),
        extracted_text=extracted_text,
        previous_hash=previous_hash,
        firm_id=current_user.firm_id,
        status="Pending",
        audit_chain=[
            {
                "action": "UPLOADED_AND_HASHED",
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "user": current_user.email,
                "hash": file_hash,
                "previous_hash": previous_hash,
            }
        ],
    )
    db.add(db_evidence)
    db.flush()

    auth.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "CREATE_EVIDENCE",
        "evidence",
        db_evidence.id,
        {"case_id": case_id, "file_name": file_name, "sha256": file_hash[:16]},
        commit=False,
    )
    db.commit()
    db.refresh(db_evidence)

    if auto_analyze:
        job = models.AnalysisJob(
            evidence_id=db_evidence.id,
            firm_id=current_user.firm_id,
            status="Pending",
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        ai_service.AIService.analyze_evidence_sync(db_evidence.id, job.id, db)
        db.refresh(db_evidence)

    return db_evidence


@router.get("/{case_id}/export", response_class=HTMLResponse)
def export_case(
    case_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()

    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found or access denied")

    audit_status = auth.verify_audit_chain(db, current_user.firm_id)
    report_html = exporter.generate_case_report(db_case, audit_status=audit_status)

    auth.log_audit(
        db, current_user.id, current_user.firm_id, "EXPORT_DOSSIER", "cases", case_id, {"case_number": db_case.case_number}
    )

    return report_html


@router.get("/{case_id}/timeline")
def get_case_timeline(
    case_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()
    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found")

    return ai_service.AIService.generate_timeline(db_case)


@router.get("/{case_id}/audit")
def get_case_audit_logs(
    case_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user),
):
    db_case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.firm_id == current_user.firm_id,
    ).first()
    if not db_case:
        raise HTTPException(status_code=404, detail="Case not found")

    ev_ids = [e.id for e in db_case.evidence]
    logs = (
        db.query(models.SystemAudit)
        .filter(
            models.SystemAudit.firm_id == current_user.firm_id,
            (models.SystemAudit.record_id == case_id) | (models.SystemAudit.record_id.in_(ev_ids) if ev_ids else False),
        )
        .order_by(models.SystemAudit.timestamp.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "table_name": l.table_name,
            "record_id": l.record_id,
            "timestamp": l.timestamp,
            "details": l.details,
            "row_hash": l.row_hash,
            "previous_row_hash": l.previous_row_hash,
        }
        for l in logs
    ]
