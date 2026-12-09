"""Authentication routes: register, login, current session, demo account directory."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import settings
from app.middleware.auth import create_access_token, get_current_user
from app.models.schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut, UserRole
from app.services.database import generate_id, get_db, hash_password, init_db, now_iso, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest):
    """Register a new student account (role escalation is blocked server-side)."""
    if payload.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-registration is restricted to Student accounts. Contact an Administrator for Staff/Admin provisioning.",
        )

    user_id = generate_id("usr")
    created_at = now_iso()
    pw_hash = hash_password(payload.password)

    with get_db() as conn:
        existing = conn.execute("SELECT 1 FROM users WHERE email = ?", (payload.email,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        conn.execute(
            "INSERT INTO users (user_id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (user_id, payload.name, payload.email, pw_hash, UserRole.STUDENT.value, created_at),
        )
        conn.execute(
            """
            INSERT INTO notifications (notification_id, user_id, complaint_id, title, message, is_read, created_at)
            VALUES (?, ?, NULL, ?, ?, 0, ?)
            """,
            (
                generate_id("ntf"),
                user_id,
                "Welcome to CampusFix",
                "Your student account is active. You can report infrastructure issues and track repairs in real time.",
                created_at,
            ),
        )

    token = create_access_token(user_id, UserRole.STUDENT.value, payload.email)
    user = UserOut(
        user_id=user_id,
        name=payload.name,
        email=payload.email,
        role=UserRole.STUDENT,
        created_at=created_at,
    )
    return AuthResponse(access_token=token, demo_mode=settings.demo_mode, user=user)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest):
    """Authenticate user with email & password and return signed JWT."""
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT u.user_id, u.name, u.email, u.password_hash, u.role, u.created_at,
                   s.staff_id, s.department
            FROM users u
            LEFT JOIN staff s ON s.user_id = u.user_id
            WHERE u.email = ?
            """,
            (payload.email,),
        ).fetchone()

    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(row["user_id"], row["role"], row["email"])
    user = UserOut(
        user_id=row["user_id"],
        name=row["name"],
        email=row["email"],
        role=UserRole(row["role"]),
        created_at=row["created_at"],
        staff_id=row["staff_id"],
        department=row["department"],
    )
    return AuthResponse(access_token=token, demo_mode=settings.demo_mode, user=user)


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserOut = Depends(get_current_user)):
    """Return currently authenticated user profile."""
    return current_user


@router.post("/logout")
def logout():
    """Stateless JWT logout confirmation endpoint."""
    return {"status": "ok", "message": "Signed out successfully."}


@router.get("/demo-accounts")
def get_demo_accounts():
    """Expose clearly labeled demo credentials ONLY when running in Demo Mode."""
    if not settings.demo_mode:
        return {"demo_mode": False, "accounts": []}
    return {
        "demo_mode": True,
        "notice": "Demo Mode active using local SQLite persistence. Credentials below are for demonstration only.",
        "accounts": [
            {
                "role": "student",
                "label": "Student (Aarav Sharma)",
                "email": "aarav.sharma@campusfix.edu",
                "password": "Student@123",
                "summary": "Report issues, upload photos, and track personal complaints",
            },
            {
                "role": "admin",
                "label": "Administrator (Dr. Elena Vance)",
                "email": "admin@campusfix.edu",
                "password": "Admin@123",
                "summary": "Triage campus tickets, assign staff, and analyze Campus Pulse",
            },
            {
                "role": "staff",
                "label": "Maintenance Staff (Rajesh Kumar)",
                "email": "rajesh.electrical@campusfix.edu",
                "password": "Staff@123",
                "summary": "Work on assigned electrical & lab tasks and log resolutions",
            },
        ],
    }


@router.post("/demo-reset")
def reset_demo_database(current_user: UserOut = Depends(get_current_user)):
    """Allow Demo Admin to reset sample data back to clean initial state."""
    if not settings.demo_mode:
        raise HTTPException(status_code=403, detail="Reset is only available in Demo Mode.")
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Only administrators can reset demo data.")
    init_db(force_reseed=True)
    return {"status": "ok", "message": "Demo dataset restored to initial sample state."}
