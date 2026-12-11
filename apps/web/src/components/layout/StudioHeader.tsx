import {
  Cloud,
  Download,
  FileText,
  Film,
  FolderKanban,
  HelpCircle,
  LogOut,
  Moon,
  Scissors,
  Sun,
  Users,
} from 'lucide-react';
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
    setExportModalOpen,
    setGuideOpen,
    user,
    logout,
  } = useStudioStore();

  const navTabs: { id: WorkspaceTab; label: string; icon: typeof FolderKanban }[] = [
    { id: 'dashboard', label: 'Projects', icon: FolderKanban },
    { id: 'script', label: 'Story & Script', icon: FileText },
    { id: 'characters', label: 'Cast & Voices', icon: Users },
    { id: 'editor', label: 'Editor', icon: Scissors },
  ];

  return (
    <header className="h-12 px-4 border-b border-studio-border bg-studio-surface flex items-center justify-between gap-4 shrink-0">
      {/* Brand & Active Project */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-7 h-7 rounded-md bg-studio-blue flex items-center justify-center text-white shrink-0">
          <Film className="w-4 h-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight whitespace-nowrap">
          FrameLine Studio
        </span>
        {activeProject && (
          <>
            <span className="text-studio-border">/</span>
            <span className="text-xs text-studio-secondary truncate max-w-[200px]">
              {activeProject.title}
            </span>
            <span className="text-[10px] font-timecode text-studio-muted">
              v{activeProject.syncVersion} · {activeProject.lastEditedByDevice ?? 'web'}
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
