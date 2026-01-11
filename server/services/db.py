from typing import List, Dict

# In-memory storage
_db: Dict[str, dict] = {}

class DatabaseService:
    @staticmethod
    def save_assessment(assessment_id: str, data: dict):
        _db[assessment_id] = data

    @staticmethod
    def list_assessments() -> List[dict]:
        return list(_db.values())

    @staticmethod
    def get_assessment(assessment_id: str) -> dict:
        return _db.get(assessment_id)
