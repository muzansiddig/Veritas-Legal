from pydantic import BaseModel, Field, field_validator
from typing import List, Optional, Dict, Any
from datetime import datetime

ALLOWED_CASE_STATUSES = {"Active", "Hearing Set", "In Review", "Conflict", "Pending", "Locked", "Closed"}


class EvidenceBase(BaseModel):
    title: str
    type: str
    source: str
    collected_at: Optional[datetime] = None


class EvidenceCreate(EvidenceBase):
    case_id: str


class Evidence(EvidenceBase):
    id: str
    case_id: str
    status: str
    file_hash: Optional[str] = None
    previous_hash: Optional[str] = None
    storage_path: Optional[str] = None
    file_name: Optional[str] = None
    mime_type: Optional[str] = None
    file_size: Optional[int] = 0
    extracted_text: Optional[str] = None
    risk_score: Optional[int] = 0
    firm_id: str
    audit_chain: Optional[List[Dict[str, Any]]] = []
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CaseBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=240)
    description: str = ""
    case_number: str = Field(..., min_length=2, max_length=80)
    court: str = "District Court of Appeals"
    judge: str = "Hon. Vance Sterling"
    status: Optional[str] = "Active"
    procedural_progress: Optional[int] = Field(default=25, ge=0, le=100)
    parties: Optional[Dict[str, str]] = None
    decision_draft: Optional[str] = None
    case_types: List[str] = []
    metadata_fields: Optional[Dict[str, Any]] = {}

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ALLOWED_CASE_STATUSES:
            raise ValueError(f"Invalid case status '{v}'. Allowed: {sorted(ALLOWED_CASE_STATUSES)}")
        return v


class CaseCreate(CaseBase):
    pass


class CaseUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=240)
    description: Optional[str] = None
    court: Optional[str] = None
    judge: Optional[str] = None
    status: Optional[str] = None
    procedural_progress: Optional[int] = Field(default=None, ge=0, le=100)
    parties: Optional[Dict[str, str]] = None
    decision_draft: Optional[str] = None
    case_types: Optional[List[str]] = None
    metadata_fields: Optional[Dict[str, Any]] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ALLOWED_CASE_STATUSES:
            raise ValueError(f"Invalid case status '{v}'. Allowed: {sorted(ALLOWED_CASE_STATUSES)}")
        return v


class Case(CaseBase):
    id: str
    status: str
    firm_id: str
    registered_at: datetime
    evidence: List[Evidence] = []

    class Config:
        from_attributes = True
