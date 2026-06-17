from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
from app.services.database import create_project, get_all_projects, update_global_rules, get_global_rules

router = APIRouter()

class ProjectCreate(BaseModel):
    name: str
    style: str

class RuleUpdate(BaseModel):
    rules: str

@router.post("/")
async def create_new_project(request: ProjectCreate):
    project_id = create_project(request.name, request.style)
    return {"message": "Project created", "project_id": project_id}

@router.get("/")
async def list_projects():
    return {"projects": get_all_projects()}

@router.post("/rules/update")
async def update_rules(request: RuleUpdate):
    update_global_rules(request.rules)
    return {"message": "Global prompt rules updated successfully."}

@router.get("/rules")
async def fetch_rules():
    return {"rules": get_global_rules()}
