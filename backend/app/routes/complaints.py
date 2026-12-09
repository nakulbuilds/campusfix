"""Complaint management, Campus Pulse aggregation, RBAC-scoped queries, and image uploads."""

from __future__ import annotations

import secrets
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from app.config import settings
from app.middleware.auth import get_current_user, require_roles
from app.models.schemas import (
    CATEGORY_TO_DEPARTMENT,
    CampusPulseLocation,
    CampusPulseOut,
    ComplaintAssignRequest,
    ComplaintCreate,
    ComplaintDetailOut,
    ComplaintHistoryOut,
    ComplaintNoteRequest,
    ComplaintOut,
    ComplaintPriority,
    ComplaintStatus,
    ComplaintStatusUpdate,
    UserOut,
    UserRole,
)
from app.services.database import generate_complaint_id, generate_id, get_db, now_iso
from app.services.storage import store_complaint_image

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


def _detect_image_extension(header: bytes) -> Optional[str]:
    """Validate image magic bytes to prevent spoofed file uploads."""
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if header.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return ".webp"
    return None


def _row_to_complaint(row) -> ComplaintOut:
    return ComplaintOut(
        complaint_id=row["complaint_id"],
        user_id=row["user_id"],
        reporter_name=row["reporter_name"],
        title=row["title"],
        description=row["description"],
        category=row["category"],
        location=row["location"],
        building=row["building"],
        room=row["room"],
        image_url=row["image_url"],
        resolution_image_url=row["resolution_image_url"],
        priority=ComplaintPriority(row["priority"]),
        status=ComplaintStatus(row["status"]),
        assigned_staff_id=row["assigned_staff_id"],
        assigned_staff_name=row["assigned_staff_name"],
        assigned_department=row["assigned_department"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        is_demo=bool(row["is_demo"]),
    )


def _create_notification(conn, user_id: str, complaint_id: str | None, title: str, message: str) -> None:
    conn.execute(
        """
        INSERT INTO notifications (notification_id, user_id, complaint_id, title, message, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?)
        """,
        (generate_id("ntf"), user_id, complaint_id, title, message, now_iso()),
    )


@router.get("/pulse", response_model=CampusPulseOut)
def get_campus_pulse():
    """Aggregate Campus Pulse metrics (safe summary without PII)."""
    with get_db() as conn:
        rows = conn.execute(
            "SELECT building, status, priority, created_at, updated_at FROM complaints"
        ).fetchall()

    total = len(rows)
    pending_triage = sum(1 for r in rows if r["status"] == "submitted")
    being_resolved = sum(1 for r in rows if r["status"] in ("acknowledged", "assigned", "in_progress"))
    resolved = sum(1 for r in rows if r["status"] == "resolved")
    high_priority = sum(
        1 for r in rows if r["priority"] in ("high", "critical") and r["status"] != "resolved"
    )

    res_hours: list[float] = []
    loc_map: dict[str, dict[str, int]] = {}
    for r in rows:
        bld = r["building"]
        if bld not in loc_map:
            loc_map[bld] = {"total": 0, "open": 0, "high": 0}
        loc_map[bld]["total"] += 1
        if r["status"] != "resolved":
            loc_map[bld]["open"] += 1
            if r["priority"] in ("high", "critical"):
                loc_map[bld]["high"] += 1
        else:
            try:
                dt1 = datetime.fromisoformat(r["created_at"])
                dt2 = datetime.fromisoformat(r["updated_at"])
                res_hours.append(max(0.5, (dt2 - dt1).total_seconds() / 3600.0))
            except Exception:
                pass

    avg_hours = round(sum(res_hours) / len(res_hours), 1) if res_hours else 0.0
    top_locations = [
        CampusPulseLocation(
            location=loc,
            total_issues=counts["total"],
            open_issues=counts["open"],
            high_priority_issues=counts["high"],
        )
        for loc, counts in sorted(loc_map.items(), key=lambda x: (x[1]["total"], x[1]["open"]), reverse=True)[:5]
    ]

    return CampusPulseOut(
        total_reported=total,
        pending_triage=pending_triage,
        being_resolved=being_resolved,
        resolved_issues=resolved,
        high_priority_issues=high_priority,
        avg_resolution_hours=avg_hours,
        frequently_reported_locations=top_locations,
        is_demo_data=settings.demo_mode,
    )


@router.post("/upload")
async def upload_complaint_image(
    file: UploadFile = File(...),
    current_user: UserOut = Depends(get_current_user),
):
    """Upload and validate an image photograph (PNG, JPG, WEBP up to 5MB)."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PNG, JPG, JPEG, and WEBP images are allowed.",
        )

    content = await file.read(settings.MAX_UPLOAD_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit.",
        )

    verified_ext = _detect_image_extension(content[:16])
    if not verified_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match a valid PNG, JPEG, or WEBP image.",
        )

    safe_filename = f"{secrets.token_hex(12)}{verified_ext}"
    content_type = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".webp": "image/webp",
    }[verified_ext]
    image_url = await store_complaint_image(safe_filename, content, content_type)

    return {"image_url": image_url, "filename": safe_filename, "size_bytes": len(content)}


@router.get("", response_model=list[ComplaintOut])
def list_complaints(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    building: Optional[str] = Query(default=None),
    status_filter: Optional[ComplaintStatus] = Query(default=None, alias="status"),
    priority: Optional[ComplaintPriority] = Query(default=None),
    current_user: UserOut = Depends(get_current_user),
):
    """List complaints strictly scoped to caller's role."""
    clauses: list[str] = []
    params: list[str] = []

    if current_user.role == UserRole.STUDENT:
        clauses.append("c.user_id = ?")
        params.append(current_user.user_id)
    elif current_user.role == UserRole.STAFF:
        if not current_user.staff_id:
            return []
        clauses.append("c.assigned_staff_id = ?")
        params.append(current_user.staff_id)

    if category:
        clauses.append("c.category = ?")
        params.append(category)
    if building:
        clauses.append("c.building = ?")
        params.append(building)
    if status_filter:
        clauses.append("c.status = ?")
        params.append(status_filter.value)
    if priority:
        clauses.append("c.priority = ?")
        params.append(priority.value)
    if search and search.strip():
        q = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(c.complaint_id) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(c.location) LIKE ? OR LOWER(c.description) LIKE ?)")
        params.extend([q, q, q, q])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    sql = f"""
        SELECT c.*, u.name AS reporter_name, s.name AS assigned_staff_name
        FROM complaints c
        JOIN users u ON u.user_id = c.user_id
        LEFT JOIN staff s ON s.staff_id = c.assigned_staff_id
        {where_sql}
        ORDER BY c.created_at DESC
    """
    with get_db() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_complaint(r) for r in rows]


