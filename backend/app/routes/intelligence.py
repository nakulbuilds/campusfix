"""Campus Intelligence routes: Smart Categorization, Duplicate Detection, Campus Insights."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.middleware.auth import get_current_user, require_roles
from app.models.schemas import (
    CategorizeRequest,
    CategorizeResponse,
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    UserOut,
    UserRole,
)
from app.services.intelligence_service import (
    categorize_issue,
    detect_duplicates,
    generate_campus_insights,
)

router = APIRouter(prefix="/api/intelligence", tags=["Campus Intelligence"])


@router.post("/categorize", response_model=CategorizeResponse)
def smart_categorize(
    payload: CategorizeRequest,
    current_user: UserOut = Depends(get_current_user),
):
    return categorize_issue(payload.title, payload.description)


@router.post("/duplicates", response_model=DuplicateCheckResponse)
def check_duplicates(
    payload: DuplicateCheckRequest,
    current_user: UserOut = Depends(get_current_user),
):
    return detect_duplicates(
        title=payload.title,
        description=payload.description,
        category=payload.category,
        building=payload.building,
        room=payload.room,
    )


@router.get("/insights")
def get_campus_insights(
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
):
    return generate_campus_insights()
