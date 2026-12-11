import {
  type CaptionExportMode,
  type ExportFormat,
  type ExportResolution,
  type FrameRate,
  type VideoCodec,
  formatDurationMMSS,
} from '@frameline/shared';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

export function ExportModal() {
  const {
    activeProject,
    exportModalOpen,
    setExportModalOpen,
    startExport,
    activeJobs,
    projectJobs,
    loadProjectJobs,
  } = useStudioStore();

  const [resolution, setResolution] = useState<ExportResolution>(
    activeProject?.exportConfig.resolution ?? '1080p'
  );
  const [fps, setFps] = useState<FrameRate>(activeProject?.exportConfig.fps ?? 30);
  const [format, setFormat] = useState<ExportFormat>(
    activeProject?.exportConfig.format ?? 'mp4'
  );
  const [codec, setCodec] = useState<VideoCodec>(activeProject?.exportConfig.codec ?? 'h264');
  const [captionMode, setCaptionMode] = useState<CaptionExportMode>(
    activeProject?.exportConfig.captionMode ?? 'srt'
  );
  const [includeChapters, setIncludeChapters] = useState(
    activeProject?.exportConfig.includeChapters ?? true
  );
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  useEffect(() => {
    if (exportModalOpen && activeProject) {
      void loadProjectJobs();
    }
  }, [exportModalOpen, activeProject?.id, loadProjectJobs]);

  const recentExports = useMemo(
    () =>
      projectJobs
        .filter((j) => j.type === 'project_export' && j.status === 'completed' && j.result?.outputUrl)
        .slice(0, 3),
    [projectJobs]
  );

  if (!exportModalOpen || !activeProject) return null;

  const currentJob = currentJobId ? activeJobs[currentJobId] : undefined;
  const isBusy = currentJob?.status === 'queued' || currentJob?.status === 'processing';

  const handleExport = async (e: FormEvent) => {
    e.preventDefault();
    const job = await startExport({
      resolution,
      fps,
      format,
      codec,
      captionMode,
      includeChapters,
      normalizeLoudnessLufs: -14,
    });
    if (job) {
      setCurrentJobId(job.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-studio-surface border border-studio-border rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-studio-blue" />
            <div>
              <h2 className="text-base font-semibold">Cloud FFmpeg Export</h2>
              <p className="text-[11px] text-studio-secondary">
                Duration: {formatDurationMMSS(activeProject.timeline.durationSec)} · -14 LUFS audio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExportModalOpen(false)}
            className="text-studio-muted hover:text-studio-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleExport} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-studio-secondary">Resolution</span>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as ExportResolution)}
                className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
                <option value="2k">2K QHD</option>
                <option value="4k">4K UHD</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-studio-secondary">Frame Rate</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as FrameRate)}
                className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                <option value={24}>24 fps (Cinema)</option>
                <option value={30}>30 fps (Standard)</option>
                <option value={60}>60 fps (Smooth)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-studio-secondary">Container</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ExportFormat)}
                className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                <option value="mp4">MP4</option>
                <option value="mov">MOV</option>
                <option value="webm">WebM</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-studio-secondary">Codec</span>
              <select
                value={codec}
                onChange={(e) => setCodec(e.target.value as VideoCodec)}
                className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                <option value="h264">H.264</option>
                <option value="h265">H.265 (HEVC)</option>
                <option value="vp9">VP9</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <label className="space-y-1">
              <span className="text-xs text-studio-secondary">Subtitles</span>
              <select
                value={captionMode}
                onChange={(e) => setCaptionMode(e.target.value as CaptionExportMode)}
                className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                <option value="srt">Sidecar .SRT</option>
                <option value="vtt">Sidecar .VTT</option>
                <option value="burn_in">Burn-in + .SRT</option>
                <option value="none">None</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs text-studio-secondary pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeChapters}
                onChange={(e) => setIncludeChapters(e.target.checked)}
              />
              Embed Chapter Markers
            </label>
          </div>

          {currentJob && (
            <div className="p-3 bg-studio-bg border border-studio-border rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5">
                  {currentJob.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin text-studio-blue" />
                  )}
                  {currentJob.stageLabel}
                </span>
                <span className="font-timecode">{currentJob.progress}%</span>
              </div>
              <div className="h-1.5 bg-studio-surface rounded-full overflow-hidden">
                <div
                  className="h-full bg-studio-blue transition-all"
                  style={{ width: `${currentJob.progress}%` }}
                />
              </div>

              {currentJob.status === 'completed' && currentJob.result?.outputUrl && (
                <div className="pt-2 flex flex-wrap gap-2">
                  <a
                    href={resolveMediaUrl(currentJob.result.outputUrl)}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs font-medium bg-studio-blue text-white rounded-md flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {format.toUpperCase()}
                  </a>
                  {currentJob.result.subtitleUrl && (
                    <a
                      href={resolveMediaUrl(currentJob.result.subtitleUrl)}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 text-xs font-medium bg-studio-panel border border-studio-border rounded-md flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Subtitles
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {recentExports.length > 0 && (
            <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
              <span className="text-[11px] font-medium text-studio-secondary">
                Recent Cloud Exports
              </span>
              {recentExports.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between text-[11px] bg-studio-bg border border-studio-border rounded-md px-2.5 py-1.5"
                >
                  <span className="font-timecode text-studio-secondary">
                    {String(exp.payload.resolution ?? '1080p')} · {String(exp.payload.fps ?? 30)}fps
                  </span>
                  <a
                    href={resolveMediaUrl(exp.result?.outputUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-studio-blue hover:underline flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="px-4 py-2 text-xs font-medium border border-studio-border rounded-lg"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover disabled:opacity-50 text-white rounded-lg"
            >
              {isBusy ? 'Rendering...' : 'Start Cloud Render'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
