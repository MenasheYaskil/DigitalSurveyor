# AI Worker - Computer Vision Pipeline

## Overview
The worker processes uploaded damage images using computer vision techniques to detect, measure, and estimate repair costs.

## Pipeline Architecture

```
Image Upload → EXIF Extraction → Perspective Correction → Damage Detection → Area Calculation → Cost Estimation
```

### 1. EXIF Extraction
- **Purpose**: Verify image authenticity and extract metadata
- **Data Extracted**:
  - GPS coordinates (lat/lon)
  - Timestamp
  - Device make/model
  - Image dimensions

### 2. Perspective Correction (Homography)
- **Method**: Uses credit card as reference object (8.56cm x 5.398cm)
- **Algorithm**: OpenCV `getPerspectiveTransform()`
- **Output**: Warped image with corrected perspective
- **Calibration**: Calculates `pixels_per_cm` ratio

### 3. Damage Detection
- **Current**: Mock YOLO using HSV color thresholding
- **Production**: YOLOv8 trained on water damage dataset
- **Detection**: Identifies dark spots/discoloration
- **Post-processing**: Morphological operations to filter noise

### 4. Area Calculation
- **Input**: Damage contours from detection
- **Conversion**: pixels → cm² → m²
- **Formula**: `area_sqm = (pixels / pixels_per_cm²) / 10000`

### 5. Cost Valuation
- **Base Pricing** (ILS per m²):
  - Wall paint: ₪1,200
  - Ceiling paint: ₪1,400
  - Floor tile: ₪2,500
  - Parquet: ₪4,500
- **Formula**: `Total = (Area × Price + Fixed Cost) × Multiplier`
- **Multipliers**:
  - Ceiling: 1.3x (harder to access)
  - Floor: 1.2x (requires removal)
  - Content: 1.5x (replacement cost)

## Running the Worker

### Start Celery Worker
```bash
cd worker
celery -A celery_worker worker --loglevel=info --concurrency=4
```

### Start Flower (Monitoring Dashboard)
```bash
celery -A celery_worker flower --port=5555
# Visit http://localhost:5555
```

## Task Invocation

### From Python/FastAPI
```python
from worker.tasks import analyze_damage

# Trigger async task
result = analyze_damage.delay(
    media_id="550e8400-e29b-41d4-a716-446655440000",
    file_path="/uploads/claim_id/damage.jpg"
)

# Check status
print(result.state)  # PENDING, PROCESSING, SUCCESS, FAILURE

# Get result (blocking)
analysis = result.get(timeout=60)
print(analysis)
```

### Task Result Format
```json
{
  "media_id": "uuid",
  "status": "completed",
  "total_area_sqm": 3.45,
  "total_estimated_cost": 5240.00,
  "items_detected": 2,
  "damage_items": [
    {
      "item_id": 0,
      "area_sqm": 1.25,
      "estimated_cost": 2000.00,
      "bounding_box": {"x": 120, "y": 80, "width": 200, "height": 150}
    }
  ],
  "exif_metadata": {
    "gps": {"latitude": 32.0853, "longitude": 34.7818},
    "timestamp": "2024:01:08 13:15:00"
  }
}
```

## Configuration

### Credit Card Reference
- Standard: ISO/IEC 7810 ID-1
- Width: 8.56 cm (85.6 mm)
- Height: 5.398 cm (53.98 mm)

### Detection Parameters
Default thresholds in `tasks.py`:
```python
MATERIAL_PRICES = {
    'wall_paint': 1200.0,
    'floor_parquet': 4500.0,
    # ...
}

# HSV thresholding for dark spots
lower_dark = np.array([0, 0, 0])
upper_dark = np.array([180, 255, 100])
```

## Future Enhancements

### 1. Train YOLO Model
Replace mock detection with trained model:
```python
from ultralytics import YOLO

model = YOLO('damage_detector_v1.pt')
results = model(image, conf=0.5)
```

### 2. ArUco Markers
Use ArUco markers on credit card for robust detection:
```python
import cv2.aruco as aruco

dictionary = aruco.Dictionary_get(aruco.DICT_4X4_50)
corners, ids = aruco.detectMarkers(image, dictionary)
```

### 3. Material Classification
Add CNN to classify material types:
```python
material_model = load_model('material_classifier.h5')
material_type = material_model.predict(crop)
```

### 4. 3D Reconstruction
Use depth estimation for volume calculations:
```python
from midas import MiDaS
depth_map = MiDaS.infer(image)
volume = calculate_volume(depth_map, damage_mask)
```

## Dependencies
- `opencv-python`: Image processing
- `numpy`: Numerical operations
- `Pillow`: EXIF extraction
- `celery`: Task queue
- `redis`: Message broker

## Testing

### Unit Test Example
```python
import cv2
from worker.tasks import calculate_cost, correct_perspective

def test_cost_calculation():
    cost = calculate_cost(area_sqm=2.5, material_type='wall_paint')
    assert cost > 3000  # Base price + fixed cost

def test_perspective_correction():
    image = cv2.imread('test_image.jpg')
    warped, pixels_per_cm = correct_perspective(image)
    assert pixels_per_cm > 0
    assert warped.shape[0] > 0
```

## Troubleshooting

**Issue**: Task stuck in PENDING
- Check Redis connection: `redis-cli ping`
- Verify Celery worker is running

**Issue**: EXIF data missing
- Some images don't have GPS data (privacy/stripped)
- Fallback to manual location entry

**Issue**: Poor damage detection
- Adjust HSV thresholds based on lighting
- Increase morphological kernel size for noise reduction

## Performance

- **Processing Time**: ~2-5 seconds per image
- **Concurrency**: 4 workers (configurable)
- **Queue**: Redis (can handle 10K+ tasks/min)