@router.post("", response_model=ComplaintDetailOut, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintCreate,
    current_user: UserOut = Depends(get_current_user),
):
    """Create a new campus complaint, initial timeline history, and confirmation notification."""
    ts = now_iso()
    location = f"{payload.building.strip()} - {payload.room.strip()}"
    dept = CATEGORY_TO_DEPARTMENT.get(payload.category, "General Campus Facilities")

    with get_db() as conn:
        complaint_id = generate_complaint_id(conn)
        conn.execute(
            """
            INSERT INTO complaints (
                complaint_id, user_id, title, description, category, location, building, room,
                image_url, resolution_image_url, priority, status, assigned_staff_id, assigned_department,
                created_at, updated_at, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'submitted', NULL, ?, ?, ?, ?)
            """,
            (
                complaint_id,
                current_user.user_id,
                payload.title.strip(),
                payload.description.strip(),
                payload.category,
                location,
                payload.building.strip(),
                payload.room.strip(),
                payload.image_url,
                payload.priority.value,
                dept,
                ts,
                ts,
                1 if settings.demo_mode else 0,
            ),
        )
        history_id = generate_id("his")
        conn.execute(
            """
            INSERT INTO complaint_history (
                history_id, complaint_id, previous_status, new_status, updated_by,
                updated_by_name, updated_by_role, notes, is_internal, timestamp
            ) VALUES (?, ?, NULL, 'submitted', ?, ?, ?, ?, 0, ?)
            """,
            (
                history_id,
                complaint_id,
                current_user.user_id,
                current_user.name,
                current_user.role.value,
                "Complaint submitted via CampusFix portal.",
                ts,
            ),
        )
        _create_notification(
            conn,
            current_user.user_id,
            complaint_id,
            "Complaint received",
            f"Your report {complaint_id} ({payload.title.strip()}) has been logged and routed to {dept}.",
        )

        row = conn.execute(
            """
            SELECT c.*, u.name AS reporter_name, s.name AS assigned_staff_name
            FROM complaints c
            JOIN users u ON u.user_id = c.user_id
            LEFT JOIN staff s ON s.staff_id = c.assigned_staff_id
            WHERE c.complaint_id = ?
            """,
            (complaint_id,),
        ).fetchone()
        hist_rows = conn.execute(
            "SELECT * FROM complaint_history WHERE complaint_id = ? ORDER BY timestamp ASC",
            (complaint_id,),
        ).fetchall()

    base = _row_to_complaint(row)
    return ComplaintDetailOut(
        **base.model_dump(),
        history=[
            ComplaintHistoryOut(
                history_id=h["history_id"],
                complaint_id=h["complaint_id"],
                previous_status=h["previous_status"],
                new_status=h["new_status"],
                updated_by=h["updated_by"],
                updated_by_name=h["updated_by_name"],
                updated_by_role=h["updated_by_role"],
                notes=h["notes"],
                is_internal=bool(h["is_internal"]),
                timestamp=h["timestamp"],
            )
            for h in hist_rows
        ],
    )


