"""Notification Center routes scoped to authenticated user."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.middleware.auth import get_current_user
from app.models.schemas import NotificationOut, UserOut
from app.services.database import get_db

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(current_user: UserOut = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC",
            (current_user.user_id,),
        ).fetchall()
    return [
        NotificationOut(
            notification_id=r["notification_id"],
            user_id=r["user_id"],
            complaint_id=r["complaint_id"],
            title=r["title"],
            message=r["message"],
            is_read=bool(r["is_read"]),
            created_at=r["created_at"],
        )
        for r in rows
    ]


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: str,
    current_user: UserOut = Depends(get_current_user),
):
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM notifications WHERE notification_id = ? AND user_id = ?",
            (notification_id, current_user.user_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Notification not found.")
        conn.execute("UPDATE notifications SET is_read = 1 WHERE notification_id = ?", (notification_id,))
        updated = conn.execute("SELECT * FROM notifications WHERE notification_id = ?", (notification_id,)).fetchone()
    return NotificationOut(
        notification_id=updated["notification_id"],
        user_id=updated["user_id"],
        complaint_id=updated["complaint_id"],
        title=updated["title"],
        message=updated["message"],
        is_read=True,
        created_at=updated["created_at"],
    )


@router.patch("/read-all")
def mark_all_notifications_read(current_user: UserOut = Depends(get_current_user)):
    with get_db() as conn:
        conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (current_user.user_id,))
    return {"status": "ok"}
