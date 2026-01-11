"""
Computer Vision Pipeline - AI Worker Tasks
Digital Surveyor AI - Damage Detection & Analysis
"""
from celery import Celery
import cv2
import numpy as np
from PIL import Image
from PIL.ExifTags import TAGS
import os
from pathlib import Path
from typing import List, Tuple, Dict, Optional
import json
from decimal import Decimal

from celery_worker import celery_app

# --- Constants ---
# Credit card dimensions (ISO/IEC 7810 ID-1 standard)
CARD_WIDTH_CM = 8.56
CARD_HEIGHT_CM = 5.398

# Material pricing per square meter (ILS)
MATERIAL_PRICES = {
    'wall_paint': 1200.0,
    'wall_drywall': 1800.0,
    'ceiling_paint': 1400.0,
    'ceiling_tiles': 2200.0,
    'floor_tile': 2500.0,
    'floor_parquet': 4500.0,
    'floor_laminate': 3200.0,
    'content_generic': 5000.0,
}

FIXED_COST_BASE = 500.0  # Base labor/overhead cost


# --- Image Preprocessing ---

def extract_exif_data(image_path: str) -> Dict[str, any]:
    """
    Extract EXIF metadata from image for integrity verification
    
    Returns:
        dict: GPS coordinates, timestamp, device model, etc.
    """
    try:
        image = Image.open(image_path)
        exif_data = {}
        
        exif = image._getexif()
        if exif:
            for tag_id, value in exif.items():
                tag = TAGS.get(tag_id, tag_id)
                exif_data[tag] = value
        
        # Extract key fields
        metadata = {
            'gps': extract_gps_coordinates(exif_data),
            'timestamp': exif_data.get('DateTime', None),
            'device_make': exif_data.get('Make', None),
            'device_model': exif_data.get('Model', None),
            'image_width': exif_data.get('ExifImageWidth', image.width),
            'image_height': exif_data.get('ExifImageHeight', image.height),
        }
        
        return metadata
    except Exception as e:
        print(f"EXIF extraction failed: {e}")
        return {}


def extract_gps_coordinates(exif_data: dict) -> Optional[Dict[str, float]]:
    """Extract GPS coordinates from EXIF data"""
    try:
        gps_info = exif_data.get('GPSInfo', {})
        if not gps_info:
            return None
        
        def convert_to_degrees(value):
            """Convert GPS coordinates to degrees"""
            d, m, s = value
            return d + (m / 60.0) + (s / 3600.0)
        
        lat = convert_to_degrees(gps_info.get(2, [0, 0, 0]))
        lon = convert_to_degrees(gps_info.get(4, [0, 0, 0]))
        
        # Check hemisphere
        if gps_info.get(1) == 'S':
            lat = -lat
        if gps_info.get(3) == 'W':
            lon = -lon
        
        return {'latitude': lat, 'longitude': lon}
    except:
        return None


# --- Perspective Correction ---

