
import asyncio
import os
import sys
from sqlalchemy import select

# Add parent directory to path to import local modules
sys.path.append(os.getcwd())

from database import AsyncSessionLocal
from models import Claim
import uuid

async def seed():
    print("Connecting to database...")
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Claim).where(Claim.token == None))
        claims = res.scalars().all()
        print(f"Found {len(claims)} claims without tokens.")
        for c in claims:
            # Generate a readable token
            c.token = f"tkn-{c.external_id[-6:]}-{str(uuid.uuid4())[:8]}"
        await db.commit()
        print(f"Successfully seeded {len(claims)} claims with tokens.")

if __name__ == "__main__":
    asyncio.run(seed())
