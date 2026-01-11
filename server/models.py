"""
SQLAlchemy Models for Digital Surveyor AI
PostgreSQL Database Schema with Async Support
"""
from sqlalchemy import Column, String, Numeric, Boolean, Float, Enum as SQLEnum, ForeignKey, DateTime, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import declarative_base, relationship
from sqlalchemy.sql import func
import uuid
import enum
from datetime import datetime
from sqlalchemy.dialects.postgresql import UUID, JSONB, ENUM

Base = declarative_base()

# --- Enums ---

class ClaimStatus(str, enum.Enum):
    """Status progression for insurance claims"""
    DRAFT = "DRAFT"
    ANALYZING = "ANALYZING"
    IN_REVIEW = "IN_REVIEW"
    APPROVED_AUTO = "APPROVED_AUTO"
    FLAGGED_MANUAL = "FLAGGED_MANUAL"
    PAID = "PAID"


class ItemType(str, enum.Enum):
    """Types of damaged items in a claim"""
    WALL = "WALL"
    CEILING = "CEILING"
    FLOOR = "FLOOR"
    CONTENT = "CONTENT"


class MediaType(str, enum.Enum):
    """Types of media files attached to claims"""
    VIDEO = "VIDEO"
    IMAGE_REF = "IMAGE_REF"
    IMAGE_WIDE = "IMAGE_WIDE"
    DOCUMENT = "DOCUMENT"


# --- Models ---

class Claim(Base):
    """
    Main claims table - represents an insurance claim for water damage
    """
    __tablename__ = "claims"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    external_id = Column(String(255), unique=True, index=True, nullable=False, comment="Client-facing claim reference")
    token = Column(String(255), unique=True, index=True, nullable=True, comment="Access token for the wizard")
    
    # Policyholder Information
    policy_holder_name = Column(String(255), nullable=False)
    property_address = Column(String(500), nullable=False)
    deductible_amount = Column(Numeric(10, 2), nullable=False, comment="Policy deductible in ILS")
    
    # Claim Processing
    status = Column(
        ENUM(ClaimStatus, name="claimstatus", create_type=False), 
        nullable=False, 
        default=ClaimStatus.DRAFT, 
        index=True
    )
    risk_score = Column(Float, nullable=True, comment="AI-calculated fraud risk score (0.0-1.0)")
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relationships
    items = relationship("ClaimItem", back_populates="claim", cascade="all, delete-orphan")
    media = relationship("ClaimMedia", back_populates="claim", cascade="all, delete-orphan")
    
    __table_args__ = (
        Index('idx_claims_status_created', 'status', 'created_at'),
        Index('idx_claims_external_id', 'external_id'),
    )

    def __repr__(self):
        return f"<Claim(id={self.id}, external_id={self.external_id}, status={self.status})>"


class ClaimItem(Base):
    """
    Individual damaged items within a claim - detected and measured by AI
    """
    __tablename__ = "claim_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    claim_id = Column(UUID(as_uuid=True), ForeignKey('claims.id', ondelete='CASCADE'), nullable=False, index=True)
    
    # Item Classification
    item_type = Column(
        ENUM(ItemType, name="itemtype", create_type=False), 
        nullable=False, 
        comment="Type of damaged component"
    )
    detected_material = Column(String(100), nullable=True, comment="AI-detected material (e.g., 'drywall', 'tile')")
    
    # Measurements & Costs
    measured_area_sqm = Column(Float, nullable=False, comment="AI-measured damaged area in square meters")
    estimated_cost = Column(Numeric(10, 2), nullable=False, comment="Estimated repair cost in ILS")
    
    # Flags
    is_ancillary = Column(Boolean, default=False, nullable=False, comment="True if item is indirect/consequential damage")
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    
    # Relationships
    claim = relationship("Claim", back_populates="items")
    
    __table_args__ = (
        Index('idx_claim_items_claim_id', 'claim_id'),
        Index('idx_claim_items_type', 'item_type'),
    )

    def __repr__(self):
        return f"<ClaimItem(id={self.id}, type={self.item_type}, area={self.measured_area_sqm}m²)>"


class ClaimMedia(Base):
    """
    Media files (photos, videos, documents) attached to claims
    """
    __tablename__ = "claim_media"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    claim_id = Column(UUID(as_uuid=True), ForeignKey('claims.id', ondelete='CASCADE'), nullable=False, index=True)
    
    # File Information
    file_url = Column(String(1000), nullable=False, comment="S3/Cloud storage URL")
    media_type = Column(
        ENUM(MediaType, name="mediatype", create_type=False), 
        nullable=False, 
        index=True
    )
    
    # Metadata (JSONB for flexibility)
    media_metadata = Column(JSONB, nullable=True, comment="GPS coordinates, timestamp, device info")
    ai_tags = Column(JSONB, nullable=True, comment="AI-generated tags: objects detected, scene analysis")
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    
    # Relationships
    claim = relationship("Claim", back_populates="media")
    
    __table_args__ = (
        Index('idx_claim_media_claim_id', 'claim_id'),
        Index('idx_claim_media_type', 'media_type'),
    )

    def __repr__(self):
        return f"<ClaimMedia(id={self.id}, type={self.media_type}, claim_id={self.claim_id})>"
