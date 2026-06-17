import { useState, useEffect } from 'react'
import { CheckCircle } from 'lucide-react'

export default function SettingsView() {
  const [rules, setRules] = useState('')
  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)

  useEffect(() => {
    fetchRules()
  }, [])

  const fetchRules = async () => {
    try {
      const res = await fetch('/projects/rules')
      const data = await res.json()
      setRules(data.rules || '')
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setIsSaving(true)
    setShowSuccess(false)
    try {
      const res = await fetch('/projects/rules/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules })
      })
      if (res.ok) {
        setShowSuccess(true)
        setTimeout(() => setShowSuccess(false), 3000)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="view-container">
      <h1>Engine Settings</h1>
      <p>Configure the global prompt locking rules that the Gemini Director AI will always obey.</p>

      <div className="glass-panel" style={{ marginTop: '2rem', maxWidth: '800px' }}>
        <h3>Global Prompt Rules</h3>
        <p style={{ fontSize: '0.82rem' }}>
          These rules are permanently stored in ChromaDB and injected into every generation as immutable system instructions. Use this to enforce formatting, negative prompts, and universal art direction across all projects.
        </p>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}><span className="loader"></span></div>
        ) : (
          <form onSubmit={handleSave}>
            <textarea 
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows="15"
              style={{ fontFamily: 'monospace', fontSize: '0.9rem', lineHeight: '1.5' }}
            ></textarea>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
              <button type="submit" className="btn" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Update Global Rules'}
              </button>
              
              {showSuccess && (
                <span style={{ color: '#4ade80', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.9rem' }}>
                  <CheckCircle size={16} /> Saved to ChromaDB
                </span>
              )}
            </div>
          </form>
        )}
      </div>

      <div className="glass-panel" style={{ marginTop: '2rem', maxWidth: '800px' }}>
        <h3>Puter.js Integration (Image Generation)</h3>
        <p style={{ fontSize: '0.82rem', marginBottom: '1rem' }}>
          By default, the engine uses Puter anonymously, which has a very strict shared IP rate limit (causing "Low Balance" errors). 
          <strong> Creating a free account gives you a massive personal daily credit limit.</strong>
        </p>

        {typeof puter !== 'undefined' ? (
          <div style={{ padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: 'var(--radius-sm)' }}>
            {puter.auth.isSignedIn() ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ color: '#4ade80', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle size={16} /> Authenticated to Puter
                </span>
                <button className="btn btn-secondary" onClick={() => { puter.auth.signOut(); window.location.reload(); }} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                  Sign Out
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Currently running as Anonymous.</span>
                <button className="btn" onClick={async () => { await puter.auth.signIn(); window.location.reload(); }} style={{ padding: '6px 16px', background: '#3b82f6' }}>
                  Sign In / Create Free Account
                </button>
              </div>
            )}
          </div>
        ) : (
          <p style={{ color: '#f87171', fontSize: '0.85rem' }}>Puter.js SDK is not loaded. Check your internet connection.</p>
        )}
      </div>
    </div>
  )
}
