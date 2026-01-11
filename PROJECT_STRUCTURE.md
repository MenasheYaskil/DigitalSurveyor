# Digital Surveyor AI - Project Structure

## A. Project Overview
**Digital Surveyor** is an AI-powered insurance claim processing system. It allows policyholders to report water damage via a mobile-first wizard, automates damage assessment using computer vision, and provides a real-time dashboard for claims adjusters.

### Tech Stack
- **Backend**: Python (FastAPI), SQLAlchemy (Async), PostgreSQL (via Docker), Pydantic, OpenCV (Image Processing).
- **Frontend**: React (Vite), TypeScript, TailwindCSS, Lucide Icons, Framer Motion, Zustand (State Management).
- **AI/ML**: Computer Vision for damage detection (mocked/integrated in `vision_engine`) and perspective correction (`image_ops`).
- **DevOps**: Docker, Docker Compose, Github Actions (planned).

---

## B. Directory Hierarchy

```
DigitalSurveyor/
├── client/                     # Frontend Application (React)
│   ├── src/
│   │   ├── api/                # API Clients (mock/real)
│   │   ├── components/
│   │   │   ├── ui/             # Reusable UI components (Camera, Buttons)
│   │   │   └── wizard/         # Claims Wizard Logic (Step-by-step flow)
│   │   ├── pages/              # Main Page Views (Dashboard)
│   │   ├── stores/             # Global State (Zustand)
│   │   ├── App.tsx             # Main Router & Auth Logic
│   │   └── main.tsx            # Entry Point
│   └── vite.config.ts          # Build Configuration
├── server/                     # Backend API (FastAPI)
│   ├── alembic/                # Database Migrations
│   ├── routers/                # API Endpoints
│   ├── services/               # Business Logic & AI
│   ├── uploads/                # Static Media Storage (Organized by Claim ID)
│   ├── utils/                  # Utility Functions
│   │   ├── image_ops.py        # OpenCV Image Processing
│   │   └── storage.py          # File System Helpers
│   ├── cleanup_uploads.py      # Maintenance Script for orphaned files
│   ├── database.py             # DB Connection (Async)
│   ├── main.py                 # Application Entry Point
│   ├── models.py               # SQLAlchemy Tables
│   ├── schemas.py              # Pydantic Validation Models
│   └── requirements.txt        # Python Dependencies
├── worker/                     # Background Workers (Celery/Redis - optional)
├── docker-compose.yml          # Container Orchestration
└── README.md                   # Project Documentation
```

---

## C. Backend Architecture (Python)

### Entry Point
- **`main.py`**: Initializes FastAPI, configures Middleware (CORS, Rate Limiting), Mounts Static Files (`/uploads`), and includes Routers.

### Routers (`server/routers/`)
- **`claims.py`**:
    - `POST /api/auth/create-access-link`: Generates magic links with token.
    - `POST /api/auth/validate-token`: Validates access tokens.
    - `POST /api/upload/media`: Handles file uploads (Images, Videos, PDFs) with extension preservation and `claim_info.json` updates.
    - `POST /api/claim/update-triage`: Saves wizard questionnaire data and creates claim directory.
    - `GET /api/claims`: Lists claims for the dashboard.
    - `DELETE /api/claims/{id}`: Deletes claim record and associated files.

### Data Models (`server/models.py`)
- **`Claim`**: Core entity (Policyholder info, Status, Token).
- **`ClaimItem`**: Damaged items detected by AI (Area, Cost, Material).
- **`ClaimMedia`**: Associated photos/videos/docs.

### Pydantic Schemas (`server/schemas.py`)
- **`ClaimInit`**: Payload for initializing the wizard.
- **`MediaUpload`**: Metadata for uploaded files.
- **`TriageUpdate`**: Wizard questionnaire answers.
- **`ClaimsListResponse`**: Full claim data for the dashboard.

### Core Services (`server/services/`)
- **`DamageAnalyzer`** (`vision_engine.py`): Mock/Real Computer Vision logic to detect damage area.
- **`PricingService`** (`pricing.py`): Calculates repair costs based on detected area and material.

### Utilities (`server/utils/`)
- **`image_ops.py`**: Provides `process_wide_image` for grayscale/contour analysis of damage photos.

---

## D. Frontend Architecture (React)

### Core Logic
- **`App.tsx`**:
    - **Token-Only Auth**: checks URL for `?t=[TOKEN]`.
    - **Routing**: Routes to `/wizard` (User) or `/admin` (Adjuster).
    - **Security**: Redirects to Error screen if token is invalid/missing.

### State Management (`client/src/stores/claimStore.ts`)
- **`useClaimStore`**: Manages the entire session state.
- **Persistence**: Persists `claimData` and `currentStep` to `localStorage` but notably **excludes** `mediaFiles` (File objects) to ensure security and proper upload handling.

### Main Components
- **`Wizard.tsx`** (`client/src/components/wizard/`):
    - Orchestrates the multi-step user flow (Welcome -> Triage -> Camera -> Summary).
    - **Smart Logic**: Preserves original filenames for document uploads (e.g. `.pdf`) while generating structured names for camera captures (`capture-{ts}.jpg`).
- **`Dashboard.tsx`** (`client/src/pages/`):
    - **Role**: Admin/Adjuster View (Enterprise Design).
    - **Features**: 
        - Sortable Claims Table (Draft, Submitted, etc.).
        - KPI Cards for high-level metrics.
        - **Detailed Claim Modal**: Side-drawer with full triage data and media gallery.
        - **PDF Handling**: Built-in iframe viewer for documents.

---

## E. Data Flow: New Claim Creation

1.  **Generation**:
    - System/Admin calls `POST /api/auth/create-access-link`.
    - Server creates a `Claim` record (Status: DRAFT) and generates a unique UUID `token`.
    - **Output**: `http://.../wizard?t=[TOKEN]`.

2.  **Access**:
    - User clicks the link.
    - `App.tsx` extracts `t` param and calls `POST /api/auth/validate-token`.
    - Server validates token and returns `ClaimInit` (Name, Address, Claim ID).

3.  **Submission**:
    - User completes Triage (saved via `update-triage`).
    - Server creates directory `uploads/{claim_id}` and `claim_info.json`.
    - User captures photos/uploads docs (uploaded via `upload/media`).
    - **File Persistence**: Backend saves files with original extensions (`document.pdf`, `video.mp4`) and updates `claim_info.json`.
    - **AI Trigger**: Uploading a "Wide Shot" triggers `perform_ai_analysis` background task.

4.  **Review**:
    - Adjuster views the claim on `Dashboard`.
    - Adjuster opens "View Details" to see PDF contracts, videos, and AI estimates.
    - Adjuster approves/rejects claim.
