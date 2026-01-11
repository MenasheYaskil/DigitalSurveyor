import shutil
import os
from pathlib import Path
from fastapi import UploadFile
import uuid

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

def save_upload_file(upload_file: UploadFile) -> str:
    """
    Saves an uploaded file to the uploads directory with a unique ID folder.
    Returns the absolute path to the saved file.
    """
    # Create a unique ID for this 'batch' or just use one for the file?
    # For simplicity, we'll give the file a unique name inside a daily folder or flat.
    # Let's use a flat structure with UUID prefix for now.
    
    file_id = str(uuid.uuid4())
    suffix = Path(upload_file.filename).suffix
    filename = f"{file_id}{suffix}"
    file_path = UPLOAD_DIR / filename
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(upload_file.file, buffer)
        
    return str(file_path.absolute())
