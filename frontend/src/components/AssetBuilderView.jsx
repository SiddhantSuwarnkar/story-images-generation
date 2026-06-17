import { useState, useEffect } from 'react'
import { Save, Copy, CheckCircle, Mic, RefreshCcw, Image as ImageIcon } from 'lucide-react'
import puter from '@heyputer/puter.js'

export default function AssetBuilderView({ project }) {
  const [assetType, setAssetType] = useState('character')
  const [description, setDescription] = useState('')
  const [assetName, setAssetName] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isCommitting, setIsCommitting] = useState(false)
  const [currentAsset, setCurrentAsset] = useState(null)
  const [savedAssets, setSavedAssets] = useState({ character: [], prop: [], environment: [], lineup: [], camera_guide: [] })
  const [copied, setCopied] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [isRenderingImage, setIsRenderingImage] = useState(false)
  const [renderedImageUrl, setRenderedImageUrl] = useState(null)
  const [seed, setSeed] = useState(42)
  const [selectedModel, setSelectedModel] = useState("pollinations-flux")
  const [renderStatus, setRenderStatus] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [referenceImage, setReferenceImage] = useState(null)
  const [referenceImageBase64, setReferenceImageBase64] = useState(null)

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setReferenceImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result.split(',')[1];
        setReferenceImageBase64({
          data: base64String,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    } else {
      setReferenceImage(null);
      setReferenceImageBase64(null);
    }
  };

  useEffect(() => {
    if (project) {
      fetchAssets()
    }
  }, [project])

  const fetchAssets = async () => {
    try {
      const res = await fetch(`/db/assets?project_id=${project.id}`)
      const data = await res.json()
      setSavedAssets(data || { character: [], prop: [], environment: [], lineup: [], camera_guide: [] })
    } catch (err) {
      console.error(err)
    }
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    setIsGenerating(true)
    setCurrentAsset(null)
    setCopied(false)
    setRenderedImageUrl(null)
    setRenderStatus('')
    try {
      const res = await fetch(`/assets/generate/${assetType}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: project.id, description })
      })
      const data = await res.json()
      if (res.ok && data.text_bible) {
        setCurrentAsset(data)
      } else {
        const errorMsg = data.detail || data.message || 'Unknown error from backend.'
        alert(`Generation failed: ${errorMsg}`)
        console.error("Backend error:", data)
      }
    } catch (err) {
      console.error(err)
      alert(`Network error: ${err.message}`)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCommit = async () => {
    if (!assetName || !currentAsset) return
    setIsCommitting(true)
    try {
      const res = await fetch('/db/commit-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: project.id,
          asset_name: assetName,
          asset_type: assetType,
          final_prompt_bible: currentAsset.text_bible,
          image_url: renderedImageUrl,
          seed: seed ? parseInt(seed) : null
        })
      })
      if (res.ok) {
        alert("Asset committed to library!")
        fetchAssets()
        setCurrentAsset(null)
        setDescription('')
        setAssetName('')
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsCommitting(false)
    }
  }

  const handleCopy = () => {
    if (currentAsset && currentAsset.text_bible) {
      navigator.clipboard.writeText(currentAsset.text_bible)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleDictate = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Your browser does not support Speech Recognition. Try Chrome or Edge.");
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setDescription(prev => prev ? prev + ' ' + transcript : transcript);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  }

  const handleRenderImage = async () => {
    if (!currentAsset || !currentAsset.text_bible) return;
    setIsRenderingImage(true);
    try {
      const subject = currentAsset.text_bible;
      const camera = "Medium shot, perfectly centered, uncropped";
      const lighting = "Flat studio lighting, clear visibility";
      const style = project.style || "Clean 2D vector art, comic book illustration, flat cell-shaded colors, dark comic book style";
      const background = "Solid white background, isolated presentation";
      const basePrompt = `Subject: ${subject}. Camera & Angle: ${camera}. Lighting: ${lighting}. Style: ${style}. Background: ${background}.`;

      let base64Data = "";

      if (selectedModel === "direct-gemini-api") {
        setRenderStatus('Art Director is expanding your prompt...');
        // 1. Hit the Gemini Text API first
        const textRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=YOUR_GEMINI_API_KEY', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: "You are an expert art director. Expand the user's concept into a detailed, comma-separated image generation prompt. Include the subject, camera angle, lighting, aesthetic style, and specify a clean white background for an asset library." }] },
            contents: [{ parts: [{ text: basePrompt }] }]
          })
        });
        const textData = await textRes.json();
        const upgradedPrompt = textData?.candidates?.[0]?.content?.parts?.[0]?.text || basePrompt;
        
        setRenderStatus('Rendering with Official Gemini API...');
        // 2. Hit the Gemini Image API
        const contentsArray = [{ text: upgradedPrompt }];
        if (referenceImageBase64) {
          contentsArray.push({
            inlineData: {
              data: referenceImageBase64.data,
              mimeType: referenceImageBase64.mimeType
            }
          });
        }

        const geminiRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=YOUR_GEMINI_API_KEY', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: contentsArray }],
            generationConfig: { 
              responseModalities: ["IMAGE"], 
              aspectRatio: aspectRatio,
              ...(seed ? { seed: parseInt(seed) } : {})
            }
          })
        });
        let geminiData = null;
        try {
          geminiData = await geminiRes.json();
        } catch(e) {
          throw new Error(`Gemini API HTTP ${geminiRes.status}: Unable to parse JSON response.`);
        }
        
        const base64String = geminiData?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (geminiRes.ok && base64String) {
          base64Data = "data:image/jpeg;base64," + base64String;
        } else {
          console.error("Gemini API Error Response:", geminiData);
          const apiError = geminiData?.error?.message || `API Error: ${JSON.stringify(geminiData)}`;
          throw new Error(apiError);
        }
      } else if (selectedModel === "pollinations-flux") {
        setRenderStatus('Rendering with Pollinations AI (Unlimited)...');
        
        let width = 1024;
        let height = 1024;
        if (aspectRatio === "16:9") { width = 1024; height = 576; }
        else if (aspectRatio === "9:16") { width = 576; height = 1024; }
        else if (aspectRatio === "4:3") { width = 1024; height = 768; }
        else if (aspectRatio === "3:4") { width = 768; height = 1024; }
        else if (aspectRatio === "3:2") { width = 1024; height = 683; }

        const payload = {
          prompt: basePrompt,
          width: width,
          height: height,
          nologo: true,
          ...(seed ? { seed: parseInt(seed) } : {})
        };

        const response = await fetch('https://image.pollinations.ai/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        if (!response.ok) throw new Error("Pollinations API failed");
        const blob = await response.blob();
        
        base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

      } else {
        setRenderStatus('Rendering with Puter...');
        // Generate with Puter.js
        const imageElement = await puter.ai.txt2img(basePrompt, { model: selectedModel, aspect_ratio: "16:9" });
        
        // Convert HTMLImageElement to base64
        const canvas = document.createElement('canvas');
        canvas.width = imageElement.naturalWidth || 1024;
        canvas.height = imageElement.naturalHeight || 1024;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imageElement, 0, 0);
        base64Data = canvas.toDataURL('image/png');
      }

      // Send to backend for permanent storage
      const res = await fetch('/assets/generate/save_rendered_image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_data: base64Data })
      })
      const data = await res.json()
      if (res.ok) {
        setRenderedImageUrl(data.image_url)
        setRenderStatus('')
      } else {
        setRenderStatus(data.detail || "Error saving image to backend")
      }
    } catch(err) {
      console.error('Generation failed:', err);
      const errStr = String(err.message || '').toLowerCase();
      if (
        errStr.includes('credit') ||
        errStr.includes('limit') ||
        errStr.includes('quota') ||
        errStr.includes('429')
      ) {
        if (selectedModel === 'direct-gemini-api') {
          setRenderStatus('Google restricts Gemini Image API on free tier. Please select Nano Banana below.');
        } else {
          setRenderStatus('Limit reached for this model! Switch to another model below.');
        }
      } else {
        setRenderStatus(`Image generation error: ${err.message || 'Unknown error. Check browser console.'}`);
      }
    } finally {
      setIsRenderingImage(false)
    }
  }

  return (
    <div className="view-container">
      <h1>Prompt Engineering Studio</h1>
      <p>Generate highly-detailed prompts and save them into the vector database for this project.</p>

      <div className="grid grid-2" style={{ marginTop: '2rem' }}>
        
        {/* Generation Panel */}
        <div className="glass-panel">
          <h3>Generate Detailed Prompt</h3>
          <form onSubmit={handleGenerate}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Asset Type</label>
              <select value={assetType} onChange={e => setAssetType(e.target.value)}>
                <option value="character">Character</option>
                <option value="prop">Prop</option>
                <option value="environment">Environment</option>
                <option value="camera_guide">Storyboard Camera Guide</option>
                <option value="lineup">Comparison Lineup</option>
              </select>
            </div>
            
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ color: 'var(--text-muted)' }}>Base Description</label>
                <button type="button" className={`btn btn-secondary ${isListening ? 'btn-mic-active' : ''}`} onClick={handleDictate} style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Mic size={14} /> 
                  {isListening ? "Listening..." : "Dictate"}
                </button>
              </div>
              <textarea 
                required 
                rows="6"
                placeholder="Describe the asset in plain English..."
                value={description}
                onChange={e => setDescription(e.target.value)}
              ></textarea>
            </div>
            
            <button type="submit" className="btn" disabled={isGenerating}>
              {isGenerating ? <span className="loader"></span> : 'Generate Master Prompt'}
            </button>
          </form>
        </div>

        {/* Preview Panel */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3>Master Prompt Output</h3>
          {!currentAsset && !isGenerating && (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', textAlign: 'center' }}>
              Generate an asset to see the detailed prompt here.
            </div>
          )}
          {isGenerating && (
             <div style={{ display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
             <span className="loader" style={{ width: '40px', height: '40px', marginBottom: '1rem' }}></span>
             <p>Gemini is engineering the prompt...</p>
           </div>
          )}
          {currentAsset && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              
              {/* Image Preview Block */}
               {isRenderingImage && (
                <div className="render-overlay">
                  <span className="loader" style={{ width: '30px', height: '30px', marginBottom: '1rem' }}></span>
                  <p style={{fontSize: '0.85rem', color: 'var(--accent)', marginBottom: 0}}>{renderStatus}</p>
                </div>
              )}
              {renderStatus && !isRenderingImage && (
                <div className={`status-badge ${renderStatus.includes('Limit') || renderStatus.includes('error') || renderStatus.includes('Error') ? 'error' : 'success'}`} style={{ marginBottom: '1rem' }}>
                  {renderStatus}
                </div>
              )}
              {renderedImageUrl && !isRenderingImage && (
                <img src={renderedImageUrl} alt="Rendered Concept" className="image-preview" style={{ marginBottom: '1rem' }} />
              )}

              <div className="toolbar" style={{ justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Master Prompt:</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <select 
                    value={selectedModel} 
                    onChange={e => setSelectedModel(e.target.value)}
                    style={{ padding: '6px 10px', fontSize: '0.75rem', marginBottom: 0, width: 'auto' }}
                    disabled={isRenderingImage}
                  >
                    <option value="pollinations-flux">Pollinations AI (Free Unlimited FLUX)</option>
                    <option value="gemini-2.5-flash-image-preview">[Puter] Nano Banana 1</option>
                    <option value="gemini-3.1-flash-image-preview">[Puter] Nano Banana 2</option>
                    <option value="dall-e-3">[Puter] DALL-E 3</option>
                    <option value="black-forest-labs/flux-schnell">[Puter] FLUX Schnell</option>
                    <option value="black-forest-labs/flux-dev">[Puter] FLUX Dev</option>
                    <option value="direct-gemini-api">Official Gemini API (Requires Billing)</option>
                  </select>
                  <button className="btn btn-secondary" onClick={handleGenerate} style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                    <RefreshCcw size={13} /> Regen
                  </button>
                  <button className="btn" onClick={handleRenderImage} disabled={isRenderingImage} style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                    <ImageIcon size={13} /> {renderedImageUrl ? 'Re-render' : 'Render'}
                  </button>
                  <button className="btn btn-secondary" onClick={handleCopy} style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                    {copied ? <><CheckCircle size={13} color="#34d399" /> Copied</> : <><Copy size={13} /> Copy</>}
                  </button>
                </div>
              </div>

              <div className="collapsible">
                <button 
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="collapsible-header"
                >
                  <span>⚙ Advanced Configuration</span>
                  <span style={{ fontSize: '0.7rem' }}>{showAdvanced ? '▼' : '▶'}</span>
                </button>
                {showAdvanced && (
                  <div className="collapsible-body">
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-dim)', fontSize: '0.78rem', fontWeight: 600 }}>Aspect Ratio</label>
                      <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)} style={{ padding: '8px', fontSize: '0.85rem' }}>
                        <option value="16:9">16:9 (Cinematic)</option>
                        <option value="1:1">1:1 (Square Asset)</option>
                        <option value="3:4">3:4 (Portrait Card)</option>
                        <option value="9:16">9:16 (Vertical Story)</option>
                        <option value="4:3">4:3 (Classic TV)</option>
                        <option value="3:2">3:2 (Photography)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-dim)', fontSize: '0.78rem', fontWeight: 600 }}>Seed Lock</label>
                      <input type="number" value={seed} onChange={e => setSeed(e.target.value)} style={{ padding: '8px', fontSize: '0.85rem' }} />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-dim)', fontSize: '0.78rem', fontWeight: 600 }}>Image-to-Image Reference (Img2Img)</label>
                      <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'block', width: '100%', fontSize: '0.82rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.25)', padding: '10px', borderRadius: 'var(--radius-sm)' }} />
                      {referenceImage && <span style={{ fontSize: '0.72rem', color: 'var(--success)', marginTop: '4px', display: 'block' }}>✓ Loaded: {referenceImage.name}</span>}
                    </div>
                  </div>
                )}
              </div>

              <textarea 
                readOnly
                value={currentAsset.text_bible}
                className="prompt-output"
                style={{ flex: 1, marginBottom: '1rem' }}
              />

              <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                <input 
                  type="text" 
                  placeholder="Asset Name (e.g. Rohan)" 
                  value={assetName}
                  onChange={e => setAssetName(e.target.value)}
                  style={{ marginBottom: 0 }}
                />
                <button className="btn" onClick={handleCommit} disabled={isCommitting || !assetName}>
                  <Save size={18} /> {isCommitting ? 'Saving...' : 'Commit to Vector DB'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved Assets Grid */}
      <h3 style={{ marginTop: '2.5rem', marginBottom: '1rem' }}>Vector Vault</h3>
      <div className="grid grid-3">
        {['character', 'prop', 'environment', 'lineup', 'camera_guide'].map(type => (
          <div key={type} className="glass-panel">
            <div className="section-title">{type.replace('_', ' ')}s</div>
            {savedAssets[type] && savedAssets[type].length > 0 ? (
              <div>
                {savedAssets[type].map(id => {
                  const displayName = id.replace(`${project.id}_`, '').replace(/_/g, ' ')
                  return (
                    <div key={id} className="vault-item">
                      {displayName}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', marginBottom: 0 }}>No {type.replace('_', ' ')}s saved yet.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
