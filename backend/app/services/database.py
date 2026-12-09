"""SQLite/PostgreSQL stores, shared schema, and clearly-labeled Demo Mode seed data."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
from collections.abc import Iterable, Sequence
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Iterator, Protocol

import psycopg
from psycopg.rows import dict_row

from app.config import settings


class DatabaseConnection(Protocol):
    def execute(self, query: str, parameters: Sequence[Any] = ()) -> Any: ...

    def executemany(self, query: str, parameters: Iterable[Sequence[Any]]) -> Any: ...

    def executescript(self, script: str) -> Any: ...

    def commit(self) -> None: ...

    def rollback(self) -> None: ...

    def close(self) -> None: ...


class PostgresConnection:
    def __init__(self, connection: psycopg.Connection[dict[str, Any]]) -> None:
        self._connection = connection

    @staticmethod
    def _adapt_query(query: str) -> str:
        return query.replace("?", "%s")

    def execute(self, query: str, parameters: Sequence[Any] = ()) -> Any:
        return self._connection.execute(self._adapt_query(query), parameters)

    def executemany(self, query: str, parameters: Iterable[Sequence[Any]]) -> None:
        with self._connection.cursor() as cursor:
            cursor.executemany(self._adapt_query(query), parameters)

    def executescript(self, script: str) -> None:
        for statement in script.split(";"):
            if statement.strip():
                self._connection.execute(statement)

    def commit(self) -> None:
        self._connection.commit()

    def rollback(self) -> None:
        self._connection.rollback()

    def close(self) -> None:
        self._connection.close()


def hash_password(password: str) -> str:
    """Hash password using scrypt with a per-user random salt."""
    salt = os.urandom(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification of scrypt password hashes."""
    try:
        scheme, salt_hex, hash_hex = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


