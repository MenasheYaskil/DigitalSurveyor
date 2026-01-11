# Digital Surveyor AI - Monorepo Structure

## Project Overview
High-performance insurance claims processing system with AI-powered damage assessment.

## Architecture

```
DigitalSurveyor/
├── client/                 # React PWA (Vite + TypeScript)
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/                 # FastAPI Backend
│   ├── routers/           # API endpoints
│   ├── models.py          # SQLAlchemy models
│   ├── database.py        # DB connection & session management
│   ├── alembic/           # Database migrations
│   ├── requirements.txt
│   └── main.py
│
└── worker/                # Celery AI Worker
    ├── celery_worker.py
    ├── tasks/             # AI processing tasks
    └── requirements.txt
```

## Database Schema (PostgreSQL)

### Tables

**claims**
- Core insurance claim records
- Auto-incrementing external_id for client reference
- Status tracking (draft → analyzing → approved/flagged → paid)
- AI-calculated risk scores

**claim_items**
- Individual damaged components detected by AI
- Material classification and area measurements
- Automated cost estimation
- Ancillary damage flags

**claim_media**
- Photos, videos, and documents
- JSONB metadata (GPS, timestamps, device info)
- AI-generated tags for object detection

## Tech Stack

**Backend:**
- FastAPI (async Python web framework)
- PostgreSQL + asyncpg (async database)
- SQLAlchemy 2.0 (async ORM)
- Alembic (migrations)

**Worker:**
- Celery (distributed task queue)
- Redis (message broker)
- OpenCV + AI libraries (damage analysis)

**Frontend:**
- React with TypeScript
- Vite (lightning-fast dev server)
- PWA capabilities

## 🚀 Quick Start (Local Network)

To start the entire system and make it reachable from any device (phone/tablet) on your wifi:

1. Double-click `DEV_START.bat` in the root folder.
2. It will detect your IP (e.g., `172.20.10.2`).
3. Open `http://[YOUR_IP]:3000/admin` on your computer to view the Dashboard.
4. Scan or click the test links in the Dashboard to open the Wizard on your mobile device.

---

## Setup Instructions

### 1. Database Setup
```bash
# Create PostgreSQL database
createdb digital_surveyor

# Copy environment file
cd server
cp .env.example .env
# Edit .env with your database credentials

# Install dependencies
pip install -r requirements.txt

# Initialize Alembic
alembic init alembic

# Create initial migration
alembic revision --autogenerate -m "Initial schema"

# Apply migrations
alembic upgrade head
```

### 2. Start Backend Server
```bash
cd server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
מפ
### 3. Start Celery Worker
```bash
cd worker
celery -A celery_worker worker --loglevel=info
```

### 4. Start Frontend
```bash
cd client
npm install
npm run dev
```

## Environment Variables

See `server/.env.example` for required configuration:
- `DATABASE_URL`: PostgreSQL connection string
- `CELERY_BROKER_URL`: Redis URL for Celery
- `AWS_*`: S3 credentials for media storage

## Migration Commands

```bash
# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback one version
alembic downgrade -1

# View migration history
alembic history
```

## API Endpoints (Planned)

- `POST /api/claims/init` - Create new claim
- `GET /api/claims/{id}` - Retrieve claim details
- `POST /api/claims/{id}/media` - Upload media files
- `GET /api/claims` - List all claims (admin)
- `PUT /api/claims/{id}/status` - Update claim status
