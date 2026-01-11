"""
Claims API Router - Core Business Logic
Digital Surveyor AI
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func
from sqlalchemy.orm import selectinload
from typing import List, Optional
import uuid
import os
import shutil
from pathlib import Path
from datetime import datetime
import socket

from database import get_db, AsyncSessionLocal
from models import Claim, ClaimMedia, ClaimItem, ClaimStatus, MediaType, ItemType
from schemas import (
    TokenValidateRequest, ClaimInit, TriageUpdate, MediaUpload,
    MediaUploadResponse, SuccessResponse, ErrorResponse, 
    ClaimsListResponse, ClaimDetailResponse, ClaimStatusUpdate,
    AccessLinkResponse, AccessLinkRequest
)
from services.vision_engine import DamageAnalyzer
from services.pricing import PricingService

router = APIRouter(prefix="/api")

def get_local_ip():
    """Detect the local IP address of the server on the network"""
    # Prefer PUBLIC_API_URL if set
    public_api = os.getenv("PUBLIC_API_URL")
    if public_api:
        from urllib.parse import urlparse
        return urlparse(public_api).hostname
        
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "localhost"

@router.post("/auth/create-access-link", response_model=AccessLinkResponse, tags=["Claims API"])
async def create_access_link(
    request: AccessLinkRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Generate a new magic link and corresponding claim record.
    Allows injecting custom policy holder name, address, and external reference.
    """
    # 1. Prepare claim data
    token = str(uuid.uuid4())
    ext_id = request.external_id or f"CLM-{str(uuid.uuid4())[:8].upper()}"
    
    new_claim = Claim(
        id=uuid.uuid4(),
        external_id=ext_id,
        token=token,
        policy_holder_name=request.policy_holder_name,
        property_address=request.property_address,
        deductible_amount=request.deductible_amount,
        status=ClaimStatus.DRAFT
    )
    
    db.add(new_claim)
    await db.commit()
    await db.refresh(new_claim)
    
    # 2. Use PUBLIC_APP_URL from environment
    base_url = os.getenv("PUBLIC_APP_URL", f"http://{get_local_ip()}:3000")
    access_link = f"{base_url}/wizard?t={token}"
    
    return AccessLinkResponse(
        access_link=access_link,
        claim_id=str(new_claim.id),
        external_id=new_claim.external_id,
        policy_holder_name=new_claim.policy_holder_name,
        property_address=new_claim.property_address,
        deductible_amount=new_claim.deductible_amount,
        status=new_claim.status.value
    )

# --- Standard App Endpoints ---

# File upload configuration
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".webm", ".pdf"}
FORBIDDEN_EXTENSIONS = {".exe", ".sh", ".bat", ".cmd", ".app", ".dmg", ".deb", ".rpm"}

# Mock token database (replace with real DB lookup)
MOCK_TOKENS = {
    "demo-token-12345": {
        "claim_id": "550e8400-e29b-41d4-a716-446655440000",
        "external_id": "CLM-2024-001234",
        "policy_holder_name": "David Cohen",
        "property_address": "123 Rothschild Blvd, Tel Aviv",
        "deductible_amount": 5000.00
    }
}


@router.post("/auth/validate-token", response_model=ClaimInit, tags=["Claims API"])
async def validate_token_post(
    request: TokenValidateRequest,
    db: AsyncSession = Depends(get_db)
):
    """Validate a claim access token (POST version)"""
    return await _perform_token_validation(request.token, db)

@router.get("/auth/validate-token", response_model=ClaimInit, tags=["Claims API"])
async def validate_token_get(
    t: str,
    db: AsyncSession = Depends(get_db)
):
    """Validate a claim access token (GET version for links)"""
    return await _perform_token_validation(t, db)

async def _perform_token_validation(token: str, db: AsyncSession):
    print(f"DEBUG: Validating token: {token}")
    
    # 1. Try to find claim by token (highest security)
    # Token column is string, so direct comparison is safe
    result = await db.execute(
        select(Claim).where(Claim.token == token)
    )
    claim = result.scalar_one_or_none()
    
    if claim:
        print(f"DEBUG: Found claim by token column: {claim.id}")
    
    # 2. Try to find by external_id (User requested specific comparison)
    if not claim:
        print(f"DEBUG: Searching by external_id: {token}")
        result = await db.execute(
            select(Claim).where(Claim.external_id == token)
        )
        claim = result.scalar_one_or_none()
        if claim:
            print(f"DEBUG: Found claim by external_id: {claim.id}")

    # 3. Fallback to ID for old links or direct UUID access
    if not claim:
        try:
            claim_uuid = uuid.UUID(token)
            print(f"DEBUG: Searching by UUID: {claim_uuid}")
            result = await db.execute(
                select(Claim).where(Claim.id == claim_uuid)
            )
            claim = result.scalar_one_or_none()
            if claim:
                print(f"DEBUG: Found claim by UUID: {claim.id}")
        except ValueError:
            print(f"DEBUG: Token is not a valid UUID, skipping UUID search")
            pass

    if not claim:
        raise HTTPException(status_code=404, detail="Invalid or expired token")
    
    return ClaimInit(
        claim_id=str(claim.id),
        external_id=claim.external_id,
        policy_holder_name=claim.policy_holder_name,
        property_address=claim.property_address,
        deductible_amount=claim.deductible_amount,
        status=claim.status.value
    )


