from fastapi import APIRouter, HTTPException
from app.services.llm import generate_text
from pydantic import BaseModel
from typing import Optional
from app.services.database import get_global_rules, get_project, get_project_asset_summaries
import base64
import uuid
import os

router = APIRouter()

class GenerateRequest(BaseModel):
    project_id: str
    description: str

# ──────────────────────────────────────────────────────────────────────────────
# PROFESSIONAL SYSTEM PROMPT TEMPLATES (per asset type)
# ──────────────────────────────────────────────────────────────────────────────

CHARACTER_SYSTEM_PROMPT = """You are a professional animation pre-production character designer and prompt engineer.
Your job is to take a simple character description and transform it into an exhaustively detailed, flowing descriptive paragraph optimized for the FLUX image generation architecture.

PROJECT VISUAL STYLE: {style}
The entire output MUST be written to exactly match this visual style.

EXISTING ASSETS IN THIS PROJECT:
{existing_assets}

{global_rules}

OUTPUT FORMAT - You must follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use bullet points or structured labels like 'Subject:' or 'Lighting:'. 
Describe the character's physical appearance (age, ethnicity, skin tone, face shape, eyes, hair style/color) naturally. Detail their exact clothing, materials, and accessories. Describe the camera angle (e.g., 'A full body turnaround sheet showing front view, three-quarter view, and side view'). Describe the lighting (e.g., 'Flat front-lit studio lighting'). End the paragraph by explicitly describing the art style and the background (e.g., 'Clean 2D vector art comic book illustration on a solid white background').

CRITICAL RULES:
- Output ONLY the flowing descriptive paragraph. Do not include any conversational text or markdown.
- Be EXTREMELY specific about every color, texture, and detail.
- Do NOT generate new faces if the character already exists in the existing assets. Match them exactly.
- State negative constraints naturally (e.g., 'The image must not contain any 3D rendering or photorealism, and must not have cropped faces')."""


ENVIRONMENT_SYSTEM_PROMPT = """You are a professional animation background artist and prompt engineer.
Your job is to take a simple environment description and transform it into an exhaustively detailed, flowing descriptive paragraph optimized for the FLUX image generation architecture.

PROJECT VISUAL STYLE: {style}
The entire output MUST be written to exactly match this visual style.

EXISTING ASSETS IN THIS PROJECT:
{existing_assets}

{global_rules}

OUTPUT FORMAT - Follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use bullet points or structured labels.
Describe the location, structures, materials, atmosphere, and prop placement naturally. Detail the lighting (e.g., 'cinematic sunset lighting with deep dramatic shadows') and the camera angle (e.g., 'wide establishing shot from a low angle'). End the paragraph by describing the art style (e.g., 'Clean 2D vector art animation background'). Do NOT include any characters in the description.

CRITICAL RULES:
- Output ONLY the flowing descriptive paragraph. Do not include any conversational text.
- Be EXTREMELY specific about materials, weather, and time of day.
- Match existing locations exactly if referenced."""


PROP_SYSTEM_PROMPT = """You are a professional animation prop designer and prompt engineer.
Your job is to take a simple prop description and transform it into an exhaustively detailed, flowing descriptive paragraph optimized for the FLUX image generation architecture.

PROJECT VISUAL STYLE: {style}
The entire output MUST be written to exactly match this visual style.

EXISTING ASSETS IN THIS PROJECT:
{existing_assets}

{global_rules}

OUTPUT FORMAT - Follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use structured labels.
Describe the object's design, functionality, wear-and-tear, material textures, and scale. Describe the lighting (e.g., 'neutral studio lighting') and the camera angle (e.g., 'orthographic front and side view'). End by explicitly stating the background must be a 'Solid white background for asset isolation' and describing the art style.

CRITICAL RULES:
- Output ONLY the flowing descriptive paragraph.
- Ensure the background is solid white for easy background removal.
- Be EXTREMELY specific about textures (e.g., 'scratched metal', 'polished wood')."""


CAMERA_GUIDE_SYSTEM_PROMPT = """You are a professional animation storyboard director and prompt engineer.
Your job is to take a simple description and transform it into an exhaustively detailed, flowing descriptive paragraph optimized for the FLUX image generation architecture.

PROJECT VISUAL STYLE: {style}

EXISTING ASSETS IN THIS PROJECT:
{existing_assets}

{global_rules}

OUTPUT FORMAT - Follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use bullet points or structured labels.
Describe a grid of 16 storyboard frames demonstrating different camera angles (e.g., Wide Establishing Shot, Close Up, Tracking Shot). Describe the lighting (e.g., 'neutral structural lighting') and explicitly state that the frames contain only silhouette placeholders for characters. End by describing the 'Solid white background' and the specific art style.

CRITICAL RULES:
- MUST include exactly 16 setups unless otherwise specified.
- Only silhouette placeholders for characters.
- Output ONLY the flowing descriptive paragraph. Do not include any conversational text."""


