import os
import requests
from fastapi import HTTPException

def get_gemini_key():
    token = os.environ.get("GEMINI_API_KEY")
    if not token:
        raise ValueError("GEMINI_API_KEY environment variable not set.")
    return token

def generate_text(system_prompt: str, user_prompt: str, max_new_tokens=800) -> str:
    """Uses Gemini 2.5 Flash API to generate text."""
    api_key = get_gemini_key()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    
    payload = {
        "systemInstruction": {
            "parts": [{"text": system_prompt}]
        },
        "contents": [
            {"parts": [{"text": user_prompt}]}
        ],
        "generationConfig": {
            "maxOutputTokens": max_new_tokens,
            "temperature": 0.7
        }
    }
    
    try:
        print(f"[LLM] Calling Gemini API with max_tokens={max_new_tokens}...")
        response = requests.post(url, json=payload, headers={"Content-Type": "application/json"}, timeout=120)
        print(f"[LLM] Response status: {response.status_code}")
        
        if response.status_code != 200:
            error_detail = response.text[:500]
            print(f"[LLM] ERROR Response body: {error_detail}")
            raise HTTPException(status_code=502, detail=f"Gemini API returned {response.status_code}: {error_detail}")
        
        data = response.json()
        text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
        
        if not text:
            print(f"[LLM] WARNING: Empty text returned. Full response: {str(data)[:500]}")
            raise HTTPException(status_code=502, detail="Gemini returned an empty response.")
        
        print(f"[LLM] Success! Generated {len(text)} characters.")
        return text
    except HTTPException:
        raise
    except Exception as e:
        print(f"[LLM] EXCEPTION: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Gemini API error: {str(e)}")

