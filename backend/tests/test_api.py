"""End-to-end backend API tests covering auth, RBAC, workflows, uploads, and Campus Intelligence."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Use an isolated temporary SQLite DB for tests
os.environ["SQLITE_DB_PATH"] = "test_campusfix.db"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.main import app
from app.services.database import init_db


@pytest.fixture(scope="module")
def client():
    if settings.SQLITE_DB_PATH.exists():
        settings.SQLITE_DB_PATH.unlink()
    init_db(force_reseed=True)
    with TestClient(app) as c:
        yield c
    if settings.SQLITE_DB_PATH.exists():
        settings.SQLITE_DB_PATH.unlink()


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_pulse(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["demo_mode"] is True

    pulse = client.get("/api/complaints/pulse")
    assert pulse.status_code == 200
    data = pulse.json()
    assert data["total_reported"] >= 12
    assert data["is_demo_data"] is True


def test_registration_blocks_role_escalation(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Sneaky User",
            "email": "sneaky@campusfix.edu",
            "password": "Password123",
            "role": "admin",
        },
    )
    assert res.status_code == 403


def test_student_rbac_and_submission_flow(client: TestClient):
    stu_token = _login(client, "aarav.sharma@campusfix.edu", "Student@123")
    headers = {"Authorization": f"Bearer {stu_token}"}

    # Student cannot view Maya's complaint CF-2026-1006
    forbidden = client.get("/api/complaints/CF-2026-1006", headers=headers)
    assert forbidden.status_code == 403

    # Student cannot assign staff or access staff list
    assert client.get("/api/staff", headers=headers).status_code == 403

    # Smart categorization & duplicate check
    cat = client.post(
        "/api/intelligence/categorize",
        json={"title": "Fan broken", "description": "The fan in classroom 204 is not working and sparks."},
        headers=headers,
    )
    assert cat.status_code == 200
    assert cat.json()["suggested_category"] == "Electrical"

    dup = client.post(
        "/api/intelligence/duplicates",
        json={
            "title": "Projector power issue",
            "description": "Ceiling projector keeps cutting out and trips breaker",
            "category": "Electrical",
            "building": "Engineering Block A",
            "room": "Room 204",
        },
        headers=headers,
    )
    assert dup.status_code == 200
    assert dup.json()["has_potential_duplicates"] is True

    # Valid PNG upload vs spoofed file upload
    valid_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    up_ok = client.post(
        "/api/complaints/upload",
        files={"file": ("evidence.png", valid_png, "image/png")},
        headers=headers,
    )
    assert up_ok.status_code == 200
    image_url = up_ok.json()["image_url"]

    up_bad = client.post(
        "/api/complaints/upload",
        files={"file": ("evil.png", b"<script>alert(1)</script>", "image/png")},
        headers=headers,
    )
    assert up_bad.status_code == 400

    # Create complaint
    created = client.post(
        "/api/complaints",
        json={
            "title": "Lab power strip tripping",
            "description": "Power strip on bench 3 sparks whenever oscilloscopes turn on.",
            "category": "Electrical",
            "building": "Engineering Block A",
            "room": "Lab 102",
            "priority": "high",
            "image_url": image_url,
        },
        headers=headers,
    )
    assert created.status_code == 201
    cid = created.json()["complaint_id"]
    assert cid.startswith("CF-")


def test_admin_assign_and_staff_resolve_flow(client: TestClient):
    stu_token = _login(client, "aarav.sharma@campusfix.edu", "Student@123")
    adm_token = _login(client, "admin@campusfix.edu", "Admin@123")
    stf_token = _login(client, "rajesh.electrical@campusfix.edu", "Staff@123")

    # Create a fresh complaint as student
    c_res = client.post(
        "/api/complaints",
        json={
            "title": "Flickering tube light in corridor",
            "description": "Corridor light outside room 210 blinks continuously.",
            "category": "Electrical",
            "building": "Engineering Block A",
            "room": "2nd Floor Corridor",
            "priority": "medium",
        },
        headers={"Authorization": f"Bearer {stu_token}"},
    )
    assert c_res.status_code == 201
    cid = c_res.json()["complaint_id"]

    # Admin assigns to stf_01 (Rajesh Kumar)
    assign_res = client.patch(
        f"/api/complaints/{cid}/assign",
        json={"staff_id": "stf_01", "notes": "Dispatching Rajesh for ballast swap."},
        headers={"Authorization": f"Bearer {adm_token}"},
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["status"] == "assigned"

    # Admin adds internal note (must stay hidden from student)
    note_res = client.post(
        f"/api/complaints/{cid}/notes",
        json={"notes": "Internal budget check: use spare LED fixture batch #4.", "is_internal": True},
        headers={"Authorization": f"Bearer {adm_token}"},
    )
    assert note_res.status_code == 200

    stu_detail = client.get(
        f"/api/complaints/{cid}",
        headers={"Authorization": f"Bearer {stu_token}"},
    )
    assert stu_detail.status_code == 200
    assert all(not h["is_internal"] for h in stu_detail.json()["history"])

    # Staff sees assigned task and marks resolved
    staff_list = client.get("/api/complaints", headers={"Authorization": f"Bearer {stf_token}"})
    assert staff_list.status_code == 200
    assert any(item["complaint_id"] == cid for item in staff_list.json())

    res_upd = client.patch(
        f"/api/complaints/{cid}/status",
        json={"status": "resolved", "notes": "Replaced LED driver and tested for 15 minutes."},
        headers={"Authorization": f"Bearer {stf_token}"},
    )
    assert res_upd.status_code == 200
    assert res_upd.json()["status"] == "resolved"

    # Student notifications received updates
    notifs = client.get("/api/notifications", headers={"Authorization": f"Bearer {stu_token}"})
    assert notifs.status_code == 200
    assert any(n["complaint_id"] == cid and "resolved" in n["title"].lower() for n in notifs.json())
