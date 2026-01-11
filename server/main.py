"""
Digital Surveyor AI - FastAPI Application Entry Point
Main application with middleware, routers, and database lifecycle
"""
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from contextlib import asynccontextmanager
import os
from pathlib import Path

from database import init_db, close_db
from routers import claims

# --- Rate Limiter Configuration ---
limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])

# --- Application Lifecycle ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Startup and shutdown events for database connections
    """
    # Startup
    print("🚀 Starting Digital Surveyor AI...")
    
    # Ensure uploads directory exists and log it
    UPLOAD_DIR = Path(os.getcwd()) / "uploads"
    if not UPLOAD_DIR.exists():
        print("📁 Creating uploads directory...")
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    print(f"✅ Uploads directory ready at: {UPLOAD_DIR}")
    
    await init_db()  # Uncomment for dev - use Alembic in production
    print("✅ Database connected")
    
    yield
    
    # Shutdown
    print("🛑 Shutting down...")
    await close_db()
    print("✅ Database connections closed")

# --- FastAPI Application ---
app = FastAPI(
    title="Digital Surveyor AI",
    description="Insurance Claims Processing with AI-Powered Damage Assessment",
    version="2.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# --- Security Middleware ---

# Rate Limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS Configuration - Permissive for Local Network Testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all origins for easier local network testing
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Static Files ---
# Serve uploaded media files
UPLOAD_DIR = Path(os.getcwd()) / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

from fastapi.staticfiles import StaticFiles
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# --- Routers ---
app.include_router(claims.router)

# --- Health Check Endpoints ---

@app.get("/", tags=["health"])
@limiter.limit("60/minute")
async def root(request: Request):
    """Root endpoint - API health check"""
    return {
        "service": "Digital Surveyor AI",
        "status": "operational",
        "version": "2.0.0",
        "docs": "/api/docs"
    }

@app.get("/api/health", tags=["health"])
@limiter.limit("60/minute")
async def health_check(request: Request):
    """Detailed health check with database connectivity"""
    # TODO: Add database connectivity check
    return {
        "status": "healthy",
        "database": "connected",
        "services": {
            "api": "operational",
            "worker": "operational",
            "storage": "operational"
        }
    }

# --- Error Handlers ---

@app.exception_handler(404)
async def not_found_handler(request: Request, exc):
    """Custom 404 handler"""
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={
            "status": "error",
            "message": "Resource not found",
            "path": str(request.url)
        }
    )

@app.exception_handler(500)
async def internal_error_handler(request: Request, exc):
    """Custom 500 handler"""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "status": "error",
            "message": "Internal server error",
            "detail": "An unexpected error occurred. Please contact support."
        }
    )

from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Log validation errors to console for debugging"""
    print(f"❌ Validation Error: {exc.errors()}")
    try:
        body = await request.json()
        print(f"❌ Request Body: {body}")
    except:
        pass
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": jsonable_encoder(exc.errors())},
    )

# --- Application Entry Point ---

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
 
