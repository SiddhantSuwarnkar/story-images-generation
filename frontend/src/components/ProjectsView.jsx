import { useState, useEffect } from 'react'

export default function ProjectsView({ onSelectProject }) {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectStyle, setNewProjectStyle] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    fetchProjects()
  }, [])

  const fetchProjects = async () => {
    try {
      const res = await fetch('/projects')
      const data = await res.json()
      setProjects(data.projects || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setIsCreating(true)
    try {
      const res = await fetch('/projects/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newProjectName, style: newProjectStyle })
      })
      const data = await res.json()
      if (data.project_id) {
        setNewProjectName('')
        setNewProjectStyle('')
        fetchProjects()
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="view-container">
      <h1>Project Hub</h1>
      <p>Select an existing project or create a new world to begin.</p>

      <div className="grid grid-2" style={{ marginTop: '2rem' }}>
        
        {/* Create Project Panel */}
        <div className="glass-panel">
          <h3>Create New Project</h3>
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Project Name</label>
              <input 
                type="text" 
                required 
                placeholder="e.g. Neon Genesis"
                value={newProjectName}
                onChange={e => setNewProjectName(e.target.value)}
              />
            </div>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Art Style</label>
              <textarea 
                required 
                rows="3"
                placeholder="e.g. Retro 90s Anime, cel-shaded, vibrant neon colors"
                value={newProjectStyle}
                onChange={e => setNewProjectStyle(e.target.value)}
              ></textarea>
            </div>
            <button type="submit" className="btn" disabled={isCreating}>
              {isCreating ? <span className="loader"></span> : 'Create Project'}
            </button>
          </form>
        </div>

        {/* Project List */}
        <div>
          <h3>Existing Projects</h3>
          {loading ? (
            <p>Loading projects...</p>
          ) : projects.length === 0 ? (
            <p className="glass-panel">No projects found. Create one to start!</p>
          ) : (
            <div className="grid grid-2">
              {projects.map(proj => (
                <div 
                  key={proj.id} 
                  className="glass-panel" 
                  style={{ cursor: 'pointer', transition: 'all 0.2s', borderLeft: '4px solid var(--primary)' }}
                  onClick={() => onSelectProject(proj)}
                >
                  <h4 style={{ color: 'white', marginBottom: '8px' }}>{proj.name}</h4>
                  <p style={{ fontSize: '0.85rem', marginBottom: 0 }}>{proj.style}</p>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
