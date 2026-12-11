import { useEffect } from 'react';
import { useStudioStore } from '../../store/useStudioStore';
import { LeftDrawer } from './LeftDrawer';
import { MultiTrackTimeline } from './MultiTrackTimeline';
import { PreviewCanvas } from './PreviewCanvas';
import { RightInspector } from './RightInspector';

export function EditorWorkspaceView() {
  const {
    activeProject,
    isPlaying,
    playheadSec,
    selectedClipId,
    setPlayheadSec,
    setIsPlaying,
    splitClipAtPlayhead,
    rippleDeleteClip,
    undo,
    redo,
    setActiveTab,
    setCanvasTool,
    swapFgBgColors,
  } = useStudioStore();

  // 60fps requestAnimationFrame playback ticker
  useEffect(() => {
    if (!isPlaying || !activeProject) return;
    let frameId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const next = playheadSec + dt;
      const maxDur = activeProject.timeline.durationSec || 0;
      if (maxDur > 0 && next >= maxDur) {
        setPlayheadSec(maxDur);
        setIsPlaying(false);
        return;
      }
      setPlayheadSec(next);
      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, playheadSec, activeProject?.timeline.durationSec]);

  // Desktop NLE Keyboard Shortcuts: Space (Play/Pause), S (Split), Del (Ripple Delete), Ctrl+Z / Ctrl+Shift+Z
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(!isPlaying);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        splitClipAtPlayhead();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        rippleDeleteClip(selectedClipId);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'v') setCanvasTool('select');
        else if (key === 'c') setCanvasTool('crop');
        else if (key === 'm') setCanvasTool('mask');
        else if (key === 'b') setCanvasTool('brush');
        else if (key === 'e') setCanvasTool('eraser');
        else if (key === 'i') setCanvasTool('eyedropper');
        else if (key === 't') setCanvasTool('text');
        else if (key === 'h') setCanvasTool('hand');
        else if (key === 'x') swapFgBgColors();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlaying,
    selectedClipId,
    setIsPlaying,
    splitClipAtPlayhead,
    rippleDeleteClip,
    undo,
    redo,
    setCanvasTool,
    swapFgBgColors,
  ]);

  if (!activeProject) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-sm text-studio-secondary">
        <p>Open a project from the Dashboard to launch the Hybrid Multi-Track Editor.</p>
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="px-4 py-2 text-xs font-medium bg-studio-blue text-white rounded-lg"
        >
          Go to Projects
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 flex overflow-hidden min-h-0">
        <LeftDrawer />
        <PreviewCanvas />
        <RightInspector />
      </div>
      <MultiTrackTimeline />
    </div>
  );
}
