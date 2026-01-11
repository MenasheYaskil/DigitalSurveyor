"""
Cleanup Script - Remove orphaned upload folders
"""
import os
import shutil
from pathlib import Path

# Path to uploads directory
UPLOADS_DIR = Path("uploads")

if not UPLOADS_DIR.exists():
    print("No uploads directory found")
    exit()

# Get all folder names in uploads
upload_folders = [f.name for f in UPLOADS_DIR.iterdir() if f.is_dir()]

print(f"Found {len(upload_folders)} upload folders")
print("\nDo you want to DELETE ALL upload folders? This will clean up the disk.")
response = input("Type 'YES' to confirm: ")

if response == "YES":
    for folder_name in upload_folders:
        folder_path = UPLOADS_DIR / folder_name
        try:
            shutil.rmtree(folder_path)
            print(f"✅ Deleted: {folder_name}")
        except Exception as e:
            print(f"❌ Failed to delete {folder_name}: {e}")
    
    print(f"\n✅ Cleanup complete! Deleted {len(upload_folders)} folders")
else:
    print("Cleanup cancelled")
