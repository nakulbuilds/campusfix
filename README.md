# CampusFix — Intelligent Campus Management & Problem Resolution Platform

> **"A Better Campus Starts With a Better Connection."**

CampusFix is a full-stack SaaS platform connecting **Students**, **Campus Administrators**, and **Maintenance Staff** to report, triage, assign, track, and analyze campus infrastructure issues with transparency.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Framer Motion, Recharts.
- **Backend (`backend/`)**: Python FastAPI REST API with HMAC-SHA256 JWT authentication, `scrypt` password hashing, strict server-side Role-Based Access Control (RBAC), sliding-window rate limiting, magic-byte image upload validation, and SQLite persistence in Demo Mode.
- **Production Database Rules (`firestore.rules`)**: Least-privilege Cloud Firestore security rules for `users`, `complaints`, `complaint_history`, `notifications`, and `staff`, paired with `backend/app/services/firebase_service.py` for Firebase Admin verification when `DEMO_MODE=false`.
- **Signature Feature — Campus Pulse**: Live operational dashboard tracking total reported issues, issues being resolved, resolved issues, open high-priority tickets, mean resolution time, and recurring campus hotspots.
- **Campus Intelligence**:
  - *Smart Categorization*: Analyzes issue title & description to suggest category and priority (`Rule-Based Local NLP Engine` by default, or external AI when `GEMINI_API_KEY` is configured).
  - *Duplicate Issue Detection*: Flags similar open complaints by building, room, category, and text similarity without blocking legitimate reports.
  - *Campus Insights*: Separates verified database metrics from rule-based analytical insights.

---

## Demo Login Credentials (Demo Mode)

When Firebase credentials are not configured, CampusFix automatically boots in **Demo Mode** with realistic sample data stored locally in `backend/campusfix_demo.db`.

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Student** | Aarav Sharma | `aarav.sharma@campusfix.edu` | `Student@123` |
| **Student (Isolation Test)** | Maya Patel | `maya.patel@campusfix.edu` | `Student@123` |
| **Administrator** | Dr. Elena Vance | `admin@campusfix.edu` | `Admin@123` |
| **Maintenance Staff** | Rajesh Kumar | `rajesh.electrical@campusfix.edu` | `Staff@123` |
| **Maintenance Staff** | Sophia Chen | `sophia.it@campusfix.edu` | `Staff@123` |

---

## Quick Start (Local Development)

### 1. Start the Backend API (FastAPI)

```powershell
cd backend
.\venv\Scripts\uvicorn app.main:app --reload --port 8000
```

If setting up from a fresh clone:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\pip install -r requirements.txt
.\venv\Scripts\uvicorn app.main:app --reload --port 8000
```

API docs are available at `http://127.0.0.1:8000/docs`.

### 2. Start the Frontend (Vite + React)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/uploads` requests directly to `http://127.0.0.1:8000`.

### 3. Run Automated Tests & Build Checks

```powershell
# Backend API & RBAC test suite
.\backend\venv\Scripts\pytest backend\tests\test_api.py -v

# Frontend TypeScript & production bundle check
cd frontend
npm run build
```

---

## Production Firebase Configuration

1. Copy `backend/.env.example` to `backend/.env` and set:
   - `DEMO_MODE=false`
   - `FIREBASE_PROJECT_ID`, `FIREBASE_CREDENTIALS_PATH`, `FIREBASE_STORAGE_BUCKET`
   - A strong random `JWT_SECRET`
2. Deploy `firestore.rules` to your Firebase project (`firebase deploy --only firestore:rules`).
3. Configure `frontend/.env` from `frontend/.env.example` with non-secret Firebase web identifiers and your deployed `VITE_API_BASE_URL`.

---

## Completed & Scope Notes

- **Completed**: Landing page with live Campus Pulse preview, Login/Register with demo role switcher, Student 4-step issue reporter with drag-and-drop validated photo upload, Smart Categorization, Duplicate Issue Detection, 5-stage visual Complaint Tracker, Admin Command Center with Recharts analytics, staff assignment, internal notes, CSV export, Staff Workspace with resolution photo proof, Notification Center, server-side RBAC, rate limiting, and `firestore.rules`.
- **Demo Mode vs. Production Firebase**: Demo Mode runs out-of-the-box using local SQLite + local `backend/uploads/` storage. The Vercel demo backend uses `/tmp` for SQLite and uploads; Vercel temporary storage can be reset and is not durable across instances, so use persistent database and file storage before production use. Production Firebase Admin adapter (`firebase_service.py`) and `firestore.rules` are included, while full Firestore CRUD migration from SQLite requires installing `firebase-admin` and supplying service-account credentials in `.env`.
- **AI Categorization**: Runs via the transparent local Rule-Based NLP Engine unless an external `GEMINI_API_KEY` is supplied.
