import { useState, useEffect } from 'react'
import { Copy, CheckCircle, RefreshCcw, Image as ImageIcon, Mic } from 'lucide-react'
import puter from '@heyputer/puter.js'

export default function StoryFrameView({ project }) {
  const [frameAction, setFrameAction] = useState('')
  const [cameraAngle, setCameraAngle] = useState('Cinematic default angle')
  const [previousContext, setPreviousContext] = useState('')
  const [selectedAssets, setSelectedAssets] = useState([])
  const [availableAssets, setAvailableAssets] = useState([])
  const [copied, setCopied] = useState(false)
  
  const [isGenerating, setIsGenerating] = useState(false)
  const [result, setResult] = useState(null)
  const [isRenderingImage, setIsRenderingImage] = useState(false)
  const [renderedImageUrl, setRenderedImageUrl] = useState(null)
  const [isCommitting, setIsCommitting] = useState(false)
  const [seed, setSeed] = useState(42)
  const [selectedModel, setSelectedModel] = useState("pollinations-flux")
  const [renderStatus, setRenderStatus] = useState('')
  const [isListening, setIsListening] = useState(false)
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
      // Flatten assets into a single array
      const flatAssets = []
      if (data) {
        Object.keys(data).forEach(type => {
          if (Array.isArray(data[type])) {
            data[type].forEach(id => flatAssets.push({ id, type, name: id.replace(`${project.id}_`, '') }))
          }
        })
      }
      setAvailableAssets(flatAssets)
    } catch (err) {
      console.error(err)
    }
  }

  const toggleAsset = (assetId) => {
    if (selectedAssets.includes(assetId)) {
      setSelectedAssets(selectedAssets.filter(id => id !== assetId))
    } else {
      setSelectedAssets([...selectedAssets, assetId])
    }
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    if (selectedAssets.length === 0) {
      alert("Please select at least one asset to fuse.")
      return
    }
    
    setIsGenerating(true)
    setResult(null)
    setCopied(false)
    setRenderedImageUrl(null)
    
    try {
      const res = await fetch('/story/generate-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: project.id,
          frame_action: frameAction,
          target_assets: selectedAssets,
          camera_angle: cameraAngle,
          previous_frame_context: previousContext || "None"
        })
      })
      const data = await res.json()
      if (res.ok) {
        setResult(data)
        if (data.inherited_seed) {
          setSeed(data.inherited_seed)
        }
      } else {
        alert(data.detail || "Error generating frame")
      }
    } catch (err) {
      console.error(err)
      alert("Error generating story frame prompt.")
    } finally {
      setIsGenerating(false)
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
      setFrameAction(prev => prev ? prev + ' ' + transcript : transcript);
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

  const handleCopy = () => {
    if (result && result.fused_prompt) {
      navigator.clipboard.writeText(result.fused_prompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleRenderImage = async () => {
    if (!result || !result.fused_prompt) return;
    setIsRenderingImage(true);
    setRenderStatus('Rendering with Puter...');
    try {
      const subject = result.fused_prompt;
      const camera = "Cinematic storyboard angle, dynamic composition";
      const lighting = "Dramatic cinematic lighting, high contrast";
      const style = project.style || "Clean 2D vector art, comic book illustration, flat cell-shaded colors, dark comic book style";
      const background = "Detailed environment, atmospheric depth";
      const basePrompt = `Subject: ${subject}. Camera & Angle: ${camera}. Lighting: ${lighting}. Style: ${style}. Background: ${background}.`;

      let base64Data = "";

      if (selectedModel === "direct-gemini-api") {
        setRenderStatus('Art Director is expanding your prompt...');
        // 1. Hit the Gemini Text API first
        const textRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=YOUR_GEMINI_API_KEY', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: "You are an expert art director. Expand the user's concept into a detailed, comma-separated image generation prompt. Include the subject, camera angle, lighting, aesthetic style, and specify a cinematic background for a storyboard panel." }] },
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
        let height = 576; // Storyboards are 16:9

        const payload = {
          prompt: basePrompt,
          width: width,
          height: height,
          nologo: true,
          ...(inheritedSeed ? { seed: parseInt(inheritedSeed) } : {})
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
      const res = await fetch('/story/save_rendered_frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_data: base64Data, project_id: project.id })
      })
      const data = await res.json()
      if (res.ok) {
        setRenderedImageUrl(data.image_url)
        setRenderStatus('')
        
        // Add to savedFrames locally to update UI
        setSavedFrames(prev => {
          const newFrame = { id: Date.now().toString(), url: data.image_url };
          return [...prev, newFrame];
        })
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

  const handleCommit = async () => {
    if (!result || !result.fused_prompt) return;
    setIsCommitting(true);
    try {
      const frameName = `Frame_${new Date().getTime()}`;
      const res = await fetch('/db/commit-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: project.id,
          asset_name: frameName,
          asset_type: "story_frame",
          final_prompt_bible: result.fused_prompt,
          image_url: renderedImageUrl,
          seed: seed ? parseInt(seed) : null
        })
      });
      if (res.ok) {
        alert("Story frame committed to library!");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="view-container">
      <h1>Story Frame Director</h1>
      <p>Select characters, props, and environments to fuse together into a single master scene prompt.</p>

      <div className="grid grid-2" style={{ marginTop: '2rem' }}>
        
        {/* Input Panel */}
        <div className="glass-panel">
          <h3>Director's Configuration</h3>
          <form onSubmit={handleGenerate}>
            
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Target Assets to Fuse</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {availableAssets.length === 0 ? (
                  <span style={{ fontSize: '0.85rem', color: '#f87171' }}>No assets found. Create some in the Asset Builder first!</span>
                ) : (
                  availableAssets.map(asset => (
                    <div 
                      key={asset.id}
                      onClick={() => toggleAsset(asset.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '20px',
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        background: selectedAssets.includes(asset.id) ? 'var(--primary)' : 'rgba(255,255,255,0.1)',
                        border: `1px solid ${selectedAssets.includes(asset.id) ? 'var(--primary)' : 'var(--glass-border)'}`,
                        transition: 'all 0.2s'
                      }}
                    >
                      {asset.name}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ color: 'var(--text-muted)' }}>Frame Action (What is happening?)</label>
                <button type="button" className="btn btn-secondary" onClick={handleDictate} style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Mic size={14} color={isListening ? "#ef4444" : "currentColor"} /> 
                  {isListening ? "Listening..." : "Dictate"}
                </button>
              </div>
              <textarea 
                required 
                rows="2"
                placeholder="e.g. Rohan is firing his blaster while ducking behind a crate."
                value={frameAction}
                onChange={e => setFrameAction(e.target.value)}
              ></textarea>
            </div>
            
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Camera Angle & Lighting</label>
              <input 
                type="text" 
                placeholder="e.g. Low angle, dynamic neon lighting"
                value={cameraAngle}
                onChange={e => setCameraAngle(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Previous Frame Context (Optional)</label>
              <input 
                type="text" 
                placeholder="e.g. He just jumped out of a window"
                value={previousContext}
                onChange={e => setPreviousContext(e.target.value)}
              />
            </div>
            
            <button type="submit" className="btn" disabled={isGenerating || availableAssets.length === 0}>
              {isGenerating ? <span className="loader"></span> : 'Generate Fused Prompt'}
            </button>
          </form>
        </div>

        {/* Result Panel */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3>Final Master Prompt</h3>
          {!result && !isGenerating && (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', textAlign: 'center' }}>
              Configure the shot and generate to see the fused prompt output.
            </div>
          )}
          {isGenerating && (
             <div style={{ display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
             <span className="loader" style={{ width: '40px', height: '40px', marginBottom: '1rem' }}></span>
             <p>Director AI is fusing the assets...</p>
           </div>
          )}
          {result && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              
              {/* Image Preview Block */}
              {isRenderingImage && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)', padding: '2rem', borderRadius: '8px', marginBottom: '1rem', color: 'var(--accent)' }}>
                  <span className="loader" style={{ width: '30px', height: '30px', marginBottom: '1rem' }}></span>
                  <p style={{fontSize: '0.9rem'}}>{renderStatus}</p>
                </div>
              )}
              {renderStatus && !isRenderingImage && (
                <div style={{ color: renderStatus.includes('Limit') || renderStatus.includes('Error') ? '#ef4444' : 'inherit', fontSize: '0.85rem', marginBottom: '1rem', textAlign: 'center' }}>
                  {renderStatus}
                </div>
              )}
              {renderedImageUrl && !isRenderingImage && (
                <img src={renderedImageUrl} alt="Rendered Concept" style={{ width: '100%', maxHeight: '400px', objectFit: 'contain', borderRadius: '8px', marginBottom: '1rem', background: '#000' }} />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Master Prompt:</span>
                <div style={{ display: 'flex', gap: '8px' }}>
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
                  <button className="btn btn-secondary" onClick={handleGenerate} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    <RefreshCcw size={14} /> Regenerate
                  </button>
                  <button className="btn" onClick={handleRenderImage} disabled={isRenderingImage} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    <ImageIcon size={14} /> {renderedImageUrl ? 'Re-render Image' : 'Render Image'}
                  </button>
                  <button className="btn btn-secondary" onClick={handleCommit} disabled={isCommitting || !result} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    {isCommitting ? 'Saving...' : 'Save to DB'}
                  </button>
                  <button className="btn btn-secondary" onClick={handleCopy} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    {copied ? <><CheckCircle size={14} color="#4ade80" /> Copied</> : <><Copy size={14} /> Copy Prompt</>}
                  </button>
                </div>
              </div>

              {/* Advanced Options Toggle */}
              <div style={{ marginBottom: '1rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                <button 
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  style={{ width: '100%', background: 'transparent', border: 'none', padding: '10px 16px', color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                >
                  <span>Advanced Configuration</span>
                  <span>{showAdvanced ? '▼' : '▶'}</span>
                </button>
                {showAdvanced && (
                  <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Aspect Ratio</label>
                      <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)} style={{ padding: '6px', fontSize: '0.85rem' }}>
                        <option value="16:9">16:9 (Cinematic)</option>
                        <option value="1:1">1:1 (Square Asset)</option>
                        <option value="3:4">3:4 (Portrait Card)</option>
                        <option value="9:16">9:16 (Vertical Story)</option>
                        <option value="4:3">4:3 (Classic TV)</option>
                        <option value="3:2">3:2 (Photography)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Seed Lock (Consistency)</label>
                      <input type="number" value={seed} onChange={e => setSeed(e.target.value)} style={{ padding: '6px', fontSize: '0.85rem' }} />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Image-to-Image Reference Layout (Img2Img)</label>
                      <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'block', width: '100%', fontSize: '0.85rem', color: 'var(--text-light)', background: 'rgba(0,0,0,0.2)', padding: '8px', borderRadius: '4px' }} />
                      {referenceImage && <span style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: '4px', display: 'block' }}>Loaded: {referenceImage.name}</span>}
                    </div>
                  </div>
                )}
              </div>

              <textarea 
                readOnly
                value={result.fused_prompt}
                style={{ 
                  flex: 1, 
                  background: 'rgba(0,0,0,0.5)', 
                  padding: '16px', 
                  borderRadius: '8px', 
                  fontSize: '0.85rem', 
                  color: '#a1a1aa',
                  fontFamily: 'monospace',
                  resize: 'none',
                  minHeight: '200px'
                }}
              />
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
