# 🪐 World Engine (Visual RAG Pipeline)

World Engine is a professional **Visual Retrieval-Augmented Generation (RAG) Pipeline** designed for animation, comic, and pre-production storyboard artists. It ensures absolute character, prop, and environment consistency across AI image generations by utilizing a dual-agent architecture backed by a vector database.

## 🧠 How It Works

Stateless image generation models (like Imagen 3, FLUX, or Midjourney) have "zero memory"—they cannot remember what a character looked like in the previous frame. World Engine solves this by splitting the workload:

1. **The Art Director (Gemini 2.5 Flash Text API):** Acts as the brains of the operation. It takes a simple user prompt (e.g., "Rohan waving his hand") and queries a **ChromaDB Vector Database**. It retrieves the exact, immutable "Master Bible" description of Rohan (skin hex codes, exact clothing materials, facial structure) and generates a massive, highly-structured Master Prompt.
2. **The Canvas Artist (Imagen 3 / Puter / Pollinations):** Acts as the renderer. It receives the exhaustively detailed Master Prompt and renders the image. Because the prompt is mathematically identical in its descriptions every single time, the generated character remains perfectly consistent across different shots and scenes.

## 🚀 Features

- **Character & Prop Vault:** Build and save immutable master descriptions of characters, environments, and props.
- **Semantic Vector Search:** Powered by `ChromaDB`. The engine automatically retrieves relevant character details based on the context of your storyboard frame.
- **Multi-Model Support:** Easily switch between Google's Direct Gemini API, Puter.js (Nano Banana, DALL-E 3), and Pollinations AI (FLUX) via the UI.
- **Voice-to-Text Dictation:** Built-in Web Speech API support to dictate complex visual descriptions without typing.
- **Glassmorphism UI:** A sleek, premium dark-mode frontend built with React and Vite.

## 🛠️ Tech Stack

- **Backend:** Python, FastAPI, ChromaDB, Google Generative AI SDK (Gemini 2.5 Flash)
- **Frontend:** React, Vite, Vanilla CSS
- **Integrations:** Puter.js, Pollinations AI

## 📦 Installation & Setup

1. **Clone the repository**
2. **Setup the Backend (FastAPI)**
   ```bash
   pip install -r requirements.txt
   ```
3. **Configure Environment Variables**
   Create a `.env` file in the root directory and add your Google Gemini API Key (used for the text generation and semantic RAG pipeline):
   ```env
   GEMINI_API_KEY=your_google_api_key_here
   ```
4. **Setup the Frontend (React)**
   ```bash
   cd frontend
   npm install
   ```

## 🚀 Running Locally

To run both the backend and frontend simultaneously, simply execute the included batch script from the root directory:

```bash
.\run.bat
```

- The FastAPI backend will run on `http://localhost:8000`
- The Vite frontend will run on `http://localhost:5173`

## 🤝 Contributing
Contributions, issues, and feature requests are welcome!

## 📜 License
MIT License
