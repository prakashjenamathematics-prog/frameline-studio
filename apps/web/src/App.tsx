import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { AuthScreen } from './components/auth/AuthScreen';
import { CharacterLibraryView } from './components/characters/CharacterLibraryView';
import { DashboardView } from './components/dashboard/DashboardView';
import { EditorWorkspaceView } from './components/editor/EditorWorkspaceView';
import { ExportModal } from './components/export/ExportModal';
import { StudioHeader } from './components/layout/StudioHeader';
import { UnitGuideModal } from './components/guide/UnitGuideModal';
import { ScriptStudioView } from './components/script/ScriptStudioView';
import { useStudioStore } from './store/useStudioStore';

class StudioErrorBoundary extends Component<
  { children: ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }

  static getDerivedStateFromError(err: Error) {
    return { errorMessage: err.message || 'Unexpected rendering error' };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured in state for clean user recovery
  }

  override render() {
    if (this.state.errorMessage) {
      return (
        <div className="min-h-screen bg-studio-bg text-studio-text flex items-center justify-center p-6">
          <div className="max-w-md bg-studio-surface border border-studio-border rounded-xl p-6 space-y-3 text-center">
            <h2 className="text-base font-semibold">FrameLine Studio Recovery</h2>
            <p className="text-xs text-studio-secondary">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('frameline_auth_token');
                window.location.reload();
              }}
              className="px-4 py-2 text-xs font-medium bg-studio-blue text-white rounded-lg"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const {
    user,
    authLoading,
    hydrateSession,
    activeTab,
    activeProject,
    dirtySync,
    syncConflictVersion,
    saveActiveProject,
    subscribeProjectSync,
    reloadActiveProject,
    forceOverwriteCloud,
    notifications,
    dismissNotice,
  } = useStudioStore();

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  // Live SSE Cloud Sync subscription for active project (Web <-> Mobile)
  useEffect(() => {
    if (!activeProject?.id) return;
    return subscribeProjectSync(activeProject.id);
  }, [activeProject?.id, subscribeProjectSync]);

  // Auto-save debounce after 4s of inactivity when dirty
  useEffect(() => {
    if (!activeProject?.id || !dirtySync || syncConflictVersion !== null) return;
    const timer = window.setTimeout(() => {
      void saveActiveProject();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [activeProject?.id, dirtySync, syncConflictVersion, saveActiveProject]);

  if (authLoading && !user) {
    return (
      <div className="min-h-screen bg-studio-bg text-studio-text flex items-center justify-center text-xs text-studio-secondary">
        Loading FrameLine Studio...
      </div>
    );
  }

  if (!user) {
    return (
      <StudioErrorBoundary>
        <AuthScreen />
      </StudioErrorBoundary>
    );
  }

  return (
    <StudioErrorBoundary>
      <div className="h-screen flex flex-col bg-studio-bg text-studio-text overflow-hidden">
      <StudioHeader />

      {syncConflictVersion !== null && (
        <div className="px-4 py-2 bg-amber-950/50 border-b border-amber-700/60 flex items-center justify-between gap-3 text-xs">
          <span>
            Cloud version v{syncConflictVersion} is newer than your local edits. Choose how to sync:
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void reloadActiveProject()}
              className="px-2.5 py-1 rounded bg-studio-blue text-white font-medium"
            >
              Load Cloud v{syncConflictVersion}
            </button>
            <button
              type="button"
              onClick={() => void forceOverwriteCloud()}
              className="px-2.5 py-1 rounded border border-amber-600 text-amber-200"
            >
              Overwrite with Mine
            </button>
          </div>
        </div>
      )}

      {activeTab === 'dashboard' && <DashboardView />}
      {activeTab === 'script' && <ScriptStudioView />}
      {activeTab === 'characters' && <CharacterLibraryView />}
      {activeTab === 'editor' && <EditorWorkspaceView />}

      <ExportModal />
      <UnitGuideModal />

      {/* Minimal Matte Toast Notifications */}
      {notifications.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {notifications.map((notice) => (
            <div
              key={notice.id}
              onClick={() => dismissNotice(notice.id)}
              className={`cursor-pointer px-3.5 py-2.5 rounded-lg border text-xs shadow-lg ${
                notice.tone === 'error'
                  ? 'bg-red-950/90 border-red-800 text-red-200'
                  : notice.tone === 'success'
                  ? 'bg-studio-panel border-emerald-700 text-studio-text'
                  : 'bg-studio-panel border-studio-border text-studio-text'
              }`}
            >
              {notice.message}
            </div>
          ))}
        </div>
      )}
      </div>
    </StudioErrorBoundary>
  );
}

export default App;
