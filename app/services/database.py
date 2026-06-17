import os
import chromadb
import uuid

# Initialize persistent ChromaDB
db_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "chroma_db")
client = chromadb.PersistentClient(path=db_path)

# Collections
projects_collection = client.get_or_create_collection(name="projects")
rules_collection = client.get_or_create_collection(name="prompt_rules")
assets_collection = client.get_or_create_collection(name="world_building_assets")

def seed_global_rules():
    """Seeds professional prompt engineering rules into the DB if they don't exist."""
    rules_id = "global_prompt_rules"
        
    global_rules_content = (
        "GLOBAL PROMPT ENGINEERING RULES:\n\n"
        "STRUCTURE RULES:\n"
        "1. Always output a structured, labeled design sheet. Never write paragraphs or stories.\n"
        "2. Use clear section headers with details as bullet points beneath.\n"
        "3. Every color must be extremely specific (not 'blue' but 'navy blue with teal undertones').\n"
        "4. Every texture must be named (cotton, leather, brushed metal, matte plastic, etc.).\n"
        "5. Every proportion must be relative to something.\n\n"
        "CONSISTENCY RULES:\n"
        "6. All assets in the same project must share the same art direction, color temperature, and design language.\n"
        "7. Character proportions must be specified precisely enough to be reproduced identically across multiple images.\n"
        "8. Use ONLY the uploaded character sheets as character references.\n"
        "9. DO NOT redesign any character.\n"
        "10. DO NOT generate new faces.\n"
        "11. DO NOT reinterpret hairstyles.\n"
        "12. DO NOT modify body proportions.\n"
        "13. DO NOT alter clothing.\n"
        "14. DO NOT change accessories.\n"
        "15. DO NOT change skin tones.\n"
        "16. DO NOT change facial features.\n"
        "17. DO NOT change expressions.\n"
        "18. DO NOT create alternate versions.\n"
        "19. Every character must match the uploaded reference sheets exactly.\n"
        "20. This is a character consistency lineup, not a redesign.\n\n"
        "NEGATIVE PROMPTS (always append):\n"
        "ugly, blurry, deformed, lowres, bad anatomy, bad hands, missing fingers, extra fingers, "
        "disfigured, mutated, watermark, text, signature, cropped, out of frame, worst quality, low quality, "
        "jpeg artifacts, duplicate, morbid, mutilated\n"
    )
    
    rules_collection.upsert(
        documents=[global_rules_content],
        ids=[rules_id]
    )

def update_global_rules(new_rules: str):
    """Updates the global semantic prompt locking rules."""
    rules_id = "global_prompt_rules"
    rules_collection.upsert(
        documents=[new_rules],
        ids=[rules_id]
    )

def get_global_rules() -> str:
    """Retrieves the global semantic prompt locking rules."""
    rules_id = "global_prompt_rules"
    results = rules_collection.get(ids=[rules_id], include=["documents"])
    if results and results.get("documents") and len(results["documents"]) > 0:
        return results["documents"][0]
    return ""

def create_project(name: str, style: str) -> str:
    """Creates a new project and returns its ID."""
    project_id = f"proj_{uuid.uuid4().hex[:8]}"
    projects_collection.add(
        documents=[f"Project: {name} | Style: {style}"],
        metadatas=[{"name": name, "style": style}],
        ids=[project_id]
    )
    return project_id

def get_project(project_id: str) -> dict:
    """Retrieves project metadata by ID."""
    results = projects_collection.get(ids=[project_id], include=["metadatas"])
    if results and results.get("metadatas") and len(results["metadatas"]) > 0:
        return results["metadatas"][0]
    return {}

def get_all_projects() -> list[dict]:
    """Retrieves all projects."""
    results = projects_collection.get(include=["metadatas"])
    
    ids = results.get("ids", [])
    metadatas = results.get("metadatas", [])
    
    projects = []
    for p_id, meta in zip(ids, metadatas):
        proj = dict(meta)
        proj["id"] = p_id
        projects.append(proj)
    return projects

def commit_asset(project_id: str, asset_name: str, asset_type: str, final_prompt_bible: str, image_url: str = None, seed: int = None):
    """Saves an asset to ChromaDB tied to a project, including an optional rendered image and seed."""
    asset_id = f"{project_id}_{asset_name.replace(' ', '_').lower()}"
    metadata = {
        "asset_type": asset_type, 
        "project_id": project_id, 
        "asset_name": asset_name
    }
    if image_url:
        metadata["image_url"] = image_url
    if seed is not None:
        metadata["seed"] = seed
        
    assets_collection.upsert(
        documents=[final_prompt_bible],
        metadatas=[metadata],
        ids=[asset_id]
    )

def get_all_assets(project_id: str = None) -> dict[str, list[str]]:
    """Retrieves all assets, optionally filtered by project_id."""
    where_clause = {"project_id": project_id} if project_id else None
    
    results = assets_collection.get(where=where_clause, include=["metadatas"])
    
    grouped_assets = {"character": [], "prop": [], "environment": [], "lineup": [], "camera_guide": []}
    
    ids = results.get("ids", [])
    metadatas = results.get("metadatas", [])
    
    for asset_id, metadata in zip(ids, metadatas):
        asset_type = metadata.get("asset_type")
        if asset_type in grouped_assets:
            grouped_assets[asset_type].append(asset_id)
            
    return grouped_assets

def get_asset_rules(asset_ids: list[str]) -> dict:
    """Retrieves the bibles and metadata for a list of asset IDs."""
    if not asset_ids:
        return {}
        
    results = assets_collection.get(ids=asset_ids, include=["documents", "metadatas"])
    
    ids = results.get("ids", [])
    documents = results.get("documents", [])
    metadatas = results.get("metadatas", [])
    
    asset_rules = {}
    for asset_id, doc, meta in zip(ids, documents, metadatas):
        asset_rules[asset_id] = {
            "bible": doc,
            "metadata": meta
        }
        
    return asset_rules

def get_project_asset_summaries(project_id: str) -> str:
    """Returns a single string containing a summary of all existing assets in a project to feed to the LLM."""
    where_clause = {"project_id": project_id}
    results = assets_collection.get(where=where_clause, include=["documents", "metadatas"])
    
    if not results or not results.get("documents"):
        return "No existing assets in this project yet."
        
    context_lines = []
    for doc, meta in zip(results["documents"], results["metadatas"]):
        a_type = meta.get("asset_type", "unknown")
        a_name = meta.get("asset_name", "Unknown")
        # We grab the first 200 chars of the bible as a summary to avoid token overflow
        summary = doc[:200] + "..." if len(doc) > 200 else doc
        context_lines.append(f"- [{a_type.upper()}] {a_name}: {summary}")
        
    return "\n".join(context_lines)