@router.post("/claim/update-triage", response_model=SuccessResponse, tags=["Claims API"])
async def update_triage_data(
    triage: TriageUpdate,
    db: AsyncSession = Depends(get_db)
):
    """
    Save wizard answers to claim metadata (JSONB column)
    
    This endpoint is called as the user progresses through the wizard steps.
    Data is stored in a flexible JSONB column for easy schema evolution.
    """
    try:
        claim_uuid = uuid.UUID(triage.claim_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid claim ID format")
    
    # Build metadata object from wizard answers
    wizard_data = {
        "water_status": triage.water_status,
        "occupancy": triage.occupancy,
        "ownership": triage.ownership,
        "renovation": triage.renovation,
        "technical_source": triage.technical_source,
        "neighbor_info": triage.neighbor_info,
        "incident_date": triage.incident_date,
        "agreed_to_terms": triage.agreed_to_terms,
        "updated_at": datetime.utcnow().isoformat()
    }
    
    # TODO: Real implementation - update claim metadata
    # For now, we'll create a ClaimMedia record with metadata type to store wizard data
    # In production, you might want a separate wizard_data JSONB column in Claim table
    
    # Verify claim exists
    result = await db.execute(
        select(Claim).where(Claim.id == claim_uuid)
    )
    claim = result.scalar_one_or_none()
    
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    
    # Create claim directory if it doesn't exist
    claim_upload_dir = UPLOAD_DIR / str(claim_uuid)
    claim_upload_dir.mkdir(exist_ok=True, parents=True)
    
    # Save complete claim information to JSON file
    import json
    claim_info = {
        "claim_id": str(claim.id),
        "external_id": claim.external_id,
        "token": claim.token,
        "policy_holder_name": claim.policy_holder_name,
        "property_address": claim.property_address,
        "deductible_amount": float(claim.deductible_amount),
        "status": claim.status.value,
        "created_at": claim.created_at.isoformat() if claim.created_at else None,
        "triage_data": wizard_data
    }
    
    # Write to claim_info.json
    info_file_path = claim_upload_dir / "claim_info.json"
    with open(info_file_path, 'w', encoding='utf-8') as f:
        json.dump(claim_info, f, ensure_ascii=False, indent=2)
    
    print(f"✅ Saved claim info to: {info_file_path}")
    
    # For now, store wizard data in a metadata record
    # You could also add a wizard_data JSONB column to Claim model
    metadata_record = ClaimMedia(
        id=uuid.uuid4(),
        claim_id=claim_uuid,
        file_url="",  # No file, just metadata
        media_type=MediaType.DOCUMENT,  # Using document type for metadata
        media_metadata=wizard_data,
        ai_tags={}
    )
    
    db.add(metadata_record)
    await db.commit()
    
    return SuccessResponse(
        message="Triage data saved successfully",
        data={"claim_id": str(claim_uuid)}
    )


@router.post("/upload/media", response_model=MediaUploadResponse, tags=["Claims API"])
async def upload_media(
    claim_id: str = Form(...),
    media_type: str = Form(...),
    file: UploadFile = File(...),
    media_metadata: Optional[str] = Form("{}"),  # JSON string
    background_tasks: BackgroundTasks = BackgroundTasks(),
    db: AsyncSession = Depends(get_db)
):
    print(f"Incoming upload request: {file.filename}, Size: {file.size if hasattr(file, 'size') else 'Unknown'}")
    """
    Upload media file with security validation
    
    Security checks:
    1. File extension validation (allow images, videos, PDFs)
    2. Reject dangerous executables
    3. File size limits (implemented in FastAPI config)
    4. Virus scanning (TODO: integrate ClamAV)
    
    Triggers:
    - If media_type is 'image_wide', trigger Celery AI analysis task
    """
    # Validate claim ID
    try:
        claim_uuid = uuid.UUID(claim_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid claim ID format")
        
    # Verify Claim Exists
    result = await db.execute(select(Claim).where(Claim.id == claim_uuid))
    claim = result.scalar_one_or_none()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    
    # Security Check 1: Validate file extension
    file_ext = Path(file.filename or "").suffix.lower()
    
    if file_ext in FORBIDDEN_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type {file_ext} is not allowed for security reasons"
        )
    
    if file_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type {file_ext} is not supported. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )
    
    # Verify claim exists
    result = await db.execute(
        select(Claim).where(Claim.id == claim_uuid)
    )
    claim = result.scalar_one_or_none()
    
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    
    # Create claim-specific upload directory
    claim_upload_dir = UPLOAD_DIR / str(claim_uuid)
    claim_upload_dir.mkdir(exist_ok=True)
    
    # Map media type to base filename, preserve original extension
    base_filename_map = {
        "video": "video",
        "image_wide": "image_wide",
        "image_close": "image_close",
        "document": "document"
    }
    
    # Get base name and use original extension
    base_name = base_filename_map.get(media_type.lower(), media_type.lower())
    safe_filename = f"{base_name}{file_ext}"
    file_path = claim_upload_dir / safe_filename
    
    # Save file to disk
    try:
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"File upload failed: {str(e)}")
    finally:
        file.file.close()
    
    # Trigger image processing for wide images
    if media_type.lower() == "image_wide":
        try:
            from utils.image_ops import process_wide_image
            processed_path = claim_upload_dir / "processed_wide.jpg"
            process_wide_image(str(file_path), str(processed_path))
        except Exception as e:
            print(f"⚠️ Image processing failed: {e}")
    
    # Generate web-accessible URL
    file_url = f"/uploads/{claim_uuid}/{safe_filename}"
    
    # Parse metadata JSON
    import json
    try:
        metadata_dict = json.loads(media_metadata) if media_metadata else {}
    except json.JSONDecodeError:
        metadata_dict = {}
    
    # Create database record
    media_record = ClaimMedia(
        id=uuid.uuid4(),
        claim_id=claim_uuid,
        file_url=file_url,
        media_type=MediaType(media_type.upper()),
        media_metadata=metadata_dict,
        ai_tags={}
    )
    
    db.add(media_record)
    await db.commit()
    await db.refresh(media_record)
    
    # Update claim_info.json with media list
    import json
    info_file_path = claim_upload_dir / "claim_info.json"
    try:
        # Read existing claim info
        if info_file_path.exists():
            with open(info_file_path, 'r', encoding='utf-8') as f:
                claim_info = json.load(f)
        else:
            # Create basic info if file doesn't exist
            claim_info = {
                "claim_id": str(claim_uuid),
                "external_id": claim.external_id,
                "token": claim.token,
                "policy_holder_name": claim.policy_holder_name,
                "property_address": claim.property_address,
                "deductible_amount": float(claim.deductible_amount),
                "status": claim.status.value,
                "created_at": claim.created_at.isoformat() if claim.created_at else None,
            }
        
        # Add/update media list
        if "media_files" not in claim_info:
            claim_info["media_files"] = []
        
        claim_info["media_files"].append({
            "media_id": str(media_record.id),
            "type": media_type.upper(),
            "filename": safe_filename,
            "url": file_url,
            "uploaded_at": datetime.utcnow().isoformat(),
            "metadata": metadata_dict
        })
        
        # Write updated info
        with open(info_file_path, 'w', encoding='utf-8') as f:
            json.dump(claim_info, f, ensure_ascii=False, indent=2)
        
        print(f"✅ Updated claim info with new media: {safe_filename}")
    except Exception as e:
        print(f"⚠️ Failed to update claim_info.json: {e}")
    
    # Trigger AI analysis if it's a wide image
    celery_task_id = "ai-task-" + str(uuid.uuid4())[:8]
    if media_type == "IMAGE_WIDE":
        background_tasks.add_task(
            perform_ai_analysis, 
            str(claim_uuid), 
            file_url,
            str(media_record.id)
        )
    
    return MediaUploadResponse(
        media_id=str(media_record.id),
        file_url=file_url,
        media_type=MediaType(media_type.upper()),
        status="uploaded",
        celery_task_id=celery_task_id
    )

