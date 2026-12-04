from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core import models, database, security
from . import service, schemas

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.post("/quick-analyze", response_model=schemas.AnalysisResult)
async def quick_analyze_document(
    req: schemas.QuickAnalyzeRequest,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    """
    Runs immediate OCR/Parsing, Clause Extraction, NER, Ambiguity Detection,
    Cross-Exhibit Contradiction Check, Risk Scoring, Financial Insights, and XAI Reasoning Path
    on any pasted legal contract or evidentiary text.
    """
    siblings = []
    if req.case_id:
        siblings = (
            db.query(models.Evidence)
            .filter(
                models.Evidence.case_id == req.case_id,
                models.Evidence.firm_id == current_user.firm_id,
            )
            .all()
        )

    result = service.AIService.run_text_analysis(
        text=req.content,
        title=req.title,
        citation=f"QUICK-{req.document_type.upper()}",
        ocr_source="Direct Legal Document Intelligence Pipeline",
        sibling_evidences=siblings,
    )

    security.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "QUICK_XAI_ANALYZE",
        "analysis_jobs",
        req.case_id or "adhoc",
        {"title": req.title, "risk_score": result.overall_risk_score, "flags": len(result.risk_flags)},
    )
    return result


@router.post("/quick-analyze-file", response_model=schemas.AnalysisResult)
async def quick_analyze_file(
    file: UploadFile = File(...),
    case_id: Optional[str] = Form(None),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    """
    Uploads a document (PDF, TXT, MD, Image, etc.) for instant OCR + XAI legal analysis.
    """
    content = await file.read()
    extracted_text, ocr_source = service.AIService.extract_text_from_bytes(
        content, filename=file.filename or "document", mime_type=file.content_type or ""
    )
    siblings = []
    if case_id:
        siblings = (
            db.query(models.Evidence)
            .filter(
                models.Evidence.case_id == case_id,
                models.Evidence.firm_id == current_user.firm_id,
            )
            .all()
        )

    result = service.AIService.run_text_analysis(
        text=extracted_text,
        title=file.filename or "Uploaded Legal Document",
        citation=f"FILE-{file.filename or 'UPLOAD'}",
        ocr_source=ocr_source,
        sibling_evidences=siblings,
    )

    security.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "QUICK_FILE_XAI_ANALYZE",
        "analysis_jobs",
        case_id or "adhoc",
        {"filename": file.filename, "risk_score": result.overall_risk_score},
    )
    return result