@contextmanager
def get_db() -> Iterator[DatabaseConnection]:
    if settings.DATABASE_URL:
        conn: DatabaseConnection = PostgresConnection(
            psycopg.connect(settings.DATABASE_URL, row_factory=dict_row, connect_timeout=10)
        )
    else:
        sqlite_conn = sqlite3.connect(str(settings.SQLITE_DB_PATH), check_same_thread=False)
        sqlite_conn.row_factory = sqlite3.Row
        sqlite_conn.execute("PRAGMA foreign_keys = ON;")
        conn = sqlite_conn

    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student', 'admin', 'staff')),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staff (
    staff_id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE,
    name TEXT NOT NULL,
    department TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    availability TEXT NOT NULL DEFAULT 'available' CHECK(availability IN ('available', 'busy', 'off_duty')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS complaints (
    complaint_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL,
    building TEXT NOT NULL,
    room TEXT NOT NULL,
    image_url TEXT,
    resolution_image_url TEXT,
    priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high', 'critical')),
    status TEXT NOT NULL CHECK(status IN ('submitted', 'acknowledged', 'assigned', 'in_progress', 'resolved')),
    assigned_staff_id TEXT,
    assigned_department TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_staff_id) REFERENCES staff(staff_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS complaint_history (
    history_id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    previous_status TEXT,
    new_status TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    updated_by_name TEXT NOT NULL,
    updated_by_role TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    is_internal INTEGER NOT NULL DEFAULT 0,
    timestamp TEXT NOT NULL,
    FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    complaint_id TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_complaints_user_id ON complaints(user_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_building ON complaints(building);
CREATE INDEX IF NOT EXISTS idx_complaints_assigned_staff ON complaints(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints(created_at);
CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
"""


def _iso_ago(days: int = 0, hours: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days, hours=hours)
    return dt.isoformat()


def init_db(force_reseed: bool = False) -> None:
    """Initialize tables, indexes, and seed realistic demo data if empty."""
    with get_db() as conn:
        conn.executescript(SCHEMA_SQL)
        if settings.DATABASE_URL:
            conn.execute("SELECT pg_advisory_xact_lock(?)", (726153921,))

        if force_reseed:
            conn.execute("DELETE FROM notifications;")
            conn.execute("DELETE FROM complaint_history;")
            conn.execute("DELETE FROM complaints;")
            conn.execute("DELETE FROM staff;")
            conn.execute("DELETE FROM users;")

        existing_users = conn.execute("SELECT COUNT(*) AS user_count FROM users").fetchone()["user_count"]
        if existing_users > 0:
            return

        users = [
            ("usr_stu_01", "Aarav Sharma", "aarav.sharma@campusfix.edu", hash_password("Student@123"), "student", _iso_ago(days=45)),
            ("usr_stu_02", "Maya Patel", "maya.patel@campusfix.edu", hash_password("Student@123"), "student", _iso_ago(days=38)),
            ("usr_adm_01", "Dr. Elena Vance", "admin@campusfix.edu", hash_password("Admin@123"), "admin", _iso_ago(days=90)),
            ("usr_stf_01", "Rajesh Kumar", "rajesh.electrical@campusfix.edu", hash_password("Staff@123"), "staff", _iso_ago(days=80)),
            ("usr_stf_02", "Sophia Chen", "sophia.it@campusfix.edu", hash_password("Staff@123"), "staff", _iso_ago(days=75)),
            ("usr_stf_03", "Marcus Reed", "marcus.plumbing@campusfix.edu", hash_password("Staff@123"), "staff", _iso_ago(days=70)),
            ("usr_stf_04", "Priya Nair", "priya.facilities@campusfix.edu", hash_password("Staff@123"), "staff", _iso_ago(days=65)),
        ]
        conn.executemany(
            "INSERT INTO users (user_id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            users,
        )

        staff_rows = [
            ("stf_01", "usr_stf_01", "Rajesh Kumar", "Electrical & Power Systems", "rajesh.electrical@campusfix.edu", "available"),
            ("stf_02", "usr_stf_02", "Sophia Chen", "IT & Network Operations", "sophia.it@campusfix.edu", "available"),
            ("stf_03", "usr_stf_03", "Marcus Reed", "Plumbing & Water Utilities", "marcus.plumbing@campusfix.edu", "busy"),
            ("stf_04", "usr_stf_04", "Priya Nair", "Facilities & Civil Maintenance", "priya.facilities@campusfix.edu", "available"),
        ]
        conn.executemany(
            "INSERT INTO staff (staff_id, user_id, name, department, email, availability) VALUES (?, ?, ?, ?, ?, ?)",
            staff_rows,
        )

        complaints = [
            (
                "CF-2026-1001", "usr_stu_01",
                "Overhead projector flickering & power tripping in Lecture Hall 204",
                "The ceiling-mounted projector keeps cutting out every 10 minutes and trips the wall breaker near the podium during morning lectures.",
                "Electrical", "Engineering Block A - Room 204", "Engineering Block A", "Room 204",
                None, None, "high", "in_progress", "stf_01", "Electrical & Power Systems",
                _iso_ago(days=2, hours=4), _iso_ago(hours=3), 1,
            ),
            (
                "CF-2026-1002", "usr_stu_01",
                "Campus Wi-Fi dead zone on 3rd floor silent study wing",
                "Eduroam and CampusNet drop below 1 Mbps or disconnect completely near desks 301-318 in the Central Library.",
                "Internet/Wi-Fi", "Central Library - 3rd Floor East", "Central Library", "3rd Floor East",
                None, None, "high", "assigned", "stf_02", "IT & Network Operations",
                _iso_ago(days=1, hours=14), _iso_ago(hours=6), 1,
            ),
            (
                "CF-2026-1003", "usr_stu_01",
                "Broken hydraulic hinge on study desk row 4",
                "Two folding tablet arms on row 4 have snapped bolts and cannot support laptops safely.",
                "Furniture", "Engineering Block A - Room 108", "Engineering Block A", "Room 108",
                None, None, "medium", "acknowledged", None, "Carpentry & Fixtures",
                _iso_ago(hours=18), _iso_ago(hours=11), 1,
            ),
            (
                "CF-2026-1004", "usr_stu_01",
                "Overflowing recycling bins outside cafeteria courtyard",
                "All three waste stations near the east exit are full and attracting pests after lunch hours.",
                "Cleanliness", "Student Innovation Hub - Courtyard", "Student Innovation Hub", "Courtyard",
                None, None, "low", "submitted", None, "Campus Sanitation & Custodial",
                _iso_ago(hours=5), _iso_ago(hours=5), 1,
            ),
            (
                "CF-2026-1005", "usr_stu_01",
                "AC thermostat unresponsive and vents rattling loudly",
                "The HVAC unit in Seminar Room 3B blows warm air continuously and makes a metallic vibration noise.",
                "Classroom infrastructure", "Engineering Block A - Seminar 3B", "Engineering Block A", "Seminar 3B",
                None, None, "medium", "resolved", "stf_04", "Facilities & Civil Maintenance",
                _iso_ago(days=6, hours=2), _iso_ago(days=4, hours=18), 1,
            ),
            (
                "CF-2026-1006", "usr_stu_02",
                "Water pipe leak under sink in Chemistry Lab 2",
                "Steady cold-water drip from the drain elbow has pooled onto the anti-static lab flooring near bench 6.",
                "Plumbing", "Science & Research Wing - Lab 202", "Science & Research Wing", "Lab 202",
                None, None, "critical", "in_progress", "stf_03", "Plumbing & Water Utilities",
                _iso_ago(days=1, hours=6), _iso_ago(hours=2), 1,
            ),
            (
                "CF-2026-1007", "usr_stu_02",
                "Fume hood airflow alarm sounding intermittently",
                "Digital velocity sensor on Fume Hood #4 drops below 80 fpm threshold and triggers an audible alarm.",
                "Laboratory equipment", "Science & Research Wing - Lab 205", "Science & Research Wing", "Lab 205",
                None, None, "high", "assigned", "stf_01", "Lab Engineering & Instrumentation",
                _iso_ago(days=2, hours=10), _iso_ago(hours=8), 1,
            ),
            (
                "CF-2026-1008", "usr_stu_02",
                "Hallway emergency exit light flickering on 2nd floor",
                "Battery backup indicator on the west stairwell exit sign is blinking red and dimming.",
                "Electrical", "North Hostel - 2nd Floor West", "North Hostel", "2nd Floor West",
                None, None, "high", "resolved", "stf_01", "Electrical & Power Systems",
                _iso_ago(days=8, hours=5), _iso_ago(days=7, hours=1), 1,
            ),
            (
                "CF-2026-1009", "usr_stu_02",
                "Water fountain pressure too low near Reading Room",
                "Chilled drinking water dispenser produces only a trickle; filter indicator light is orange.",
                "Plumbing", "Central Library - Ground Lobby", "Central Library", "Ground Lobby",
                None, None, "low", "resolved", "stf_03", "Plumbing & Water Utilities",
                _iso_ago(days=5, hours=9), _iso_ago(days=4, hours=3), 1,
            ),
            (
                "CF-2026-1010", "usr_stu_01",
                "Main auditorium stage microphone receiver static",
                "Wireless channel B drops signal during student council assemblies; antenna cable looks loose.",
                "Classroom infrastructure", "Main Auditorium - Control Booth", "Main Auditorium", "Control Booth",
                None, None, "medium", "resolved", "stf_02", "IT & Network Operations",
                _iso_ago(days=9, hours=4), _iso_ago(days=8, hours=2), 1,
            ),
            (
                "CF-2026-1011", "usr_stu_02",
                "Ethernet wall jacks disabled in Robotics Studio",
                "Ports 12 through 16 along the north workbench show no link light after yesterday's maintenance.",
                "Internet/Wi-Fi", "Student Innovation Hub - Studio 104", "Student Innovation Hub", "Studio 104",
                None, None, "medium", "acknowledged", None, "IT & Network Operations",
                _iso_ago(days=1, hours=2), _iso_ago(hours=12), 1,
            ),
            (
                "CF-2026-1012", "usr_stu_02",
                "Loose ceiling fan mounting in Engineering Block A Room 204",
                "The ceiling fan above row 2 wobbles noticeably at speed 3 and needs bracket tightening.",
                "Electrical", "Engineering Block A - Room 204", "Engineering Block A", "Room 204",
                None, None, "medium", "submitted", None, "Electrical & Power Systems",
                _iso_ago(hours=3), _iso_ago(hours=3), 1,
            ),
        ]
        conn.executemany(
            """
            INSERT INTO complaints (
                complaint_id, user_id, title, description, category, location, building, room,
                image_url, resolution_image_url, priority, status, assigned_staff_id, assigned_department,
                created_at, updated_at, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            complaints,
        )

        history_rows = [
            # CF-2026-1001
            ("his_01", "CF-2026-1001", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Complaint submitted via CampusFix portal.", 0, _iso_ago(days=2, hours=4)),
            ("his_02", "CF-2026-1001", "submitted", "acknowledged", "usr_adm_01", "Dr. Elena Vance", "admin", "Verified high impact on scheduled morning classes.", 0, _iso_ago(days=2, hours=1)),
            ("his_03", "CF-2026-1001", "acknowledged", "assigned", "usr_adm_01", "Dr. Elena Vance", "admin", "Assigned to Rajesh Kumar (Electrical & Power Systems).", 0, _iso_ago(days=1, hours=20)),
            ("his_04", "CF-2026-1001", "assigned", "in_progress", "usr_stf_01", "Rajesh Kumar", "staff", "Inspecting podium junction box and replacing faulty 16A MCB.", 0, _iso_ago(hours=3)),
            # CF-2026-1002
            ("his_05", "CF-2026-1002", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Complaint submitted via CampusFix portal.", 0, _iso_ago(days=1, hours=14)),
            ("his_06", "CF-2026-1002", "submitted", "acknowledged", "usr_adm_01", "Dr. Elena Vance", "admin", "Logged for wireless AP diagnostics.", 0, _iso_ago(days=1, hours=10)),
            ("his_07", "CF-2026-1002", "acknowledged", "assigned", "usr_adm_01", "Dr. Elena Vance", "admin", "Assigned to Sophia Chen (IT & Network Operations).", 0, _iso_ago(hours=6)),
            # CF-2026-1003
            ("his_08", "CF-2026-1003", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Complaint submitted via CampusFix portal.", 0, _iso_ago(hours=18)),
            ("his_09", "CF-2026-1003", "submitted", "acknowledged", "usr_adm_01", "Dr. Elena Vance", "admin", "Queued for carpentry hardware kit replacement.", 0, _iso_ago(hours=11)),
            # CF-2026-1004
            ("his_10", "CF-2026-1004", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Complaint submitted via CampusFix portal.", 0, _iso_ago(hours=5)),
            # CF-2026-1005
            ("his_11", "CF-2026-1005", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Complaint submitted via CampusFix portal.", 0, _iso_ago(days=6, hours=2)),
            ("his_12", "CF-2026-1005", "submitted", "assigned", "usr_adm_01", "Dr. Elena Vance", "admin", "Assigned to Priya Nair (Facilities & Civil Maintenance).", 0, _iso_ago(days=5, hours=20)),
            ("his_13", "CF-2026-1005", "assigned", "in_progress", "usr_stf_04", "Priya Nair", "staff", "Recalibrating smart thermostat and tightening duct damper.", 0, _iso_ago(days=5, hours=3)),
            ("his_14", "CF-2026-1005", "in_progress", "resolved", "usr_stf_04", "Priya Nair", "staff", "Replaced worn damper gasket and reset BACnet controller. Room holding 22°C quietly.", 0, _iso_ago(days=4, hours=18)),
            # CF-2026-1006
            ("his_15", "CF-2026-1006", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Reported urgent water leak in Chemistry Lab 2.", 0, _iso_ago(days=1, hours=6)),
            ("his_16", "CF-2026-1006", "submitted", "assigned", "usr_adm_01", "Dr. Elena Vance", "admin", "Escalated to Critical; dispatched Marcus Reed immediately.", 0, _iso_ago(days=1, hours=4)),
            ("his_17", "CF-2026-1006", "assigned", "in_progress", "usr_stf_03", "Marcus Reed", "staff", "Isolated valve and replacing corroded compression coupling.", 0, _iso_ago(hours=2)),
            # CF-2026-1007
            ("his_18", "CF-2026-1007", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Reported fume hood alarm.", 0, _iso_ago(days=2, hours=10)),
            ("his_19", "CF-2026-1007", "submitted", "assigned", "usr_adm_01", "Dr. Elena Vance", "admin", "Assigned to Rajesh Kumar for blower motor & sensor check.", 0, _iso_ago(hours=8)),
            # CF-2026-1008
            ("his_20", "CF-2026-1008", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Submitted emergency exit light fault.", 0, _iso_ago(days=8, hours=5)),
            ("his_21", "CF-2026-1008", "submitted", "resolved", "usr_stf_01", "Rajesh Kumar", "staff", "Installed new NiMH backup pack and verified 90-min test.", 0, _iso_ago(days=7, hours=1)),
            # CF-2026-1009
            ("his_22", "CF-2026-1009", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Submitted low water pressure report.", 0, _iso_ago(days=5, hours=9)),
            ("his_23", "CF-2026-1009", "submitted", "resolved", "usr_stf_03", "Marcus Reed", "staff", "Replaced sediment cartridge and flushed supply line.", 0, _iso_ago(days=4, hours=3)),
            # CF-2026-1010
            ("his_24", "CF-2026-1010", None, "submitted", "usr_stu_01", "Aarav Sharma", "student", "Submitted auditorium mic interference.", 0, _iso_ago(days=9, hours=4)),
            ("his_25", "CF-2026-1010", "submitted", "resolved", "usr_stf_02", "Sophia Chen", "staff", "Crimped new BNC RF connector and ran soundcheck.", 0, _iso_ago(days=8, hours=2)),
            # CF-2026-1011
            ("his_26", "CF-2026-1011", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Reported disabled Ethernet jacks.", 0, _iso_ago(days=1, hours=2)),
            ("his_27", "CF-2026-1011", "submitted", "acknowledged", "usr_adm_01", "Dr. Elena Vance", "admin", "Checking switch port VLAN mapping in IDF-2.", 0, _iso_ago(hours=12)),
            # CF-2026-1012
            ("his_28", "CF-2026-1012", None, "submitted", "usr_stu_02", "Maya Patel", "student", "Reported wobbling ceiling fan in Room 204.", 0, _iso_ago(hours=3)),
        ]
        conn.executemany(
            """
            INSERT INTO complaint_history (
                history_id, complaint_id, previous_status, new_status, updated_by,
                updated_by_name, updated_by_role, notes, is_internal, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            history_rows,
        )

        notifications = [
            ("ntf_01", "usr_stu_01", "CF-2026-1001", "Repair work started", "Rajesh Kumar started work on CF-2026-1001 (Overhead projector flickering & power tripping).", 0, _iso_ago(hours=3)),
            ("ntf_02", "usr_stu_01", "CF-2026-1002", "Staff assigned", "Sophia Chen has been assigned to investigate your Wi-Fi dead zone report (CF-2026-1002).", 0, _iso_ago(hours=6)),
            ("ntf_03", "usr_stu_01", "CF-2026-1003", "Complaint acknowledged", "Dr. Elena Vance acknowledged CF-2026-1003 and queued it for Carpentry & Fixtures.", 1, _iso_ago(hours=11)),
            ("ntf_04", "usr_stu_01", "CF-2026-1005", "Issue resolved", "CF-2026-1005 (AC thermostat unresponsive) has been marked Resolved by Priya Nair.", 1, _iso_ago(days=4, hours=18)),
            ("ntf_05", "usr_stf_01", "CF-2026-1007", "New task assigned", "You have been assigned CF-2026-1007 (Fume hood airflow alarm) in Science & Research Wing.", 0, _iso_ago(hours=8)),
            ("ntf_06", "usr_stf_02", "CF-2026-1002", "New task assigned", "You have been assigned CF-2026-1002 (Campus Wi-Fi dead zone) in Central Library.", 0, _iso_ago(hours=6)),
        ]
        conn.executemany(
            """
            INSERT INTO notifications (notification_id, user_id, complaint_id, title, message, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            notifications,
        )


def generate_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(5)}"


def generate_complaint_id(conn: DatabaseConnection) -> str:
    year = datetime.now(timezone.utc).year
    if settings.DATABASE_URL:
        conn.execute("SELECT pg_advisory_xact_lock(?)", (726153921,))
    row = conn.execute(
        "SELECT COUNT(*) AS complaint_count FROM complaints WHERE complaint_id LIKE ?",
        (f"CF-{year}-%",),
    ).fetchone()
    seq = 1001 + int(row["complaint_count"] if row else 0)
    candidate = f"CF-{year}-{seq}"
    while conn.execute("SELECT 1 FROM complaints WHERE complaint_id = ?", (candidate,)).fetchone():
        seq += 1
        candidate = f"CF-{year}-{seq}"
    return candidate


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
