from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from app.services.database import commit_asset, get_all_assets

router = APIRouter()

class CommitAssetRequest(BaseModel):
    project_id: str
    asset_name: str
    asset_type: str
    final_prompt_bible: str
    image_url: Optional[str] = None
    seed: Optional[int] = None

@router.post("/commit-asset")
async def db_commit_asset(request: CommitAssetRequest):
    """Commits an asset's bible to the database for a specific project."""
    commit_asset(request.project_id, request.asset_name, request.asset_type, request.final_prompt_bible, request.image_url, request.seed)
    return {"message": f"Asset '{request.asset_name}' committed to project '{request.project_id}' successfully."}

@router.get("/assets")
async def db_get_all_assets(project_id: Optional[str] = None):
    """Retrieves all asset references from the database, optionally filtered by project_id."""
    return get_all_assets(project_id)
