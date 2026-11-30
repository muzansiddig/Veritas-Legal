from pydantic import BaseModel, Field, field_validator, model_validator
from typing import List, Optional
from datetime import datetime

ALLOWED_TASK_STATUSES = {"Pending", "In Progress", "Completed"}
ALLOWED_TASK_PRIORITIES = {"Critical", "High", "Medium", "Low"}
ALLOWED_INVOICE_STATUSES = {"Draft", "Pending", "Sent", "Settled", "Paid", "Contested", "Overdue"}


# Tasks
class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = "Pending"
    priority: Optional[str] = "Medium"
    assigned_to: Optional[str] = None
    assignee_name: Optional[str] = None
    case_reference: Optional[str] = None
    case_id: Optional[str] = None

    @field_validator("status")
    @classmethod
    def check_status(cls, v):
        if v is not None and v not in ALLOWED_TASK_STATUSES:
            raise ValueError(f"Invalid task status '{v}'")
        return v

    @field_validator("priority")
    @classmethod
    def check_priority(cls, v):
        if v is not None and v not in ALLOWED_TASK_PRIORITIES:
            raise ValueError(f"Invalid task priority '{v}'")
        return v


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=240)
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_to: Optional[str] = None
    assignee_name: Optional[str] = None
    case_reference: Optional[str] = None
    case_id: Optional[str] = None

    @field_validator("status")
    @classmethod
    def check_status(cls, v):
        if v is not None and v not in ALLOWED_TASK_STATUSES:
            raise ValueError(f"Invalid task status '{v}'")
        return v

    @field_validator("priority")
    @classmethod
    def check_priority(cls, v):
        if v is not None and v not in ALLOWED_TASK_PRIORITIES:
            raise ValueError(f"Invalid task priority '{v}'")
        return v


class Task(TaskBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# Events
class EventBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    description: Optional[str] = None
    event_type: Optional[str] = "hearing"
    start_time: datetime
    end_time: datetime
    location: Optional[str] = None
    case_id: Optional[str] = None

    @model_validator(mode="after")
    def validate_times(self):
        if self.end_time < self.start_time:
            raise ValueError("Event end_time must be equal to or after start_time.")
        return self


class EventCreate(EventBase):
    pass


class Event(EventBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# Invoices
class InvoiceItemBase(BaseModel):
    description: str = Field(..., min_length=1, max_length=300)
    amount: int = Field(..., ge=0)  # In cents, non-negative


class InvoiceItemCreate(InvoiceItemBase):
    pass


class InvoiceItem(InvoiceItemBase):
    id: str
    invoice_id: str

    class Config:
        from_attributes = True


class InvoiceBase(BaseModel):
    invoice_number: Optional[str] = None
    client_name: Optional[str] = None
    case_id: Optional[str] = None
    total_amount: int = Field(..., ge=0)  # In cents, non-negative
    billable_hours: Optional[float] = Field(default=0.0, ge=0.0)
    status: Optional[str] = "Pending"
    due_date: datetime

    @field_validator("status")
    @classmethod
    def check_inv_status(cls, v):
        if v is not None and v not in ALLOWED_INVOICE_STATUSES:
            raise ValueError(f"Invalid invoice status '{v}'")
        return v


class InvoiceCreate(InvoiceBase):
    items: List[InvoiceItemCreate] = []


class InvoiceUpdate(BaseModel):
    status: Optional[str] = None
    billable_hours: Optional[float] = Field(default=None, ge=0.0)

    @field_validator("status")
    @classmethod
    def check_inv_status(cls, v):
        if v is not None and v not in ALLOWED_INVOICE_STATUSES:
            raise ValueError(f"Invalid invoice status '{v}'")
        return v


class Invoice(InvoiceBase):
    id: str
    created_at: datetime
    items: List[InvoiceItem] = []

    class Config:
        from_attributes = True


# Search
class SearchResult(BaseModel):
    type: str
    id: str
    case_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    relevance: Optional[float] = 0.0


# Admin User Management
class AdminUserCreate(BaseModel):
    email: str
    password: str = Field(..., min_length=6)
    first_name: str = Field(..., min_length=1)
    last_name: str = Field(..., min_length=1)
    role: str


class AdminUserUpdate(BaseModel):
    role: Optional[str] = None
    is_active: Optional[bool] = None
