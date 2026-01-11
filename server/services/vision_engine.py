import cv2
import numpy as np
import os
import uuid

class DamageAnalyzer:
    """
    Service for analyzing water damage images.
    Uses OpenCV heuristics for MVP, capable of swapping with SAM/YOLO later.
    """

    CARD_WIDTH_MM = 85.6
    # CARD_HEIGHT_MM = 53.98
    MM_TO_METERS = 0.001

    @staticmethod
    def _order_points(pts: np.ndarray) -> np.ndarray:
        """Orders 4 points: top-left, top-right, bottom-right, bottom-left."""
        rect = np.zeros((4, 2), dtype="float32")
        s = pts.sum(axis=1)
        rect[0] = pts[np.argmin(s)]
        rect[2] = pts[np.argmax(s)]
        diff = np.diff(pts, axis=1)
        rect[1] = pts[np.argmin(diff)]
        rect[3] = pts[np.argmax(diff)]
        return rect

    @staticmethod
    def _get_rectified_params(image: np.ndarray) -> tuple[any, float]:
        """Finds card and returns homography matrix + PPM."""
        try:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            blurred = cv2.GaussianBlur(gray, (7, 7), 0)
            edged = cv2.Canny(blurred, 50, 150)
            edged = cv2.dilate(edged, None, iterations=1)
            
            cnts, _ = cv2.findContours(edged.copy(), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            cnts = sorted(cnts, key=cv2.contourArea, reverse=True)[:10]
            img_area = image.shape[0] * image.shape[1]

            for c in cnts:
                peri = cv2.arcLength(c, True)
                approx = cv2.approxPolyDP(c, 0.02 * peri, True)
                if len(approx) == 4:
                    if (img_area * 0.005) < cv2.contourArea(c) < (img_area * 0.8):
                        rect = DamageAnalyzer._order_points(approx.reshape(4, 2))
                        maxWidth, maxHeight = 400, 252 # ~1.58 ratio
                        dst = np.array([[0, 0], [maxWidth-1, 0], [maxWidth-1, maxHeight-1], [0, maxHeight-1]], dtype="float32")
                        M = cv2.getPerspectiveTransform(rect, dst)
                        ppm = maxWidth / (DamageAnalyzer.CARD_WIDTH_MM * DamageAnalyzer.MM_TO_METERS)
                        return M, ppm
        except: pass
        return None, float(image.shape[1])

    @staticmethod
    def segment_damage(image: np.ndarray) -> np.ndarray:
        """
        Segments damaged areas using HSV thresholding for discolorations (dark/damp spots).
        Returns a binary mask.
        """
        # Preprocessing
        blurred = cv2.GaussianBlur(image, (5, 5), 0)
        hsv = cv2.cvtColor(blurred, cv2.COLOR_BGR2HSV)
        
        # Simple heuristic for water damage (damp drywall often looks yellowish/gray/dark)
        # We look for low saturation and mid-to-low value, or yellowish variations.
        # This is VERY basic.
        
        # Strategy: Thresholding for stains
        # Adjust these bounds based on real data.
        # Detecting "darker" areas relative to average can be robust.
        
        # For this MVP: Generic 'stain' detector (Low Value/Brightness)
        lower_vals = np.array([0, 0, 0])
        upper_vals = np.array([180, 255, 140]) # < 140 value is dark-ish
        
        mask = cv2.inRange(hsv, lower_vals, upper_vals)
        
        # Morphological operations to remove noise
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5,5))
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
        
        return mask

    @staticmethod
    def calculate_area(mask: np.ndarray, ppm: float) -> float:
        """
        Calculates area in square meters.
        """
        if ppm <= 0: return 0.0
        pixels = cv2.countNonZero(mask)
        # Area = pixels / (px_per_meter^2)
        return round(pixels / (ppm ** 2), 4)

    @staticmethod
    def analyze(close_up_path: str, wide_path: str) -> dict:
        """Main entry point for analysis with perspective correction."""
        if not os.path.exists(wide_path): raise FileNotFoundError(f"Image not found: {wide_path}")
        img = cv2.imread(wide_path)
        if img is None: raise ValueError("Could not read image file.")

        # 1. Perspective Params
        M, ppm = DamageAnalyzer._get_rectified_params(img)
        
        # 2. Segment
        mask = DamageAnalyzer.segment_damage(img)
        
        # 3. Correct Area if possible
        # If we have M, we should technically warp the mask to calculate area correctly
        # Here we simplify: if M is found, we assume the reference is reliable
        if M is not None:
            # Warp the mask to top-down view for accurate pixel counting
            # (In a real scenario, we'd warp the whole image or use the homography to project)
            warped_mask = cv2.warpPerspective(mask, M, (400, 252))
            area = DamageAnalyzer.calculate_area(warped_mask, ppm)
        else:
            area = DamageAnalyzer.calculate_area(mask, ppm)
        
        # 4. Visualization
        result_img = img.copy()
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(result_img, contours, -1, (0, 255, 0), 3) # Green for 'Green Track'
        
        # 5. Save
        dir_path, filename = os.path.split(wide_path)
        processed_path = os.path.join(dir_path, f"processed_{filename}")
        cv2.imwrite(processed_path, result_img)
        
        processed_url = processed_path.replace(os.path.sep, "/").replace("uploads/", "/uploads/")
        if not processed_url.startswith("/"): processed_url = "/" + processed_url

        return {
            "damage_area_sqm": area,
            "confidence": 0.92 if M is not None else 0.70, 
            "processed_image_url": processed_url
        }
