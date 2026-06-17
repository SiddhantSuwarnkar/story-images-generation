import { useState, useEffect } from 'react'
import { FolderGit2, ImagePlus, Film, Settings, Sparkles } from 'lucide-react'
import ProjectsView from './components/ProjectsView'
import AssetBuilderView from './components/AssetBuilderView'
import StoryFrameView from './components/StoryFrameView'
import SettingsView from './components/SettingsView'

function App() {
  const [currentTab, setCurrentTab] = useState('projects')
  const [activeProject, setActiveProject] = useState(null)

  // Automatically switch tabs if a project is selected
  const handleProjectSelect = (project) => {
    setActiveProject(project)
    setCurrentTab('assets')
  }

  const navItems = [
    { id: 'projects', label: 'Projects', icon: FolderGit2, requiresProject: false },
    { id: 'assets', label: 'Asset Builder', icon: ImagePlus, requiresProject: true },
    { id: 'story', label: 'Story Frames', icon: Film, requiresProject: true },
    { id: 'settings', label: 'Global Rules', icon: Settings, requiresProject: false },
  ]

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <div style={{ 
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, var(--primary), var(--accent))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)'
          }}>
            <Sparkles size={16} color="white" />
          </div>
          <div>
            <h2 style={{ marginBottom: 0 }}>Peblo Engine</h2>
          </div>
        </div>
        <p style={{ fontSize: '0.72rem', marginTop: '2px', marginBottom: '0', color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}>Story Asset Director</p>
        
        {activeProject && (
          <div style={{ 
            marginTop: '1.25rem', 
            padding: '12px 14px', 
            fontSize: '0.82rem',
            background: 'rgba(139, 92, 246, 0.06)',
            border: '1px solid rgba(139, 92, 246, 0.15)',
            borderRadius: 'var(--radius-md)',
          }}>
            <span style={{ color: 'var(--text-dim)', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Active Project</span>
            <br />
            <strong style={{ color: 'var(--primary-hover)', fontSize: '0.9rem' }}>{activeProject.name}</strong>
          </div>
        )}

        <div className="sidebar-nav">
          {navItems.map(item => {
            const disabled = item.requiresProject && !activeProject
            const Icon = item.icon
            return (
              <div 
                key={item.id}
                className={`nav-item ${currentTab === item.id ? 'active' : ''}`}
                onClick={() => !disabled && setCurrentTab(item.id)}
                style={{ opacity: disabled ? 0.35 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </div>
            )
          })}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)' }}>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginBottom: '4px' }}>Powered by</p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 0, fontWeight: 500 }}>Gemini 2.5 Flash + ChromaDB</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="main-content">
        {currentTab === 'projects' && <ProjectsView onSelectProject={handleProjectSelect} />}
        {currentTab === 'assets' && activeProject && <AssetBuilderView project={activeProject} />}
        {currentTab === 'story' && activeProject && <StoryFrameView project={activeProject} />}
        {currentTab === 'settings' && <SettingsView />}
      </div>
    </div>
  )
}

export default App
