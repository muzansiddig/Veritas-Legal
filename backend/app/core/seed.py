import hashlib
import logging
import uuid
from datetime import datetime, timedelta, UTC
from sqlalchemy import inspect, text
from app.core import models, database, security
from app.analysis import service as ai_service

logger = logging.getLogger("veritas.seed")


def _seed_uuid(key: str) -> str:
    """Deterministic UUIDv5 for seeded demo records so serverless instances share identical IDs."""
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"veritas.legal.seed.{key}"))


def ensure_schema_columns():
    """
    Lightweight non-destructive migration helper so existing dev SQLite/Postgres databases
    receive any newly added columns seamlessly without breaking startup.
    """
    inspector = inspect(database.engine)
    existing_tables = set(inspector.get_table_names())

    alter_specs = {
        "cases": [
            ("procedural_progress", "INTEGER DEFAULT 25"),
            ("parties", "JSON"),
            ("decision_draft", "TEXT"),
        ],
        "evidence": [
            ("file_name", "VARCHAR"),
            ("mime_type", "VARCHAR"),
            ("file_size", "INTEGER DEFAULT 0"),
            ("extracted_text", "TEXT"),
            ("risk_score", "INTEGER DEFAULT 0"),
        ],
        "system_audits": [
            ("previous_row_hash", "VARCHAR DEFAULT 'GENESIS'"),
        ],
        "tasks": [
            ("priority", "VARCHAR DEFAULT 'Medium'"),
            ("assignee_name", "VARCHAR"),
            ("case_reference", "VARCHAR"),
        ],
        "events": [
            ("event_type", "VARCHAR DEFAULT 'hearing'"),
        ],
        "invoices": [
            ("invoice_number", "VARCHAR"),
            ("client_name", "VARCHAR"),
            ("billable_hours", "FLOAT DEFAULT 0.0"),
        ],
    }

    with database.engine.begin() as conn:
        for table_name, cols in alter_specs.items():
            if table_name not in existing_tables:
                continue
            current_cols = {c["name"] for c in inspector.get_columns(table_name)}
            for col_name, col_def in cols:
                if col_name not in current_cols:
                    try:
                        conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))
                        logger.info(f"Migrated column {table_name}.{col_name}")
                    except Exception as e:
                        logger.warning(f"Could not add column {table_name}.{col_name}: {e}")


def ensure_demo_personas(db):
    """
    Ensures all 6 Professional Designation demo accounts exist in the seeded firm
    so every role's dedicated workspace & RBAC permissions can be evaluated in 1 click.
    """
    judge = db.query(models.User).filter(models.User.email == "judge@court.gov").first()
    if not judge or not judge.firm_id:
        return

    firm_id = judge.firm_id
    personas = [
        ("counsel@sterlinglaw.com", "J.", "Sterling", "Managing Partner"),
        ("lawyer@sterlinglaw.com", "Sarah", "Jenkins", "Lawyer"),
        ("assistant@sterlinglaw.com", "Omar", "Hassan", "Legal Assistant"),
        ("audit@court.gov", "A.", "Miller", "Audit Officer"),
        ("admin@veritas.gov", "Elena", "Vance", "Admin"),
    ]
    pw_hash = security.get_password_hash("veritas2025")
    created = False
    for email, first, last, role in personas:
        if not db.query(models.User).filter(models.User.email == email).first():
            db.add(
                models.User(
                    id=_seed_uuid(f"user:{email}"),
                    email=email,
                    hashed_password=pw_hash,
                    first_name=first,
                    last_name=last,
                    role=role,
                    firm_id=firm_id,
                )
            )
            created = True
    if created:
        db.commit()


