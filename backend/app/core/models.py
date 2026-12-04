from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, JSON, DateTime, Text, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
import uuid


def generate_uuid():
    return str(uuid.uuid4())


class Firm(Base):
    __tablename__ = "firms"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, index=True)
    jurisdiction = Column(String, default="Federal Judicial District")
    timezone = Column(String, default="UTC")
    currency = Column(String, default="USD")
    practice_areas = Column(JSON, default=list)
    employee_counts = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    users = relationship("User", back_populates="firm")


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    first_name = Column(String)
    last_name = Column(String)
    role = Column(String, default="Lawyer")  # Judge, Lawyer, Managing Partner, Owner, Admin, Paralegal, Legal Assistant, Audit Officer
    is_active = Column(Boolean, default=True)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)

    firm = relationship("Firm", back_populates="users")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Case(Base):
    __tablename__ = "cases"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, index=True)
    description = Column(Text, default="")
    case_number = Column(String, unique=True, index=True)
    court = Column(String, default="District Court of Appeals")
    judge = Column(String, default="Hon. Vance Sterling")
    status = Column(String, default="Active")  # Active, Hearing Set, In Review, Conflict, Pending, Locked, Closed
    procedural_progress = Column(Integer, default=25)  # 0-100
    parties = Column(JSON, default=dict)  # {"plaintiff": ..., "defendant": ...}
    decision_draft = Column(Text, nullable=True)
    case_types = Column(JSON, default=list)
    metadata_fields = Column(JSON, default=dict)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)
    registered_at = Column(DateTime(timezone=True), server_default=func.now())

    firm = relationship("Firm")
    evidence = relationship("Evidence", back_populates="case", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="case", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="case", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="case", cascade="all, delete-orphan")


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(String, primary_key=True, default=generate_uuid)
    case_id = Column(String, ForeignKey("cases.id"), index=True)
    title = Column(String)
    type = Column(String, default="Document")  # Document, Contract, Witness Statement, Forensic Log, Image, Audio, Video
    source = Column(String, default="Court Filing")
    collected_at = Column(DateTime(timezone=True), server_default=func.now())
    file_hash = Column(String)
    storage_path = Column(String)
    file_name = Column(String, nullable=True)
    mime_type = Column(String, nullable=True)
    file_size = Column(Integer, default=0)
    extracted_text = Column(Text, nullable=True)
    status = Column(String, default="Pending")  # Pending, Analyzing, Verified, Conflict Detected, Rejected
    risk_score = Column(Integer, default=0)  # 0-100
    audit_chain = Column(JSON, default=list)

    previous_hash = Column(String)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)

    case = relationship("Case", back_populates="evidence")
    firm = relationship("Firm")
    analysis_jobs = relationship("AnalysisJob", back_populates="evidence", cascade="all, delete-orphan")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SystemAudit(Base):
    __tablename__ = "system_audits"

    id = Column(String, primary_key=True, default=generate_uuid)
    action = Column(String)  # CREATE_CASE, LOCK_CASE, CREATE_EVIDENCE, TRIGGER_ANALYSIS, etc.
    table_name = Column(String)
    record_id = Column(String)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    details = Column(JSON, default=dict)
    previous_row_hash = Column(String, default="GENESIS")
    row_hash = Column(String)

    user = relationship("User")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, index=True)
    description = Column(Text, nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(String, default="Pending")  # Pending, In Progress, Completed
    priority = Column(String, default="Medium")  # Critical, High, Medium, Low
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)
    assignee_name = Column(String, nullable=True)
    case_reference = Column(String, nullable=True)
    case_id = Column(String, ForeignKey("cases.id"), nullable=True)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)

    case = relationship("Case", back_populates="tasks")
    assignee = relationship("User")
    firm = relationship("Firm")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Event(Base):
    __tablename__ = "events"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, index=True)
    description = Column(Text, nullable=True)
    event_type = Column(String, default="hearing")  # hearing, deadline, task, system
    start_time = Column(DateTime(timezone=True))
    end_time = Column(DateTime(timezone=True))
    location = Column(String, nullable=True)
    case_id = Column(String, ForeignKey("cases.id"), nullable=True)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)

    case = relationship("Case", back_populates="events")
    firm = relationship("Firm")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(String, primary_key=True, default=generate_uuid)
    invoice_number = Column(String, nullable=True)
    client_name = Column(String, nullable=True)
    case_id = Column(String, ForeignKey("cases.id"), nullable=True)
    total_amount = Column(Integer)  # In cents
    billable_hours = Column(Float, default=0.0)
    status = Column(String, default="Pending")  # Draft, Pending, Sent, Settled, Paid, Contested, Overdue
    due_date = Column(DateTime(timezone=True))
    firm_id = Column(String, ForeignKey("firms.id"), index=True)

    case = relationship("Case", back_populates="invoices")
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")
    firm = relationship("Firm")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class InvoiceItem(Base):
    __tablename__ = "invoice_items"

    id = Column(String, primary_key=True, default=generate_uuid)
    invoice_id = Column(String, ForeignKey("invoices.id"))
    description = Column(String)
    amount = Column(Integer)  # In cents

    invoice = relationship("Invoice", back_populates="items")


class AnalysisJob(Base):
    __tablename__ = "analysis_jobs"

    id = Column(String, primary_key=True, default=generate_uuid)
    evidence_id = Column(String, ForeignKey("evidence.id"), index=True)
    firm_id = Column(String, ForeignKey("firms.id"), index=True)
    status = Column(String, default="Pending")  # Pending, Processing, Completed, Conflict Detected, Failed
    result = Column(JSON)  # Full XAI structured output
    reasoning_path = Column(JSON)  # Step-wise AI logic
    model_name = Column(String, default="Veritas-XAI-Ensemble-v2")
    latency_ms = Column(Integer, default=0)
    tokens_used = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    evidence = relationship("Evidence", back_populates="analysis_jobs")
    firm = relationship("Firm")


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    revoked_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=True)
