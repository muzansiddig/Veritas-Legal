from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime


class AnalysisClaim(BaseModel):
    finding: str
    confidence: float
    citation: str  # evidence_id or document label
    excerpt: Optional[str] = None
    category: Optional[str] = "FACTUAL"


class AnalysisRiskFlag(BaseModel):
    type: str  # TEMPORAL_CONFLICT, FACTUAL_CONTRADICTION, AMBIGUITY_RISK, LIABILITY_EXPOSURE, INTEGRITY_RISK
    severity: str  # LOW, MEDIUM, HIGH, CRITICAL
    message: str
    citation: str
    conflicting_citation: Optional[str] = None
    recommendation: Optional[str] = None


class ExtractedClause(BaseModel):
    clause_type: str
    title: str
    excerpt: str
    risk_level: str  # LOW, MEDIUM, HIGH
    section_ref: Optional[str] = None
    citation: str


class ExtractedEntity(BaseModel):
    text: str
    label: str  # ORGANIZATION, PERSON, MONETARY_AMOUNT, DATE, CASE_REFERENCE, STATUTE
    count: int = 1


class AmbiguityFinding(BaseModel):
    phrase: str
    excerpt: str
    severity: str  # MEDIUM, HIGH
    reason: str
    suggested_redline: str
    citation: str


class FinancialInsight(BaseModel):
    category: str  # LIABILITY_CAP, CONTRACT_VALUE, PENALTY, SETTLEMENT, PAYMENT_TERM
    amount_text: str
    amount_usd: Optional[float] = None
    context: str
    risk_note: str


class ReasoningStep(BaseModel):
    step: str
    status: str
    details: str
    duration_ms: Optional[int] = 0
    metadata: Optional[Dict[str, Any]] = None


class AnalysisResult(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    summary: str
    word_count: int = 0
    ocr_source: str = "Direct Text Parser"
    overall_risk_score: int = 0
    risk_grade: str = "LOW"
    integrity_score: int = 100
    ambiguity_index: int = 0
    financial_exposure_usd: float = 0.0
    claims: List[AnalysisClaim] = []
    risk_flags: List[AnalysisRiskFlag] = []
    clauses: List[ExtractedClause] = []
    entities: List[ExtractedEntity] = []
    ambiguities: List[AmbiguityFinding] = []
    financial_insights: List[FinancialInsight] = []
    reasoning_path: List[ReasoningStep] = []
    model_used: Optional[str] = "Veritas-XAI-Ensemble-v2"
    prompt_version: Optional[str] = "2025.02.Enterprise"


class AnalysisJob(BaseModel):
    model_config = ConfigDict(from_attributes=True, protected_namespaces=())
    id: str
    evidence_id: str
    status: str
    result: Optional[Dict[str, Any]] = None
    reasoning_path: Optional[List[Dict[str, Any]]] = None
    model_name: Optional[str] = None
    latency_ms: Optional[int] = None
    tokens_used: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class QuickAnalyzeRequest(BaseModel):
    title: str = "Untitled Legal Document"
    document_type: str = "Contract"
    content: str
    case_id: Optional[str] = None


class AssistantQueryRequest(BaseModel):
    question: str
    case_id: Optional[str] = None


class AssistantCitation(BaseModel):
    source_type: str
    source_id: str
    label: str
    excerpt: str


class AssistantQueryResponse(BaseModel):
    answer: str
    confidence: float
    citations: List[AssistantCitation] = []
    reasoning_steps: List[str] = []
    recommended_actions: List[str] = []
