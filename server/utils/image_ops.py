"""
Image Processing Utilities
Synchronous image processing for Digital Surveyor
"""
import cv2
import numpy as np
from pathlib import Path


def process_wide_image(input_path: str, output_path: str) -> bool:
    """
    Apply basic damage detection simulation to wide image
    Creates processed_wide.jpg with edge detection
    
    Args:
        input_path: Path to image_wide.jpg
        output_path: Path to save processed_wide.jpg
    
    Returns:
        True if successful
    """
    try:
        # Read the image
        img = cv2.imread(str(input_path))
        if img is None:
            print(f"⚠️ Failed to load image: {input_path}")
            return False
        
        # Convert to grayscale
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Apply Gaussian blur to reduce noise
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        
        # Edge detection (simulates damage detection)
        edges = cv2.Canny(blurred, 50, 150)
        
        # Create a pseudo-colored version for better visualization
        # Convert back to BGR for consistency
        colored_edges = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
        
        # Apply red tint to edges (damage highlighting)
        colored_edges[:, :, 0] = 0  # Remove blue channel
        colored_edges[:, :, 1] = edges // 2  # Reduce green
        colored_edges[:, :, 2] = edges  # Keep red full
        
        # Blend with original for better context
        result = cv2.addWeighted(img, 0.7, colored_edges, 0.3, 0)
        
        # Save processed image
        cv2.imwrite(str(output_path), result)
        print(f"✅ Created processed image: {output_path}")
        return True
        
    except Exception as e:
        print(f"❌ Image processing failed: {e}")
        return False