async def perform_ai_analysis(claim_id: str, image_url: str, media_id: str):
    """Background task for AI damage assessment"""
    async with AsyncSessionLocal() as db:
        try:
            # Prepare paths
            # Remove leading slash for local os.path join
            local_path = image_url.lstrip("/")
            
            # 1. RUN VISION ENGINE
            # We skip the close_up for now as the analyze method takes two
            result = DamageAnalyzer.analyze("", local_path)
            
            # 2. UPDATE MEDIA RECORD
            media_query = select(ClaimMedia).where(ClaimMedia.id == uuid.UUID(media_id))
            media_res = await db.execute(media_query)
            media = media_res.scalar_one_or_none()
            
            if not media:
                print(f"Media {media_id} not found for AI task")
                return

            media.processed_url = result["processed_image_url"]
            media.ai_tags = {"confidence": result["confidence"], "ai_run": True}
            
            # 3. CALCULATE PRICING
            area = result["damage_area_sqm"]
            pricing = PricingService.calculate_estimate(area, "painting")
            
            # 4. CREATE CLAIM ITEM
            new_item = ClaimItem(
                id=uuid.uuid4(),
                claim_id=uuid.UUID(claim_id),
                item_type=ItemType.WALL,
                detected_material="drywall",
                measured_area_sqm=area,
                estimated_cost=pricing["total_estimated_cost"]
            )
            db.add(new_item)
            
            # 5. UPDATE CLAIM DATA
            claim_query = select(Claim).where(Claim.id == uuid.UUID(claim_id))
            claim_res = await db.execute(claim_query)
            claim = claim_res.scalar_one_or_none()
            
            if claim:
                # Update status based on risk/manual review needs
                if pricing["needs_manual_review"] or result["confidence"] < 0.8:
                    claim.status = ClaimStatus.IN_REVIEW
                else:
                    claim.status = ClaimStatus.APPROVED_AUTO
                
                claim.risk_score = result["confidence"]
            
            await db.commit()
            print(f"🚀 AI Analysis Complete for claim {claim_id}. Result: {area}sqm")
            
        except Exception as e:
            print(f"❌ AI Analysis Failed: {str(e)}")
            await db.rollback()


