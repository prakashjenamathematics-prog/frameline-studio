import {
  Cloud,
  Download,
  FileText,
  FolderKanban,
  HelpCircle,
  LogOut,
  Moon,
  Scissors,
  Sun,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useStudioStore, type WorkspaceTab } from '../../store/useStudioStore';

export function StudioHeader() {
  const {
    theme,
    setTheme,
    activeTab,
    setActiveTab,
    activeProject,
    dirtySync,
    savingProject,
    saveActiveProject,
    renameActiveProject,
    setExportModalOpen,
    setGuideOpen,
    user,
    logout,
  } = useStudioStore();

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  const navTabs: { id: WorkspaceTab; label: string; icon: typeof FolderKanban }[] = [
    { id: 'dashboard', label: 'Projects', icon: FolderKanban },
    { id: 'script', label: 'Script', icon: FileText },
    { id: 'characters', label: 'Cast', icon: Users },
    { id: 'editor', label: 'Editor', icon: Scissors },
  ];

  return (
    <header className="h-11 px-3 border-b border-studio-border bg-studio-surface flex items-center justify-between gap-3 shrink-0">
      {/* Brand & Inline Editable Project Title (Photoshop Web style) */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="bg-white rounded px-1.5 py-0.5 border border-studio-border shrink-0 flex items-center"
          title="Return to Projects"
        >
          <img
            src="/frameline-logo.png"
            alt="FrameLine Studio"
            className="h-5 w-auto object-contain"
          />
        </button>
        {activeProject && (
          <>
            <span className="text-studio-border">/</span>
            {editingTitle ? (
              <input
                autoFocus
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={() => {
                  renameActiveProject(draftTitle);
                  setEditingTitle(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    renameActiveProject(draftTitle);
                    setEditingTitle(false);
                  } else if (e.key === 'Escape') {
                    setEditingTitle(false);
                  }
                }}
                className="px-2 py-0.5 text-xs bg-studio-bg border border-studio-blue rounded max-w-[200px]"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(activeProject.title);
                  setEditingTitle(true);
                }}
                title="Click to rename project"
                className="text-xs font-medium text-studio-text hover:text-studio-blue truncate max-w-[200px] text-left"
              >
                {activeProject.title}
              </button>
            )}
            <span className="text-[10px] font-timecode text-studio-muted hidden sm:inline">
              v{activeProject.syncVersion}
            </span>
          </>
        )}
      </div>

      {/* Primary Workspace Tabs */}
      <nav className="flex items-center gap-1 bg-studio-bg p-1 rounded-lg border border-studio-border">
        {navTabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                isActive
                  ? 'bg-studio-panel text-studio-text border border-studio-border'
                  : 'text-studio-secondary hover:text-studio-text'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Actions: Cloud Save, Theme Toggle, Export, Logout */}
      <div className="flex items-center gap-2">
        {activeProject && (
          <>
            <button
              type="button"
              onClick={() => void saveActiveProject()}
              disabled={savingProject}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 ${
                dirtySync
                  ? 'border-amber-600/70 text-amber-400 bg-amber-950/20'
                  : 'border-studio-border text-studio-secondary bg-studio-bg'
              }`}
              title="Sync Project to Cloud"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {savingProject ? 'Syncing...' : dirtySync ? 'Save Sync' : 'Synced'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="px-3 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-md flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text flex items-center gap-1"
          title="Open Unit-by-Unit Guide"
        >
          <HelpCircle className="w-3.5 h-3.5 text-studio-blue" />
          <span className="hidden md:inline">Guide</span>
        </button>

        <button
          type="button"
          aria-label="Toggle Light/Dark Studio Theme"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-1.5 rounded-md border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {user && (
          <button
            type="button"
            onClick={logout}
            title={`Signed in as ${user.email} — Sign Out`}
            className="p-1.5 rounded-md border border-studio-border bg-studio-bg text-studio-secondary hover:text-red-400"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
}
