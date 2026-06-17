import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.routers import assets, db, story, projects
from dotenv import load_dotenv

# Load environment variables from .env file if it exists
load_dotenv()

app = FastAPI(
    title="Dynamic World-Building Engine",
    description="A modular FastAPI backend for dynamic world-building using ChromaDB and Gemini API.",
    version="2.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

# Ensure the static images directory exists before mounting
os.makedirs(os.path.join("static", "images"), exist_ok=True)

# Mount static files directory for serving generated images
app.mount("/static", StaticFiles(directory="static"), name="static")

# Include the routers
app.include_router(projects.router, prefix="/projects", tags=["Projects & Global Rules"])
app.include_router(assets.router, prefix="/assets", tags=["Asset Generation (Pre-Production)"])
app.include_router(db.router, prefix="/db", tags=["Vector Vault (Memory)"])
app.include_router(story.router, prefix="/story", tags=["Story Frame Generation (Production)"])

@app.on_event("startup")
async def startup_event():
    # Validate GEMINI_API_KEY presence
    token = os.environ.get("GEMINI_API_KEY")
    if not token:
        print("WARNING: GEMINI_API_KEY environment variable is not set. Text generation will fail.")
    else:
        print(f"GEMINI_API_KEY loaded ({token[:8]}...)")
        
    # Seed the database with global semantic prompt rules
    from app.services.database import seed_global_rules
    seed_global_rules()
    print("Vector database global rules seeded.")

@app.get("/", tags=["Health"])
def health_check():
    return {"status": "ok", "message": "Dynamic World-Building Engine is running."}