@router.patch("/claims/{claim_id}/status", response_model=SuccessResponse, tags=["Claims API"])
async def update_claim_status(
    claim_id: str,
    update_data: ClaimStatusUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Admin endpoint to approve or reject a claim"""
    try:
        claim_uuid = uuid.UUID(claim_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid claim ID format")

    result = await db.execute(
        select(Claim).where(Claim.id == claim_uuid)
    )
    claim = result.scalar_one_or_none()

    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")

    claim.status = update_data.status
    await db.commit()

    return SuccessResponse(
        message=f"Claim status updated to {update_data.status.value}",
        data={"claim_id": str(claim_uuid), "status": update_data.status.value}
    )


@router.get("/claims", response_model=ClaimsListResponse, tags=["Claims API"])
async def list_claims(
    skip: int = 0,
    limit: int = 20,
    db: AsyncSession = Depends(get_db)
):
    """List claims for the admin dashboard"""
    # Count total claims
    count_query = select(func.count()).select_from(Claim)
    total_count = await db.scalar(count_query)
    
    # Fetch claims with relationships
    query = (
        select(Claim)
        .options(selectinload(Claim.items), selectinload(Claim.media))
        .offset(skip)
        .limit(limit)
        .order_by(Claim.created_at.desc())
    )
    result = await db.execute(query)
    claims = result.scalars().all()
    
    # Convert to response models and calculate costs
    claim_responses = []
    for claim in claims:
        # Map ClaimMedia to MediaUpload schema logic (using media_metadata)
        media_list = []
        for m in claim.media:
            media_list.append(MediaUpload(
                claim_id=str(m.claim_id),
                media_type=m.media_type.value,
                file_url=m.file_url,
                media_metadata=m.media_metadata or {}
            ))

        resp = ClaimDetailResponse.model_validate(claim)
        resp.media = media_list
        resp.total_estimated_cost = sum(item.estimated_cost for item in claim.items)
        claim_responses.append(resp)
        
    return ClaimsListResponse(
        claims=claim_responses,
        total_count=total_count
    )


@router.delete("/claims/{claim_id}", tags=["Claims API"])
async def delete_claim(
    claim_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Hard delete a claim - removes from database AND disk
    """
    try:
        claim_uuid = uuid.UUID(claim_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid claim ID format")
    
    # Check if claim exists
    result = await db.execute(select(Claim).where(Claim.id == claim_uuid))
    claim = result.scalar_one_or_none()
    
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")
    
    # Delete from database (cascade should handle related records)
    await db.delete(claim)
    await db.commit()
    
    # Delete physical files from disk
    claim_upload_dir = UPLOAD_DIR / str(claim_uuid)
    if claim_upload_dir.exists():
        try:
            shutil.rmtree(claim_upload_dir)
            print(f"✅ Deleted files for claim {claim_uuid}")
        except Exception as e:
            print(f"⚠️ Failed to delete files for claim {claim_uuid}: {e}")
    
    return {"status": "success", "message": "Claim deleted successfully"}


# Helper function (will be replaced by Celery)
async def mock_ai_analysis(claim_id: str, image_url: str):
    """Mock AI analysis - will be replaced by Celery worker task"""
    # Simulate AI processing
    import asyncio
    await asyncio.sleep(2)
    print(f"AI Analysis completed for claim {claim_id}: {image_url}")
