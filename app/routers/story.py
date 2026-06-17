from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from app.services.database import get_asset_rules, get_project
from app.services.llm import generate_text

router = APIRouter()

class StoryFrameRequest(BaseModel):
    project_id: str
    frame_action: str
    target_assets: List[str]
    camera_angle: Optional[str] = "Cinematic default angle"
    previous_frame_context: Optional[str] = "None"

@router.post("/generate-frame")
async def generate_story_frame(request: StoryFrameRequest):
    """Fuses target assets into a single cohesive story frame visual prompt and generates the image."""
    
    project = get_project(request.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    style = project.get("style", "Realistic cinematic")
    
    # 1. Fetch the absolute rules/bibles for all target assets
    asset_rules = get_asset_rules(request.target_assets)
    if not asset_rules:
        raise HTTPException(status_code=404, detail="None of the target assets were found in the DB.")
        
    # 2. Construct the fused context and extract seed
    context_str = "TARGET ASSETS TO FUSE:\n"
    inherited_seed = None
    
    for name, data in asset_rules.items():
        bible = data.get("bible", "")
        meta = data.get("metadata", {})
        
        context_str += f"--- {meta.get('asset_name', name)} ---\n{bible}\n"
        
        # Prefer the seed of the first character found, else fallback to the first seed found
        seed_val = meta.get("seed")
        if seed_val is not None:
            if meta.get("asset_type") == "character" and inherited_seed is None:
                inherited_seed = seed_val
            elif inherited_seed is None:
                inherited_seed = seed_val
        
    # 3. Create the Director Prompt
    system_prompt = f"""You are the Master Visual Director for a world-building project.

OUTPUT FORMAT - Follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use structured labels.
Fuse the characters, props, and environments into a single cohesive action description describing exactly who is doing what based on the frame action: {request.frame_action}. You MUST pull exact visual details from the context, do NOT redesign characters. Describe the camera angle ({request.camera_angle}) and the lighting naturally. End the paragraph by describing the background context (Previous frame context: {request.previous_frame_context}) and the exact art style (Project style: {style}).

CONTEXT - TARGET ASSETS TO FUSE:
{context_str}

Follow these strict rules:
1. Maintain exact visual consistency of the assets as described above. Do not alter their core designs.
2. Output ONLY the structured format starting with 'Subject:'. Do not include any conversational text."""

    # 4. Generate fused prompt
    print("Fusing assets into a story frame prompt...")
    fused_prompt = generate_text(system_prompt, "Generate the final image prompt.", max_new_tokens=800)
    
    return {
        "fused_prompt": fused_prompt,
        "inherited_seed": inherited_seed
    }