def _fetch_authorized_complaint(conn, complaint_id: str, current_user: UserOut):
    row = conn.execute(
        """
        SELECT c.*, u.name AS reporter_name, s.name AS assigned_staff_name
        FROM complaints c
        JOIN users u ON u.user_id = c.user_id
        LEFT JOIN staff s ON s.staff_id = c.assigned_staff_id
        WHERE c.complaint_id = ?
        """,
        (complaint_id,),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    if current_user.role == UserRole.STUDENT and row["user_id"] != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are only authorized to view complaints you submitted.",
        )
    if current_user.role == UserRole.STAFF and row["assigned_staff_id"] != current_user.staff_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are only authorized to view tasks assigned to you.",
        )
    return row


@router.get("/{complaint_id}", response_model=ComplaintDetailOut)
def get_complaint_detail(
    complaint_id: str,
    current_user: UserOut = Depends(get_current_user),
):
    """Fetch full complaint details and timeline history with strict RBAC."""
    with get_db() as conn:
        row = _fetch_authorized_complaint(conn, complaint_id, current_user)
        if current_user.role == UserRole.STUDENT:
            hist_rows = conn.execute(
                "SELECT * FROM complaint_history WHERE complaint_id = ? AND is_internal = 0 ORDER BY timestamp ASC",
                (complaint_id,),
            ).fetchall()
        else:
            hist_rows = conn.execute(
                "SELECT * FROM complaint_history WHERE complaint_id = ? ORDER BY timestamp ASC",
                (complaint_id,),
            ).fetchall()

    base = _row_to_complaint(row)
    return ComplaintDetailOut(
        **base.model_dump(),
        history=[
            ComplaintHistoryOut(
                history_id=h["history_id"],
                complaint_id=h["complaint_id"],
                previous_status=h["previous_status"],
                new_status=h["new_status"],
                updated_by=h["updated_by"],
                updated_by_name=h["updated_by_name"],
                updated_by_role=h["updated_by_role"],
                notes=h["notes"],
                is_internal=bool(h["is_internal"]),
                timestamp=h["timestamp"],
            )
            for h in hist_rows
        ],
    )


