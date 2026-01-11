# Digital Surveyor AI - Quick Start Guide

## 🚀 Running the Application

### Prerequisites
- Python 3.10+
- PostgreSQL 14+
- Node.js 18+
- Redis (for Celery workers)

### 1. Database Setup

```bash
# Create PostgreSQL database
createdb digital_surveyor

# Set up environment
cd server
cp .env.example .env
# Edit .env with your database credentials
```

### 2. Install Dependencies

```bash
# Server
cd server
pip install -r requirements.txt

# Client
cd ../client
npm install

# Worker (optional, for AI processing)
cd ../worker
pip install -r requirements.txt
```

### 3. Initialize Database

```bash
cd server

# Option 1: Auto-create tables (development only)
# Uncomment await init_db() in main.py

# Option 2: Use Alembic (recommended)
alembic init alembic
alembic revision --autogenerate -m "Initial schema"
alembic upgrade head
```

### 4. Start Services

**Terminal 1 - Backend:**
```bash
cd server
python main.py
# API runs at http://localhost:8000
# Docs at http://localhost:8000/api/docs
```

**Terminal 2 - Frontend:**
```bash
cd client
npm run dev -- --host
# Runs at http://localhost:5173
```

**Terminal 3 - Worker (optional):**
```bash
cd worker
celery -A celery_worker worker --loglevel=info
```

## 📡 API Endpoints

### Authentication
- `POST /api/auth/validate-token` - Validate claim access token
  ```json
  {"token": "demo-token-12345"}
  ```

### Claims
- `POST /api/claim/update-triage` - Save wizard answers
- `POST /api/upload/media` - Upload photos/videos/documents

### Health
- `GET /` - Service status
- `GET /api/health` - Detailed health check

## 🔒 Security Features

1. **Rate Limiting**: 100 requests/minute per IP
2. **File Upload Security**: 
   - Blocked executables (.exe, .sh, .bat, etc.)
   - Allowed: images, videos, PDFs
   - File size limits configurable in FastAPI

3. **CORS Protection**: Whitelisted origins only

## 🧪 Testing the API

### Using cURL

```bash
# Validate token
curl -X POST http://localhost:8000/api/auth/validate-token \
  -H "Content-Type: application/json" \
  -d '{"token": "demo-token-12345"}'

# Upload media
curl -X POST http://localhost:8000/api/upload/media \
  -F "claim_id=550e8400-e29b-41d4-a716-446655440000" \
  -F "media_type=image_wide" \
  -F "file=@/path/to/image.jpg"
```

### Using Swagger UI
Navigate to: `http://localhost:8000/api/docs`

## 🗄️ Database Schema

See `server/models.py` for complete schema.

**Main Tables:**
- `claims` - Insurance claims
- `claim_items` - Detected damage items
- `claim_media` - Uploaded files with AI tags

## 📁 Project Structure

```
DigitalSurveyor/
├── client/              # React PWA
├── server/              # FastAPI
│   ├── routers/         # API endpoints
│   │   └── claims.py
│   ├── models.py        # Database models
│   ├── schemas.py       # Pydantic validation
│   ├── database.py      # DB connection
│   ├── main.py          # App entry point
│   └── uploads/         # File storage
└── worker/              # Celery AI tasks
```

## 🐛 Troubleshooting

**Database connection errors:**
- Check PostgreSQL is running: `pg_isready`
- Verify DATABASE_URL in .env

**CORS errors:**
- Add your frontend URL to CORS origins in main.py

**Rate limit exceeded:**
- Adjust limits in main.py: `Limiter(default_limits=["100/minute"])`

## 📚 Documentation
- API Docs: http://localhost:8000/api/docs
- ReDoc: http://localhost:8000/api/redoc