def seed_initial_data():
    """
    Idempotently seeds the Veritas Judicial Chambers Live Demo Workspace
    with BOTH English & Arabic sample cases, contracts, evidence exhibits,
    XAI contradiction analyses, tasks, hearings, and invoices.
    """
    db = database.SessionLocal()
    try:
        existing_judge = db.query(models.User).filter(models.User.email == "judge@court.gov").first()
        if existing_judge:
            return

        firm = models.Firm(
            id=_seed_uuid("firm:veritas-supreme-judicial-chambers"),
            name="Veritas Supreme Judicial Chambers",
            jurisdiction="District Court of Appeals / المحكمة التجارية العليا",
            timezone="UTC",
            currency="USD",
            practice_areas=[
                "Criminal Law",
                "Civil Litigation",
                "Intellectual Property",
                "Corporate Governance",
                "Commercial Arbitration (AR/EN)",
            ],
            employee_counts={"judge": 2, "lawyer": 6, "paralegal": 3, "admin": 2},
        )
        db.add(firm)
        db.flush()

        judge = models.User(
            id=_seed_uuid("user:judge@court.gov"),
            email="judge@court.gov",
            hashed_password=security.get_password_hash("veritas2025"),
            first_name="Hon. Vance",
            last_name="Sterling",
            role="Judge",
            firm_id=firm.id,
        )
        counsel = models.User(
            id=_seed_uuid("user:counsel@sterlinglaw.com"),
            email="counsel@sterlinglaw.com",
            hashed_password=security.get_password_hash("veritas2025"),
            first_name="J.",
            last_name="Sterling",
            role="Managing Partner",
            firm_id=firm.id,
        )
        analyst = models.User(
            id=_seed_uuid("user:audit@court.gov"),
            email="audit@court.gov",
            hashed_password=security.get_password_hash("veritas2025"),
            first_name="A.",
            last_name="Miller",
            role="Audit Officer",
            firm_id=firm.id,
        )
        db.add_all([judge, counsel, analyst])
        db.flush()

        now = datetime.now(UTC)

        # English Judicial Cases (Matching Reference Screenshots)
        case1 = models.Case(
            id=_seed_uuid("case:CR-2025-0042-S"),
            title="State vs. Sterling Global",
            description="Enterprise cybersecurity breach, corporate fiduciary liability, and evidentiary timestamp verification involving Sterling Global Corp North Gate server access.",
            case_number="CR-2025-0042-S",
            court="District Court of Appeals",
            judge="Hon. Vance Sterling",
            status="Active",
            procedural_progress=65,
            parties={"plaintiff": "The People", "defendant": "Sterling Global Corp"},
            case_types=["Criminal", "Cyber Forensic", "Corporate"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=35),
        )
        case2 = models.Case(
            id=_seed_uuid("case:CV-2025-0108-P"),
            title="In re: CloudCorp Patent",
            description="Federal patent infringement claim and licensing contract ambiguity dispute covering distributed cloud ledger indexing architecture.",
            case_number="CV-2025-0108-P",
            court="Federal Patent Court",
            judge="Hon. Robert Miller",
            status="Hearing Set",
            procedural_progress=30,
            parties={"plaintiff": "InnovateSoft Ltd", "defendant": "CloudCorp Solutions"},
            case_types=["Intellectual Property", "Commercial"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=22),
        )
        case3 = models.Case(
            id=_seed_uuid("case:CIV-2025-0042"),
            title="Sterling vs. Global Tech",
            description="High-value commercial contract enforcement, indemnification dispute, and recursive filing pattern investigation.",
            case_number="CIV-2025-0042",
            court="Commercial High Court",
            judge="Hon. Vance Sterling",
            status="Conflict",
            procedural_progress=52,
            parties={"plaintiff": "Sterling Holdings", "defendant": "Global Tech Industries"},
            case_types=["Civil Litigation", "Contract"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=15),
        )
        case4 = models.Case(
            id=_seed_uuid("case:CRM-2025-0918"),
            title="State vs. Doe",
            description="Preliminary evidentiary review regarding unauthorized financial transfers and compliance with Section 4 reporting rules.",
            case_number="CRM-2025-0918",
            court="Superior Criminal Chamber",
            judge="Hon. Vance Sterling",
            status="In Review",
            procedural_progress=45,
            parties={"plaintiff": "State Prosecutor Office", "defendant": "John Doe"},
            case_types=["Criminal", "Financial"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=9),
        )

        # Arabic Sample Enterprise Cases (Bilingual Live Demo Data)
        case5_ar = models.Case(
            id=_seed_uuid("case:AR-2025-0114-C"),
            title="شركة النيل للتقنية ضد مجموعة الأفق القابضة",
            description="نزاع تجاري حول عقد توريد وترخيص سحابي يتضمن بنود تعويض غير محدودة وتعارضاً زمنياً بين تقرير الفحص الجنائي وشهادة الشاهد الفني.",
            case_number="AR-2025-0114-C",
            court="المحكمة التجارية العليا",
            judge="المستشار طارق المنصور",
            status="Conflict",
            procedural_progress=58,
            parties={"plaintiff": "شركة النيل للتقنية", "defendant": "مجموعة الأفق القابضة"},
            case_types=["نزاع تجاري", "عقود تقنية", "تحكيم"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=12),
        )
        case6_ar = models.Case(
            id=_seed_uuid("case:AR-2025-0209-F"),
            title="هيئة الرقابة المالية ضد شركة المدار للاستثمار",
            description="مراجعة امتثال تنظيمي والتحقق من سلامة عقود التسوية المالية وسلسلة الحفظ التشفيرية للمستندات البنكية.",
            case_number="AR-2025-0209-F",
            court="دائرة الاستئناف الإدارية",
            judge="القاضي كريم عبد الرحمن",
            status="Active",
            procedural_progress=74,
            parties={"plaintiff": "هيئة الرقابة المالية", "defendant": "شركة المدار للاستثمار"},
            case_types=["امتثال مالي", "إداري"],
            firm_id=firm.id,
            registered_at=now - timedelta(days=6),
        )

        db.add_all([case1, case2, case3, case4, case5_ar, case6_ar])
        db.flush()

        ev_specs = [
            # English Exhibits
            (
                case1,
                "Exhibit P-022: Forensic Server Breach Log",
                "Forensic Log",
                "Public Safety Office",
                "exhibit_p022_forensic.txt",
                (
                    "FORENSIC ARTIFACT RECOVERY REPORT — CASE CR-2025-0042-S\n"
                    "Issuing Authority: Public Safety Office Forensic Bureau.\n"
                    "Date of Incident: 2025-10-14 at 14:00 UTC.\n"
                    "Section 4.1 Chain of Custody: Server rack at North Gate terminal was unlocked and breached using Admin credentials "
                    "resulting in unauthorized exfiltration of Sterling Global Corp financial records valued at $1,250,000.\n"
                    "Section 4.2 Signature Audit: Cryptographic log shows verified signature from Veritas Node."
                ),
            ),
            (
                case1,
                "Exhibit W-04: Sworn Witness Statement (North Gate)",
                "Witness Statement",
                "Defense Counsel",
                "witness_statement_w04.txt",
                (
                    "SWORN WITNESS STATEMENT W-04 — CASE CR-2025-0042-S\n"
                    "Witness Marcus Vance states under penalty of perjury that on 2025-10-14 at 16:00 UTC "
                    "the North Gate terminal room remained locked and secured at all times and all access was authorized.\n"
                    "Counsel submits this affidavit to Hon. Vance Sterling as soon as practicable."
                ),
            ),
            (
                case2,
                "Exhibit A-01: Master Patent Licensing Agreement",
                "Contract",
                "InnovateSoft Ltd",
                "cloudcorp_patent_license.txt",
                (
                    "MASTER PATENT LICENSING AGREEMENT — CASE CV-2025-0108-P\n"
                    "Between InnovateSoft Ltd and CloudCorp Solutions.\n"
                    "Section 7.1 Indemnification: CloudCorp Solutions shall defend and indemnify InnovateSoft Ltd with unlimited liability "
                    "at Licensor's sole discretion for any patent infringement claim.\n"
                    "Section 8.3 Payment Terms: Licensee shall pay an annual royalty of $450,000 Net 30, with a late fee penalty of $25,000.\n"
                    "Section 9.2 Performance: Parties shall use reasonable efforts to resolve any material breach promptly under Federal Patent Court governing law."
                ),
            ),
            (
                case3,
                "Exhibit B-12: Global Tech Settlement & Access Addendum",
                "Contract",
                "Global Tech Industries",
                "exhibit_b12_globaltech.txt",
                (
                    "SETTLEMENT ADDENDUM — CASE CIV-2025-0042\n"
                    "Global Tech Industries disputes the $850,000 settlement figure and claims unpaid invoices were withheld due to signature mismatch "
                    "detected in metadata on 2025-11-18 at 09:30 UTC. Termination for convenience may be invoked at sole discretion without cure period."
                ),
            ),
            (
                case3,
                "Exhibit B-14: Sterling Holdings Payment Attestation",
                "Document",
                "Sterling Holdings",
                "exhibit_b14_attestation.txt",
                (
                    "SWORN PAYMENT ATTESTATION — CASE CIV-2025-0042\n"
                    "Sterling Holdings attests that on 2025-11-18 at 11:45 UTC the executed contract was signed and paid in full for $850,000 "
                    "in compliance with Article 12 governing law and arbitration provisions."
                ),
            ),
            (
                case4,
                "Exhibit D-01: Bank Compliance Filing Summary",
                "Document",
                "State Prosecutor Office",
                "exhibit_d01_compliance.txt",
                (
                    "COMPLIANCE REVIEW MEMORANDUM — CASE CRM-2025-0918\n"
                    "Under Section 4 and Rule 26, State Prosecutor Office submitted verified wire ledgers totaling $120,000 dated 2025-12-01. "
                    "Confidentiality and chain of custody attestation completed."
                ),
            ),
            # Arabic Exhibits (Trigger real Arabic Clauses, Ambiguities, Financial Exposure & Contradictions)
            (
                case5_ar,
                "ملحق عقد التوريد والترخيص السحابي (مستند AR-114)",
                "Contract",
                "شركة النيل للتقنية",
                "arabic_cloud_contract_114.txt",
                (
                    "عقد توريد وترخيص سحابي رئيسي — قضية رقم AR-2025-0114-C\n"
                    "بين شركة النيل للتقنية و مجموعة الأفق القابضة أمام المحكمة التجارية العليا.\n"
                    "المادة 5: التعويض وتحديد المسؤولية — يتحمل المورد مسؤولية غير محدودة عن أي مطالبات ملكية فكرية ويحق للعميل فسخ العقد حسب تقديره المنفرد.\n"
                    "المادة 8: شروط الدفع — تبلغ قيمة العقد 1,800,000 دولار مع غرامة تأخير قدرها 150,000 دولار عند التأخر.\n"
                    "المادة 11: يلتزم الطرفان بـ بذل الجهود المعقولة لمعالجة أي إخلال جوهري في أقرب وقت ممكن وفق القانون الواجب التطبيق وقواعد التحكيم."
                ),
            ),
            (
                case5_ar,
                "تقرير الفحص الجنائي لبوابة الخوادم (AR-F01)",
                "Forensic Log",
                "هيئة الأدلة الرقمية",
                "arabic_forensic_log_f01.txt",
                (
                    "تقرير الفحص الجنائي وسلسلة الحفظ — قضية AR-2025-0114-C\n"
                    "بتاريخ 2025-11-10 الساعة 10:15 UTC ثبت أن بوابة غرفة الخوادم كانت مفتوحة ومخترقة مع دخول غير مصرّح به إلى بيانات شركة النيل للتقنية."
                ),
            ),
            (
                case5_ar,
                "إفادة الشاهد الفني تحت اليمين (AR-W07)",
                "Witness Statement",
                "وكيل الدفاع — مجموعة الأفق",
                "arabic_witness_w07.txt",
                (
                    "شهادة الشاهد الفني تحت طائلة المسؤولية — قضية AR-2025-0114-C\n"
                    "يشهد الشاهد سامي الخطيب أمام المستشار طارق المنصور أنه بتاريخ 2025-11-10 الساعة 13:45 UTC كانت غرفة الخوادم مغلقة ومؤمّنة بالكامل وأن جميع عمليات الدخول كانت مصرّح بها."
                ),
            ),
            (
                case6_ar,
                "تقرير الامتثال المصرفي والتسوية (AR-209)",
                "Document",
                "هيئة الرقابة المالية",
                "arabic_compliance_209.txt",
                (
                    "مذكرة الامتثال والتدقيق المالي — قضية AR-2025-0209-F\n"
                    "بموجب المادة 14 وبند السرية وعدم الإفصاح، تؤكد هيئة الرقابة المالية سداد تسوية بمبلغ 640,000 دولار عبر بنك الخليج التجاري بتاريخ 2025-12-05 بتوقيع موثّق وسليم."
                ),
            ),
        ]

        created_evidences = []
        prev_hashes = {}
        for idx, (case_obj, title, ev_type, source, fname, body) in enumerate(ev_specs):
            raw = body.encode("utf-8")
            fhash = hashlib.sha256(raw).hexdigest()
            prev_h = prev_hashes.get(case_obj.id, "GENESIS")
            prev_hashes[case_obj.id] = fhash
            ev = models.Evidence(
                id=_seed_uuid(f"evidence:{case_obj.case_number}:{fname}"),
                case_id=case_obj.id,
                title=title,
                type=ev_type,
                source=source,
                collected_at=now - timedelta(days=15 - idx),
                file_hash=fhash,
                previous_hash=prev_h,
                storage_path=f"seed_vault/{case_obj.case_number}/{fname}",
                file_name=fname,
                mime_type="text/plain",
                file_size=len(raw),
                extracted_text=body,
                status="Pending",
                firm_id=firm.id,
                audit_chain=[
                    {
                        "action": "UPLOADED_AND_HASHED",
                        "timestamp": (now - timedelta(days=15 - idx)).isoformat(),
                        "user": judge.email,
                        "hash": fhash,
                        "previous_hash": prev_h,
                    }
                ],
            )
            db.add(ev)
            created_evidences.append(ev)

        db.flush()

        # Run live XAI analysis on all seeded English + Arabic exhibits
        for ev in created_evidences:
            job = models.AnalysisJob(
                id=_seed_uuid(f"job:{ev.file_name}"),
                evidence_id=ev.id,
                firm_id=firm.id,
                status="Pending",
            )
            db.add(job)
            db.flush()
            ai_service.AIService.analyze_evidence_sync(ev.id, job.id, db)

        # Tasks (English matching Image 3 + Arabic operational requirements)
        tasks = [
            models.Task(
                id=_seed_uuid("task:1"),
                title="File Defense Motion for Discovery",
                description="Submit formal discovery request covering North Gate server logs and audit hashes.",
                due_date=now + timedelta(days=6),
                status="Pending",
                priority="Critical",
                assigned_to=counsel.id,
                assignee_name="J. Sterling",
                case_reference="CR-2025-0042-S",
                case_id=case1.id,
                firm_id=firm.id,
            ),
            models.Task(
                id=_seed_uuid("task:2"),
                title="مراجعة تعارض التوقيت الجنائي وشهادة الشاهد",
                description="مقارنة تقرير الفحص الجنائي AR-F01 مع إفادة الشاهد AR-W07 وتوثيق المذكرة القضائية.",
                due_date=now + timedelta(days=2),
                status="Pending",
                priority="Critical",
                assigned_to=judge.id,
                assignee_name="المستشار طارق",
                case_reference="AR-2025-0114-C",
                case_id=case5_ar.id,
                firm_id=firm.id,
            ),
            models.Task(
                id=_seed_uuid("task:3"),
                title="Review Artifact Recovery Report",
                description="Judicial review of Exhibit P-022 vs Witness Statement W-04 temporal discrepancy.",
                due_date=now + timedelta(days=1),
                status="In Progress",
                priority="High",
                assigned_to=judge.id,
                assignee_name="Hon. Vance",
                case_reference="CR-2025-0042-S",
                case_id=case1.id,
                firm_id=firm.id,
            ),
            models.Task(
                id=_seed_uuid("task:4"),
                title="Witness Interview Transcription",
                description="Verify notarized transcript for CloudCorp Patent licensing dispute.",
                due_date=now + timedelta(days=3),
                status="In Progress",
                priority="Medium",
                assigned_to=analyst.id,
                assignee_name="A. Miller",
                case_reference="CV-2025-0108-P",
                case_id=case2.id,
                firm_id=firm.id,
            ),
            models.Task(
                id=_seed_uuid("task:5"),
                title="Evidence Hash Verification",
                description="Automated SHA-256 chain of custody validation across all active firm dockets.",
                due_date=now - timedelta(days=1),
                status="Completed",
                priority="Low",
                assignee_name="Veritas Node",
                case_reference="SYSTEM-LOG",
                case_id=case1.id,
                firm_id=firm.id,
            ),
            models.Task(
                id=_seed_uuid("task:6"),
                title="اعتماد تقرير الامتثال المالي (المدار للاستثمار)",
                description="التحقق من اكتمال سلسلة الحفظ وإيداع مستند التسوية البنكية.",
                due_date=now - timedelta(days=2),
                status="Completed",
                priority="Low",
                assignee_name="القاضي كريم",
                case_reference="AR-2025-0209-F",
                case_id=case6_ar.id,
                firm_id=firm.id,
            ),
        ]
        db.add_all(tasks)

        # Calendar Sessions (English + Arabic)
        events = [
            models.Event(
                id=_seed_uuid("event:1"),
                title="Exhibit Analysis Session",
                description="Cross-examination of forensic server timestamps in Case CR-2025-0042-S.",
                event_type="hearing",
                start_time=now.replace(hour=14, minute=0, second=0, microsecond=0),
                end_time=now.replace(hour=16, minute=0, second=0, microsecond=0),
                location="Judicial Chamber 402",
                case_id=case1.id,
                firm_id=firm.id,
            ),
            models.Event(
                id=_seed_uuid("event:2"),
                title="جلسة مرافعة — النيل للتقنية ضد الأفق القابضة",
                description="مناقشة بنود المسؤولية غير المحدودة والتعارض الزمني للأدلة الرقمية.",
                event_type="hearing",
                start_time=(now + timedelta(days=1)).replace(hour=11, minute=0, second=0, microsecond=0),
                end_time=(now + timedelta(days=1)).replace(hour=13, minute=0, second=0, microsecond=0),
                location="القاعة التجارية الكبرى — الدائرة 3",
                case_id=case5_ar.id,
                firm_id=firm.id,
            ),
            models.Event(
                id=_seed_uuid("event:3"),
                title="Preliminary Patent Hearing",
                description="Oral argument on Section 7.1 indemnification ambiguity.",
                event_type="hearing",
                start_time=(now + timedelta(days=2)).replace(hour=10, minute=0, second=0, microsecond=0),
                end_time=(now + timedelta(days=2)).replace(hour=12, minute=0, second=0, microsecond=0),
                location="Federal Patent Courtroom 2B",
                case_id=case2.id,
                firm_id=firm.id,
            ),
            models.Event(
                id=_seed_uuid("event:4"),
                title="Submission Deadline — Global Tech",
                description="Mandatory closing brief submission for CIV-2025-0042.",
                event_type="deadline",
                start_time=(now + timedelta(days=5)).replace(hour=17, minute=0, second=0, microsecond=0),
                end_time=(now + timedelta(days=5)).replace(hour=18, minute=0, second=0, microsecond=0),
                location="Electronic Registry Portal",
                case_id=case3.id,
                firm_id=firm.id,
            ),
        ]
        db.add_all(events)

        # Invoices / Financial Ledger (English + Arabic)
        inv1 = models.Invoice(
            id=_seed_uuid("invoice:INV-2025-001-S"),
            invoice_number="INV-2025-001-S",
            client_name="Sterling Global Corp",
            case_id=case1.id,
            total_amount=2500000,  # $25,000.00
            billable_hours=62.5,
            status="Settled",
            due_date=now - timedelta(days=5),
            firm_id=firm.id,
        )
        inv2 = models.Invoice(
            id=_seed_uuid("invoice:INV-2025-002-C"),
            invoice_number="INV-2025-002-C",
            client_name="CloudCorp Solutions",
            case_id=case2.id,
            total_amount=1540000,  # $15,400.00
            billable_hours=38.5,
            status="Pending",
            due_date=now + timedelta(days=10),
            firm_id=firm.id,
        )
        inv3 = models.Invoice(
            id=_seed_uuid("invoice:INV-2025-003-I"),
            invoice_number="INV-2025-003-I",
            client_name="InnovateSoft Ltd",
            case_id=case3.id,
            total_amount=1200000,  # $12,000.00
            billable_hours=30.0,
            status="Contested",
            due_date=now - timedelta(days=2),
            firm_id=firm.id,
        )
        inv4_ar = models.Invoice(
            id=_seed_uuid("invoice:INV-2025-004-AR"),
            invoice_number="INV-2025-004-AR",
            client_name="شركة النيل للتقنية",
            case_id=case5_ar.id,
            total_amount=1850000,  # $18,500.00
            billable_hours=44.0,
            status="Settled",
            due_date=now + timedelta(days=4),
            firm_id=firm.id,
        )
        db.add_all([inv1, inv2, inv3, inv4_ar])
        db.flush()

        db.add_all([
            models.InvoiceItem(invoice_id=inv1.id, description="Forensic Evidence Review & XAI Discovery Audit", amount=1500000),
            models.InvoiceItem(invoice_id=inv1.id, description="Appellate Court Filing & Representation", amount=1000000),
            models.InvoiceItem(invoice_id=inv2.id, description="Patent Licensing Clause & Ambiguity Analysis", amount=1540000),
            models.InvoiceItem(invoice_id=inv3.id, description="Settlement Addendum Dispute Litigation", amount=1200000),
            models.InvoiceItem(invoice_id=inv4_ar.id, description="تدقيق عقد الترخيص السحابي وتحليل التعارضات الجنائية", amount=1850000),
        ])

        # Seed cryptographically chained audit trail
        security.log_audit(db, judge.id, firm.id, "INITIALIZE_TENANT", "firms", firm.id, {"firm": firm.name}, commit=False)
        security.log_audit(db, judge.id, firm.id, "CREATE_CASE", "cases", case1.id, {"case_number": case1.case_number}, commit=False)
        security.log_audit(db, judge.id, firm.id, "CREATE_CASE", "cases", case5_ar.id, {"case_number": case5_ar.case_number}, commit=False)
        security.log_audit(db, judge.id, firm.id, "SYSTEM_WIDE_XAI_SCAN", "analysis_jobs", firm.id, {"exhibits": len(created_evidences)}, commit=False)

        db.commit()
        ensure_demo_personas(db)
        logger.info("Seeded Veritas Bilingual (AR/EN) Demo Workspace (6 RBAC personas ready)")
    except Exception as e:
        db.rollback()
        logger.error(f"Seed failed: {e}")
    finally:
        db.close()