@router.patch("/{complaint_id}/status", response_model=ComplaintDetailOut)
def update_complaint_status(
    complaint_id: str,
    payload: ComplaintStatusUpdate,
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
):
    """Update complaint status (Admin or assigned Maintenance Staff only)."""
    ts = now_iso()
    with get_db() as conn:
        row = _fetch_authorized_complaint(conn, complaint_id, current_user)
        prev_status = row["status"]
        new_status = payload.status.value

        if current_user.role == UserRole.STAFF and new_status == "submitted":
            raise HTTPException(status_code=400, detail="Staff cannot revert a task to submitted.")

        res_img = payload.resolution_image_url if payload.resolution_image_url else row["resolution_image_url"]
        conn.execute(
            """
            UPDATE complaints
            SET status = ?, resolution_image_url = ?, updated_at = ?
            WHERE complaint_id = ?
            """,
            (new_status, res_img, ts, complaint_id),
        )

        default_note = {
            "acknowledged": "Report acknowledged by administration.",
            "assigned": "Task assigned for maintenance dispatch.",
            "in_progress": "Maintenance work is actively underway.",
            "resolved": "Issue has been resolved and verified.",
            "submitted": "Status updated to submitted.",
        }.get(new_status, "Status updated.")
        note_text = payload.notes.strip() or default_note

        conn.execute(
            """
            INSERT INTO complaint_history (
                history_id, complaint_id, previous_status, new_status, updated_by,
                updated_by_name, updated_by_role, notes, is_internal, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                generate_id("his"),
                complaint_id,
                prev_status,
                new_status,
                current_user.user_id,
                current_user.name,
                current_user.role.value,
                note_text,
                1 if payload.is_internal else 0,
                ts,
            ),
        )

        if not payload.is_internal and prev_status != new_status:
            status_titles = {
                "acknowledged": "Complaint acknowledged",
                "assigned": "Technician assigned",
                "in_progress": "Repair work started",
                "resolved": "Issue resolved",
            }
            _create_notification(
                conn,
                row["user_id"],
                complaint_id,
                status_titles.get(new_status, "Complaint status updated"),
                f"{complaint_id} ({row['title']}) moved from {prev_status.replace('_', ' ')} to {new_status.replace('_', ' ')}. Note: {note_text}",
            )

    return get_complaint_detail(complaint_id, current_user)


@router.patch("/{complaint_id}/assign", response_model=ComplaintDetailOut)
def assign_complaint_staff(
    complaint_id: str,
    payload: ComplaintAssignRequest,
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN)),
):
    """Assign a complaint to a maintenance staff member (Admin only)."""
    ts = now_iso()
    with get_db() as conn:
        row = _fetch_authorized_complaint(conn, complaint_id, current_user)
        staff_row = conn.execute(
            "SELECT * FROM staff WHERE staff_id = ?",
            (payload.staff_id,),
        ).fetchone()
        if not staff_row:
            raise HTTPException(status_code=404, detail="Selected staff member not found.")

        prev_status = row["status"]
        new_status = prev_status if prev_status in ("in_progress", "resolved") else "assigned"
        new_priority = payload.priority.value if payload.priority else row["priority"]

        conn.execute(
            """
            UPDATE complaints
            SET assigned_staff_id = ?, assigned_department = ?, status = ?, priority = ?, updated_at = ?
            WHERE complaint_id = ?
            """,
            (staff_row["staff_id"], staff_row["department"], new_status, new_priority, ts, complaint_id),
        )

        note = payload.notes.strip() or f"Assigned to {staff_row['name']} ({staff_row['department']})."
        conn.execute(
            """
            INSERT INTO complaint_history (
                history_id, complaint_id, previous_status, new_status, updated_by,
                updated_by_name, updated_by_role, notes, is_internal, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                generate_id("his"),
                complaint_id,
                prev_status,
                new_status,
                current_user.user_id,
                current_user.name,
                current_user.role.value,
                note,
                ts,
            ),
        )

        _create_notification(
            conn,
            row["user_id"],
            complaint_id,
            "Staff assigned",
            f"{staff_row['name']} ({staff_row['department']}) has been assigned to {complaint_id}.",
        )
        if staff_row["user_id"]:
            _create_notification(
                conn,
                staff_row["user_id"],
                complaint_id,
                "New task assigned",
                f"You were assigned {complaint_id} ({row['title']}) at {row['location']}.",
            )

    return get_complaint_detail(complaint_id, current_user)


@router.post("/{complaint_id}/notes", response_model=ComplaintDetailOut)
def add_complaint_note(
    complaint_id: str,
    payload: ComplaintNoteRequest,
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
):
    """Add internal admin note or maintenance progress note."""
    ts = now_iso()
    with get_db() as conn:
        row = _fetch_authorized_complaint(conn, complaint_id, current_user)
        conn.execute("UPDATE complaints SET updated_at = ? WHERE complaint_id = ?", (ts, complaint_id))
        conn.execute(
            """
            INSERT INTO complaint_history (
                history_id, complaint_id, previous_status, new_status, updated_by,
                updated_by_name, updated_by_role, notes, is_internal, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                generate_id("his"),
                complaint_id,
                row["status"],
                row["status"],
                current_user.user_id,
                current_user.name,
                current_user.role.value,
                payload.notes.strip(),
                1 if payload.is_internal else 0,
                ts,
            ),
        )
        if not payload.is_internal:
            _create_notification(
                conn,
                row["user_id"],
                complaint_id,
                "Update on your complaint",
                f"New update on {complaint_id}: {payload.notes.strip()}",
            )

    return get_complaint_detail(complaint_id, current_user)
