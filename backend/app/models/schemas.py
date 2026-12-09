"""Pydantic schemas and domain constants for CampusFix."""

from __future__ import annotations

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class UserRole(str, Enum):
    STUDENT = "student"
    ADMIN = "admin"
    STAFF = "staff"


class ComplaintStatus(str, Enum):
    SUBMITTED = "submitted"
    ACKNOWLEDGED = "acknowledged"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class ComplaintPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


CATEGORIES = [
    "Electrical",
    "Plumbing",
    "Furniture",
    "Cleanliness",
    "Internet/Wi-Fi",
    "Laboratory equipment",
    "Classroom infrastructure",
    "Other",
]

CATEGORY_TO_DEPARTMENT = {
    "Electrical": "Electrical & Power Systems",
    "Plumbing": "Plumbing & Water Utilities",
    "Furniture": "Carpentry & Fixtures",
    "Cleanliness": "Campus Sanitation & Custodial",
    "Internet/Wi-Fi": "IT & Network Operations",
    "Laboratory equipment": "Lab Engineering & Instrumentation",
    "Classroom infrastructure": "Facilities & Civil Maintenance",
    "Other": "General Campus Facilities",
}


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole = UserRole.STUDENT
    department: Optional[str] = Field(default=None, max_length=80)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return cleaned

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return cleaned


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class UserOut(BaseModel):
    user_id: str
    name: str
    email: str
    role: UserRole
    created_at: str
    staff_id: Optional[str] = None
    department: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    demo_mode: bool
    user: UserOut


class ComplaintCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=140)
    description: str = Field(..., min_length=10, max_length=2500)
    category: str
    building: str = Field(..., min_length=2, max_length=100)
    room: str = Field(..., min_length=1, max_length=60)
    priority: ComplaintPriority = ComplaintPriority.MEDIUM
    image_url: Optional[str] = None

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        if v not in CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}")
        return v


class ComplaintStatusUpdate(BaseModel):
    status: ComplaintStatus
    notes: str = Field(default="", max_length=1000)
    is_internal: bool = False
    resolution_image_url: Optional[str] = None


class ComplaintAssignRequest(BaseModel):
    staff_id: str = Field(..., min_length=1)
    priority: Optional[ComplaintPriority] = None
    notes: str = Field(default="", max_length=1000)


class ComplaintNoteRequest(BaseModel):
    notes: str = Field(..., min_length=2, max_length=1000)
    is_internal: bool = True


class ComplaintHistoryOut(BaseModel):
    history_id: str
    complaint_id: str
    previous_status: Optional[str]
    new_status: str
    updated_by: str
    updated_by_name: str
    updated_by_role: str
    notes: str
    is_internal: bool
    timestamp: str


class ComplaintOut(BaseModel):
    complaint_id: str
    user_id: str
    reporter_name: str
    title: str
    description: str
    category: str
    location: str
    building: str
    room: str
    image_url: Optional[str] = None
    resolution_image_url: Optional[str] = None
    priority: ComplaintPriority
    status: ComplaintStatus
    assigned_staff_id: Optional[str] = None
    assigned_staff_name: Optional[str] = None
    assigned_department: Optional[str] = None
    created_at: str
    updated_at: str
    is_demo: bool = True


class ComplaintDetailOut(ComplaintOut):
    history: list[ComplaintHistoryOut] = []


class StaffCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    department: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(default="StaffDemo@2026", min_length=6, max_length=128)
    availability: str = Field(default="available")


class StaffUpdateRequest(BaseModel):
    department: Optional[str] = None
    availability: Optional[str] = None


class StaffOut(BaseModel):
    staff_id: str
    user_id: Optional[str] = None
    name: str
    department: str
    email: str
    availability: str
    active_tasks_count: int = 0
    resolved_tasks_count: int = 0


class NotificationOut(BaseModel):
    notification_id: str
    user_id: str
    complaint_id: Optional[str] = None
    title: str
    message: str
    is_read: bool
    created_at: str


class CategorizeRequest(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=2500)


class CategorizeResponse(BaseModel):
    suggested_category: str
    suggested_priority: ComplaintPriority
    confidence: float
    matched_signals: list[str]
    engine_label: str


class DuplicateCheckRequest(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=2500)
    category: str = Field(default="")
    building: str = Field(default="")
    room: str = Field(default="")


class DuplicateMatch(BaseModel):
    complaint_id: str
    title: str
    category: str
    location: str
    status: str
    similarity_score: float
    match_reasons: list[str]
    created_at: str


class DuplicateCheckResponse(BaseModel):
    has_potential_duplicates: bool
    matches: list[DuplicateMatch]
    engine_label: str


class CampusPulseLocation(BaseModel):
    location: str
    total_issues: int
    open_issues: int
    high_priority_issues: int


class CampusPulseOut(BaseModel):
    total_reported: int
    pending_triage: int
    being_resolved: int
    resolved_issues: int
    high_priority_issues: int
    avg_resolution_hours: float
    frequently_reported_locations: list[CampusPulseLocation]
    is_demo_data: bool
