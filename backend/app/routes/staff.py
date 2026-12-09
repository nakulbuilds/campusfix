"""Maintenance Staff management routes (Admin-only mutations)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.middleware.auth import require_roles
from app.models.schemas import StaffCreateRequest, StaffOut, StaffUpdateRequest, UserOut, UserRole
from app.services.database import generate_id, get_db, hash_password, now_iso

router = APIRouter(prefix="/api/staff", tags=["Staff"])


@router.get("", response_model=list[StaffOut])
def list_staff(current_user: UserOut = Depends(require_roles(UserRole.ADMIN))):
    """List maintenance staff with live active and resolved task counts."""
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT s.*,
                SUM(CASE WHEN c.status IN ('assigned', 'in_progress') THEN 1 ELSE 0 END) AS active_tasks_count,
                SUM(CASE WHEN c.status = 'resolved' THEN 1 ELSE 0 END) AS resolved_tasks_count
            FROM staff s
            LEFT JOIN complaints c ON c.assigned_staff_id = s.staff_id
            GROUP BY s.staff_id
            ORDER BY s.name ASC
            """
        ).fetchall()
    return [
        StaffOut(
            staff_id=r["staff_id"],
            user_id=r["user_id"],
            name=r["name"],
            department=r["department"],
            email=r["email"],
            availability=r["availability"],
            active_tasks_count=int(r["active_tasks_count"] or 0),
            resolved_tasks_count=int(r["resolved_tasks_count"] or 0),
        )
        for r in rows
    ]


@router.post("", response_model=StaffOut, status_code=status.HTTP_201_CREATED)
def create_staff(
    payload: StaffCreateRequest,
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN)),
):
    """Provision a new maintenance staff user and profile (Admin only)."""
    email = payload.email.strip().lower()
    user_id = generate_id("usr")
    staff_id = generate_id("stf")
    ts = now_iso()

    if payload.availability not in ("available", "busy", "off_duty"):
        raise HTTPException(status_code=400, detail="Availability must be available, busy, or off_duty.")

    with get_db() as conn:
        if conn.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
            raise HTTPException(status_code=409, detail="A user with this email already exists.")
        conn.execute(
            "INSERT INTO users (user_id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'staff', ?)",
            (user_id, payload.name.strip(), email, hash_password(payload.password), ts),
        )
        conn.execute(
            "INSERT INTO staff (staff_id, user_id, name, department, email, availability) VALUES (?, ?, ?, ?, ?, ?)",
            (staff_id, user_id, payload.name.strip(), payload.department.strip(), email, payload.availability),
        )

    return StaffOut(
        staff_id=staff_id,
        user_id=user_id,
        name=payload.name.strip(),
        department=payload.department.strip(),
        email=email,
        availability=payload.availability,
        active_tasks_count=0,
        resolved_tasks_count=0,
    )


@router.patch("/{staff_id}", response_model=StaffOut)
def update_staff(
    staff_id: str,
    payload: StaffUpdateRequest,
    current_user: UserOut = Depends(require_roles(UserRole.ADMIN)),
):
    """Update staff department or availability (Admin only)."""
    with get_db() as conn:
        row = conn.execute("SELECT * FROM staff WHERE staff_id = ?", (staff_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Staff member not found.")
        dept = payload.department.strip() if payload.department else row["department"]
        avail = payload.availability if payload.availability else row["availability"]
        if avail not in ("available", "busy", "off_duty"):
            raise HTTPException(status_code=400, detail="Invalid availability value.")
        conn.execute("UPDATE staff SET department = ?, availability = ? WHERE staff_id = ?", (dept, avail, staff_id))

        updated = conn.execute(
            """
            SELECT s.*,
                SUM(CASE WHEN c.status IN ('assigned', 'in_progress') THEN 1 ELSE 0 END) AS active_tasks_count,
                SUM(CASE WHEN c.status = 'resolved' THEN 1 ELSE 0 END) AS resolved_tasks_count
            FROM staff s
            LEFT JOIN complaints c ON c.assigned_staff_id = s.staff_id
            WHERE s.staff_id = ?
            GROUP BY s.staff_id
            """,
            (staff_id,),
        ).fetchone()

    return StaffOut(
        staff_id=updated["staff_id"],
        user_id=updated["user_id"],
        name=updated["name"],
        department=updated["department"],
        email=updated["email"],
        availability=updated["availability"],
        active_tasks_count=int(updated["active_tasks_count"] or 0),
        resolved_tasks_count=int(updated["resolved_tasks_count"] or 0),
    )