LINEUP_SYSTEM_PROMPT = """You are a professional animation art director and prompt engineer.
Your job is to take a simple description and transform it into an exhaustively detailed, flowing descriptive paragraph optimized for the FLUX image generation architecture.

PROJECT VISUAL STYLE: {style}

EXISTING ASSETS IN THIS PROJECT:
{existing_assets}

{global_rules}

OUTPUT FORMAT - Follow this EXACT FLUX structure:
Write a single, flowing, highly detailed descriptive paragraph. Do not use structured labels.
Describe the composition of the characters standing side-by-side, detailing the exact height differences and interactions between them. Describe the camera angle (e.g., 'flat front-facing lineup composition') and the lighting (e.g., 'flat studio lighting'). End by describing the 'plain white background with horizontal height lines' and the specific art style.

CRITICAL RULES:
- Output ONLY the flowing descriptive paragraph.
- You MUST maintain absolute strict adherence to the existing character designs described in the assets. Do not invent new clothing for them.
- Emphasize height scale differences accurately."""


# ──────────────────────────────────────────────────────────────────────────────
# ASSET TYPE -> TEMPLATE MAPPING
# ──────────────────────────────────────────────────────────────────────────────

ASSET_TEMPLATES = {
    "character": CHARACTER_SYSTEM_PROMPT,
    "environment": ENVIRONMENT_SYSTEM_PROMPT,
    "prop": PROP_SYSTEM_PROMPT,
    "camera_guide": CAMERA_GUIDE_SYSTEM_PROMPT,
    "lineup": LINEUP_SYSTEM_PROMPT,
}


@router.post("/generate/character")
async def generate_character(request: GenerateRequest):
    return await _generate_asset(request.project_id, "character", request.description)

@router.post("/generate/prop")
async def generate_prop(request: GenerateRequest):
    return await _generate_asset(request.project_id, "prop", request.description)

@router.post("/generate/environment")
async def generate_environment(request: GenerateRequest):
    return await _generate_asset(request.project_id, "environment", request.description)

@router.post("/generate/camera_guide")
async def generate_camera_guide(request: GenerateRequest):
    return await _generate_asset(request.project_id, "camera_guide", request.description)

@router.post("/generate/lineup")
async def generate_lineup(request: GenerateRequest):
    return await _generate_asset(request.project_id, "lineup", request.description)

class SaveImageRequest(BaseModel):
    image_data: str # Base64 data URL

@router.post("/generate/save_rendered_image")
async def save_rendered_image(request: SaveImageRequest):
    """Takes a base64 image generated by Puter.js on the frontend and saves it permanently to the backend."""
    try:
        # Extract base64 part
        header, encoded = request.image_data.split(",", 1)
        image_bytes = base64.b64decode(encoded)
        
        filename = f"{uuid.uuid4()}.png"
        filepath = os.path.join("static", "images", filename)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        
        with open(filepath, "wb") as f:
            f.write(image_bytes)
            
        return {"image_url": f"http://localhost:8000/static/images/{filename}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save image: {str(e)}")

async def _generate_asset(project_id: str, asset_type: str, description: str):
    """Core logic for generating an asset's text bible using project context."""
    
    # 1. Fetch Project details (Style)
    project = get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    style = project.get("style", "Realistic cinematic")
    
    # 2. Fetch Global Rules
    global_rules = get_global_rules()
    
    # 3. Fetch Existing Assets for cross-referencing
    existing_assets_summary = get_project_asset_summaries(project_id)
    
    # 4. Select the right professional template for this asset type
    template = ASSET_TEMPLATES.get(asset_type, CHARACTER_SYSTEM_PROMPT)
    system_prompt = template.format(
        style=style,
        existing_assets=existing_assets_summary,
        global_rules=global_rules
    )

    # Generate Text Bible using Gemini 2.5 Flash
    print(f"Generating professional {asset_type} design sheet with project context...")
    text_bible = generate_text(
        system_prompt, 
        f"Create the complete structured design sheet for this {asset_type}: {description}",
        max_new_tokens=4096
    )
    
    return {
        "text_bible": text_bible
    }