@router.get("/insights")
def get_firm_ai_insights(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    """
    Returns firm-wide AI risk alerts, temporal conflicts, extracted ambiguities, and recent XAI jobs.
    """
    jobs = (
        db.query(models.AnalysisJob)
        .filter(models.AnalysisJob.firm_id == current_user.firm_id)
        .order_by(models.AnalysisJob.created_at.desc())
        .limit(50)
        .all()
    )

    alerts = []
    seen_alert_keys = set()
    recent_jobs = []
    total_clauses = 0
    total_ambiguities = 0
    total_exposure = 0.0

    for job in jobs:
        ev = job.evidence
        case = ev.case if ev else None
        res = job.result or {}
        clauses = res.get("clauses", [])
        ambiguities = res.get("ambiguities", [])
        flags = res.get("risk_flags", [])
        total_clauses += len(clauses)
        total_ambiguities += len(ambiguities)
        total_exposure += float(res.get("financial_exposure_usd", 0) or 0)

        recent_jobs.append({
            "id": job.id,
            "evidence_id": job.evidence_id,
            "evidence_title": ev.title if ev else "Unknown Exhibit",
            "case_id": case.id if case else None,
            "case_number": case.case_number if case else "N/A",
            "case_title": case.title if case else "Unassigned",
            "status": job.status,
            "risk_score": res.get("overall_risk_score", ev.risk_score if ev else 0),
            "risk_grade": res.get("risk_grade", "LOW"),
            "clauses_count": len(clauses),
            "ambiguities_count": len(ambiguities),
            "flags_count": len(flags),
            "latency_ms": job.latency_ms,
            "model_name": job.model_name,
            "created_at": job.created_at,
            "result": res,
            "reasoning_path": job.reasoning_path or res.get("reasoning_path", []),
        })

        for flag in flags:
            flag_type = flag.get("type", "RISK_ALERT")
            conflicting_id = flag.get("conflicting_citation")
            if conflicting_id and job.evidence_id:
                pair_key = tuple(sorted([str(job.evidence_id), str(conflicting_id)]))
                dedup_key = (case.id if case else None, flag_type, pair_key)
            else:
                dedup_key = (case.id if case else None, flag_type, str(job.evidence_id), flag.get("message", "")[:60])
            if dedup_key in seen_alert_keys:
                continue
            seen_alert_keys.add(dedup_key)

            alerts.append({
                "id": f"{job.id}-{flag_type}-{len(alerts)}",
                "type": flag_type,
                "severity": flag.get("severity", "MEDIUM"),
                "message": flag.get("message", ""),
                "recommendation": flag.get("recommendation"),
                "evidence_id": job.evidence_id,
                "evidence_title": ev.title if ev else "Exhibit",
                "case_id": case.id if case else None,
                "case_number": case.case_number if case else "N/A",
                "case_title": case.title if case else "",
            })

    return {
        "summary": {
            "total_jobs": len(jobs),
            "total_alerts": len(alerts),
            "critical_alerts": len([a for a in alerts if a["severity"] in ("HIGH", "CRITICAL")]),
            "total_clauses_extracted": total_clauses,
            "total_ambiguities_detected": total_ambiguities,
            "total_financial_exposure_usd": total_exposure,
        },
        "alerts": alerts[:20],
        "jobs": recent_jobs,
    }


@router.post("/ask", response_model=schemas.AssistantQueryResponse)
def ask_veritas_ai(
    req: schemas.AssistantQueryRequest,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    return service.AIService.ask_assistant(
        db=db,
        firm_id=current_user.firm_id,
        question=req.question,
        case_id=req.case_id,
    )


@router.post("/scan-all")
def scan_all_firm_evidence(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    """
    Runs full cross-exhibit XAI analysis across all firm evidence records synchronously
    so judicial insights and conflict alerts are immediately refreshed.
    """
    evidences = (
        db.query(models.Evidence)
        .filter(models.Evidence.firm_id == current_user.firm_id)
        .all()
    )
    processed = 0
    conflicts = 0
    for ev in evidences:
        job = models.AnalysisJob(
            evidence_id=ev.id,
            firm_id=current_user.firm_id,
            status="Pending",
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        res = service.AIService.analyze_evidence_sync(ev.id, job.id, db)
        processed += 1
        if res and any(f.severity in ("HIGH", "CRITICAL") for f in res.risk_flags):
            conflicts += 1

    security.log_audit(
        db,
        current_user.id,
        current_user.firm_id,
        "SYSTEM_WIDE_XAI_SCAN",
        "analysis_jobs",
        current_user.firm_id,
        {"processed": processed, "conflicts_detected": conflicts},
    )
    return {"processed": processed, "conflicts_detected": conflicts, "status": "Completed"}


@router.post("/{evidence_id}", response_model=schemas.AnalysisJob)
async def trigger_analysis(
    evidence_id: str,
    background_tasks: BackgroundTasks,
    sync: bool = True,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    evidence = db.query(models.Evidence).filter(
        models.Evidence.id == evidence_id,
        models.Evidence.firm_id == current_user.firm_id,
    ).first()

    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found")

    job = models.AnalysisJob(
        evidence_id=evidence_id,
        firm_id=current_user.firm_id,
        status="Pending",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if sync:
        service.AIService.analyze_evidence_sync(evidence_id, job.id, db)
        db.refresh(job)
    else:
        background_tasks.add_task(service.AIService.analyze_evidence_background, evidence_id, job.id)

    security.log_audit(
        db, current_user.id, current_user.firm_id, "TRIGGER_ANALYSIS", "analysis_jobs", job.id, {"evidence_id": evidence_id}
    )

    return job


@router.get("/{evidence_id}/status", response_model=schemas.AnalysisJob)
async def get_analysis_status(
    evidence_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(security.get_current_user),
):
    job = (
        db.query(models.AnalysisJob)
        .filter(
            models.AnalysisJob.evidence_id == evidence_id,
            models.AnalysisJob.firm_id == current_user.firm_id,
        )
        .order_by(models.AnalysisJob.created_at.desc())
        .first()
    )

    if not job:
        raise HTTPException(status_code=404, detail="No analysis jobs found for this evidence")

    return job
