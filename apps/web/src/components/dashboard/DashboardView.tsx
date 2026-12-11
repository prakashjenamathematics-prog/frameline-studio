import {
  ASPECT_RATIO_PRESETS,
  type AspectRatio,
  type LanguageCode,
  PROJECT_TEMPLATES,
  SUPPORTED_LANGUAGES,
  formatDurationMMSS,
} from '@frameline/shared';
import {
  Clock,
  Film,
  FolderOpen,
  Layers,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

export function DashboardView() {
  const {
    projects,
    characters,
    openProject,
    createProject,
    deleteProject,
    setActiveTab,
    loadingLibrary,
  } = useStudioStore();

  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [templateId, setTemplateId] = useState<string>(PROJECT_TEMPLATES[0]?.id ?? '');
  const [scriptLang, setScriptLang] = useState<LanguageCode>('en');
  const [voiceLang, setVoiceLang] = useState<LanguageCode>('en');
  const [subLang, setSubLang] = useState<LanguageCode>('hi');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      await createProject({
        title: title.trim(),
        aspectRatio,
        templateId: templateId || undefined,
        scriptLanguage: scriptLang,
        voiceoverLanguage: voiceLang,
        subtitleLanguage: subLang,
      });
      setShowNewModal(false);
      setTitle('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Your Projects</h1>
            <p className="text-sm text-studio-secondary">
              Create videos up to 20 minutes, edit photos &amp; layers, and sync across Web and Mobile.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('characters')}
              className="px-3.5 py-2 text-xs font-medium bg-studio-surface hover:bg-studio-panel border border-studio-border rounded-lg flex items-center gap-2"
            >
              <Users className="w-4 h-4 text-studio-secondary" />
              Cast &amp; Voices ({characters.length})
            </button>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-lg flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>

        {/* Projects Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-studio-secondary">
              Recent Projects ({projects.length})
            </h2>
          </div>

          {loadingLibrary && projects.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-xl bg-studio-surface border border-studio-border animate-pulse"
                />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="bg-studio-surface border border-studio-border rounded-xl p-8 text-center space-y-3">
              <Film className="w-8 h-8 text-studio-muted mx-auto" />
              <p className="text-sm font-medium">No projects yet</p>
              <p className="text-xs text-studio-secondary">
                Start from a template below or create a blank 20-minute studio timeline.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="group bg-studio-surface border border-studio-border hover:border-studio-blue/60 rounded-xl overflow-hidden flex flex-col transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => void openProject(project.id, 'script')}
                    className="relative h-36 bg-studio-canvas flex items-center justify-center overflow-hidden text-left"
                  >
                    {project.thumbnailUrl ? (
                      <img
                        src={resolveMediaUrl(project.thumbnailUrl)}
                        alt={project.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-studio-muted">
                        <Film className="w-7 h-7" />
                        <span className="text-[11px] font-timecode">{project.aspectRatio}</span>
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-medium bg-studio-bg/90 border border-studio-border rounded">
                      {project.aspectRatio} · {project.fps}fps
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 text-[11px] font-timecode bg-studio-bg/90 border border-studio-border rounded">
                      {formatDurationMMSS(project.durationSec)}
                    </span>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold truncate">{project.title}</h3>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-studio-secondary">
                        <span className="flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" />
                          {project.sceneCount} scenes
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          v{project.syncVersion}
                        </span>
                        <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-studio-panel border border-studio-border">
                          {project.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-studio-borderSubtle">
                      <button
                        type="button"
                        onClick={() => void openProject(project.id, 'script')}
                        className="flex-1 py-1.5 text-xs font-medium bg-studio-panel hover:bg-studio-border/60 border border-studio-border rounded-md"
                      >
                        Script
                      </button>
                      <button
                        type="button"
                        onClick={() => void openProject(project.id, 'editor')}
                        className="flex-1 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-md flex items-center justify-center gap-1"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Open Editor
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${project.title}`}
                        onClick={() => void deleteProject(project.id)}
                        className="p-1.5 text-studio-muted hover:text-red-400 rounded-md border border-transparent hover:border-studio-border"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Studio Templates */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-studio-secondary">
            Starter Templates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROJECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setTemplateId(tpl.id);
                  setAspectRatio(tpl.aspectRatio);
                  setTitle(tpl.name);
                  setShowNewModal(true);
                }}
                className="text-left p-4 bg-studio-surface hover:bg-studio-panel border border-studio-border rounded-xl space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{tpl.name}</span>
                  <span className="text-[10px] font-timecode px-2 py-0.5 rounded bg-studio-bg border border-studio-border">
                    {tpl.aspectRatio}
                  </span>
                </div>
                <p className="text-xs text-studio-secondary line-clamp-2">{tpl.description}</p>
                <div className="flex items-center gap-2 text-[11px] text-studio-muted">
                  <span>Up to {Math.round(tpl.recommendedDurationSec / 60)} min</span>
                  <span>·</span>
                  <span>{tpl.fps} fps</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Create Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg bg-studio-surface border border-studio-border rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">New FrameLine Project</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-xs text-studio-secondary hover:text-studio-text"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-studio-secondary">Project Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Coastal Autonomy Documentary"
                className="w-full px-3 py-2 text-sm bg-studio-bg border border-studio-border rounded-lg focus:outline-none focus:border-studio-blue"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-studio-secondary">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full px-3 py-2 text-sm bg-studio-bg border border-studio-border rounded-lg"
                >
                  {(Object.keys(ASPECT_RATIO_PRESETS) as AspectRatio[]).map((ratio) => (
                    <option key={ratio} value={ratio}>
                      {ASPECT_RATIO_PRESETS[ratio].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-studio-secondary">Template</label>
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-studio-bg border border-studio-border rounded-lg"
                >
                  <option value="">Blank Studio</option>
                  {PROJECT_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-studio-secondary">Script Lang</label>
                <select
                  value={scriptLang}
                  onChange={(e) => setScriptLang(e.target.value as LanguageCode)}
                  className="w-full px-2.5 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-studio-secondary">Voiceover Lang</label>
                <select
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as LanguageCode)}
                  className="w-full px-2.5 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-studio-secondary">Subtitle Lang</label>
                <select
                  value={subLang}
                  onChange={(e) => setSubLang(e.target.value as LanguageCode)}
                  className="w-full px-2.5 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 text-xs font-medium border border-studio-border rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-lg"
              >
                {creating ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