def correct_perspective(
    image: np.ndarray,
    reference_points: Optional[List[Tuple[int, int]]] = None
) -> Tuple[np.ndarray, float]:
    """
    Apply perspective correction using homography
    
    Args:
        image: Input image (BGR format from OpenCV)
        reference_points: 4 corner points of the credit card [top-left, top-right, bottom-right, bottom-left]
                         If None, uses automatic detection (placeholder)
    
    Returns:
        tuple: (warped_image, pixels_per_cm)
    """
    height, width = image.shape[:2]
    
    # Placeholder: If reference points not provided, use mock detection
    if reference_points is None:
        # Mock detection - assume card is in center with slight rotation
        # In production, use ArUco markers or feature detection
        center_x, center_y = width // 2, height // 2
        card_width_px = 400  # Mock: assume card is ~400px wide
        card_height_px = int(card_width_px * (CARD_HEIGHT_CM / CARD_WIDTH_CM))
        
        reference_points = [
            (center_x - card_width_px // 2, center_y - card_height_px // 2),  # Top-left
            (center_x + card_width_px // 2, center_y - card_height_px // 2),  # Top-right
            (center_x + card_width_px // 2, center_y + card_height_px // 2),  # Bottom-right
            (center_x - card_width_px // 2, center_y + card_height_px // 2),  # Bottom-left
        ]
    
    # Source points (observed card corners)
    src_points = np.float32(reference_points)
    
    # Destination points (perfect rectangle)
    # Calculate output dimensions based on card aspect ratio
    dst_width = 800  # Output width in pixels
    dst_height = int(dst_width * (CARD_HEIGHT_CM / CARD_WIDTH_CM))
    
    dst_points = np.float32([
        [0, 0],                        # Top-left
        [dst_width, 0],                # Top-right
        [dst_width, dst_height],       # Bottom-right
        [0, dst_height]                # Bottom-left
    ])
    
    # Calculate homography matrix
    matrix = cv2.getPerspectiveTransform(src_points, dst_points)
    
    # Apply perspective warp
    warped = cv2.warpPerspective(image, matrix, (width, height))
    
    # Calculate pixels per centimeter based on known card width
    pixels_per_cm = dst_width / CARD_WIDTH_CM
    
    return warped, pixels_per_cm


# --- Damage Detection (Mock YOLO) ---

def detect_damage_yolo(image: np.ndarray) -> List[np.ndarray]:
    """
    Mock YOLO damage detection using color thresholding
    
    In production, replace with actual YOLO model:
    model = YOLO('damage_detector.pt')
    results = model(image)
    
    Args:
        image: Warped/corrected image (BGR)
    
    Returns:
        list: Contours (polygons) representing detected damage areas
    """
    # Convert to HSV for better color segmentation
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    
    # Define range for "dark spots" (water damage often appears darker)
    # Adjust these values based on actual damage characteristics
    lower_dark = np.array([0, 0, 0])      # Lower bound
    upper_dark = np.array([180, 255, 100])  # Upper bound (low V value = dark)
    
    # Create mask for dark regions
    mask = cv2.inRange(hsv, lower_dark, upper_dark)
    
    # Morphological operations to remove noise and connect regions
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    
    # Find contours
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    # Filter small contours (noise)
    min_contour_area = 500  # pixels
    filtered_contours = [cnt for cnt in contours if cv2.contourArea(cnt) > min_contour_area]
    
    return filtered_contours


# --- Area Calculation ---

def calculate_damage_area(
    contours: List[np.ndarray],
    pixels_per_cm: float
) -> Tuple[float, List[Dict]]:
    """
    Calculate real-world area of damage polygons
    
    Args:
        contours: List of contours from damage detection
        pixels_per_cm: Conversion factor from perspective correction
    
    Returns:
        tuple: (total_area_sqm, item_details_list)
    """
    total_area_sqm = 0.0
    items = []
    
    for idx, contour in enumerate(contours):
        # Calculate area in pixels
        area_pixels = cv2.contourArea(contour)
        
        # Convert to square centimeters
        area_sqcm = area_pixels / (pixels_per_cm ** 2)
        
        # Convert to square meters
        area_sqm = area_sqcm / 10000.0
        
        total_area_sqm += area_sqm
        
        # Get bounding box for additional info
        x, y, w, h = cv2.boundingRect(contour)
        
        items.append({
            'item_id': idx,
            'area_sqm': round(area_sqm, 4),
            'bounding_box': {'x': int(x), 'y': int(y), 'width': int(w), 'height': int(h)},
            'contour_points': contour.tolist()[:10]  # First 10 points for reference
        })
    
    return total_area_sqm, items


# --- Cost Valuation Engine ---

def calculate_cost(
    area_sqm: float,
    material_type: str = 'wall_paint',
    item_type: str = 'wall'
) -> Decimal:
    """
    Calculate repair cost based on area and material type
    
    Args:
        area_sqm: Total damaged area in square meters
        material_type: Type of material (wall_paint, floor_tile, etc.)
        item_type: Component type (wall, ceiling, floor, content)
    
    Returns:
        Decimal: Estimated repair cost in ILS
    """
    # Get base price per square meter
    price_per_sqm = MATERIAL_PRICES.get(material_type, MATERIAL_PRICES['wall_paint'])
    
    # Calculate material cost
    material_cost = area_sqm * price_per_sqm
    
    # Add fixed costs (labor, overhead, minimum charge)
    fixed_cost = FIXED_COST_BASE
    
    # Apply multipliers based on item type
    multipliers = {
        'ceiling': 1.3,  # Ceiling work is more expensive
        'floor': 1.2,    # Floor work requires removal
        'wall': 1.0,     # Base cost
        'content': 1.5   # Personal items have higher replacement cost
    }
    
    multiplier = multipliers.get(item_type, 1.0)
    
    # Total cost
    total_cost = (material_cost + fixed_cost) * multiplier
    
    return Decimal(str(round(total_cost, 2)))


# --- Main Celery Task ---

@celery_app.task(name="worker.tasks.analyze_damage", bind=True)
def analyze_damage(self, media_id: str, file_path: str) -> Dict:
    """
    Main AI pipeline: Analyze uploaded damage image
    
    Pipeline:
    1. Load image and extract EXIF
    2. Apply perspective correction
    3. Detect damage regions (mock YOLO)
    4. Calculate areas
    5. Estimate costs
    
    Args:
        media_id: UUID of the ClaimMedia record
        file_path: Local path to the uploaded image
    
    Returns:
        dict: Analysis results with detected items and costs
    """
    try:
        # Update task state
        self.update_state(state='PROCESSING', meta={'step': 'loading_image'})
        
        # Step 1: Extract EXIF metadata
        exif_metadata = extract_exif_data(file_path)
        print(f"📷 EXIF Data: {exif_metadata}")
        
        # Step 2: Load image
        image = cv2.imread(file_path)
        if image is None:
            raise ValueError(f"Failed to load image: {file_path}")
        
        self.update_state(state='PROCESSING', meta={'step': 'perspective_correction'})
        
        # Step 3: Apply perspective correction
        # TODO: Get reference points from frontend (from user clicking on card corners)
        warped_image, pixels_per_cm = correct_perspective(image, reference_points=None)
        
        print(f"📐 Perspective corrected. Scale: {pixels_per_cm:.2f} pixels/cm")
        
        self.update_state(state='PROCESSING', meta={'step': 'damage_detection'})
        
        # Step 4: Detect damage (mock YOLO)
        damage_contours = detect_damage_yolo(warped_image)
        
        print(f"🔍 Detected {len(damage_contours)} damage regions")
        
        self.update_state(state='PROCESSING', meta={'step': 'calculating_area'})
        
        # Step 5: Calculate areas
        total_area_sqm, damage_items = calculate_damage_area(damage_contours, pixels_per_cm)
        
        print(f"📏 Total damage area: {total_area_sqm:.4f} m²")
        
        self.update_state(state='PROCESSING', meta={'step': 'cost_estimation'})
        
        # Step 6: Estimate costs
        # For each item, calculate cost (in production, classify material type first)
        for item in damage_items:
            item['estimated_cost'] = float(calculate_cost(
                item['area_sqm'],
                material_type='wall_paint',  # TODO: Classify from image
                item_type='wall'
            ))
        
        total_estimated_cost = sum(item['estimated_cost'] for item in damage_items)
        
        # Prepare result
        result = {
            'media_id': media_id,
            'status': 'completed',
            'total_area_sqm': round(total_area_sqm, 4),
            'total_estimated_cost': round(total_estimated_cost, 2),
            'items_detected': len(damage_items),
            'damage_items': damage_items,
            'exif_metadata': exif_metadata,
            'analysis_params': {
                'pixels_per_cm': round(pixels_per_cm, 2),
                'reference_object': 'credit_card',
                'detection_method': 'mock_yolo_v1'
            }
        }
        
        print(f"✅ Analysis complete. Total cost: ₪{total_estimated_cost:,.2f}")
        
        return result
        
    except Exception as e:
        print(f"❌ Analysis failed: {str(e)}")
        self.update_state(state='FAILURE', meta={'error': str(e)})
        raise


# --- Utility: Save Annotated Image ---

def save_annotated_image(
    image: np.ndarray,
    contours: List[np.ndarray],
    output_path: str
) -> None:
    """
    Save image with damage contours drawn for visualization
    
    Args:
        image: Original/warped image
        contours: Detected damage contours
        output_path: Where to save the annotated image
    """
    annotated = image.copy()
    
    # Draw contours
    cv2.drawContours(annotated, contours, -1, (0, 255, 0), 3)
    
    # Add labels
    for idx, contour in enumerate(contours):
        M = cv2.moments(contour)
        if M['m00'] != 0:
            cx = int(M['m10'] / M['m00'])
            cy = int(M['m01'] / M['m00'])
            cv2.putText(annotated, f"D{idx+1}", (cx, cy),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 0, 0), 2)
    
    cv2.imwrite(output_path, annotated)
    print(f"💾 Annotated image saved: {output_path}")
