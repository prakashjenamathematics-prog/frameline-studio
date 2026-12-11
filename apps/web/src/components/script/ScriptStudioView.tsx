import {
  type CameraMovement,
  type CameraShotType,
  type LanguageCode,
  type LightingMood,
  MAX_VIDEO_DURATION_SEC,
  SUPPORTED_LANGUAGES,
  calculateScriptPacing,
  countScriptWords,
  estimateSpeechDurationSec,
  extractCharacterMentions,
  formatDurationMMSS,
  stripFillerWords,
} from '@frameline/shared';
import {
  AtSign,
  Camera,
  CheckCircle2,
  Clapperboard,
  Languages,
  Loader2,
  Play,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

const SHOT_TYPES: CameraShotType[] = [
  'establishing_wide',
  'wide',
  'medium',
  'medium_close_up',
  'close_up',
  'extreme_close_up',
  'over_the_shoulder',
  'aerial_drone',
  'pov',
];

const CAMERA_MOVEMENTS: CameraMovement[] = [
  'static',
  'dolly_in',
  'dolly_out',
  'pan_left',
  'pan_right',
  'tilt_up',
  'tilt_down',
  'orbit',
  'handheld',
  'crane_up',
];

const LIGHTING_MOODS: LightingMood[] = [
  'natural_daylight',
  'golden_hour',
  'studio_softbox',
  'overcast_documentary',
  'moody_tungsten',
  'clean_high_key',
  'night_practical',
];

export function ScriptStudioView() {
  const {
    activeProject,
    characters,
    runScriptBreakdown,
    updateSceneLocal,
    generateSingleScene,
    generateAllScenes,
    generateAutoCaptions,
    saveActiveProject,
    setActiveTab,
    activeJobs,
  } = useStudioStore();

  const [rawScript, setRawScript] = useState(activeProject?.scriptConfig.rawScript ?? '');
  const [scriptLang, setScriptLang] = useState<LanguageCode>(
    activeProject?.scriptConfig.scriptLanguage ?? 'en'
  );
  const [voiceLang, setVoiceLang] = useState<LanguageCode>(
    activeProject?.scriptConfig.voiceoverLanguage ?? 'en'
  );
  const [subLang, setSubLang] = useState<LanguageCode>(
    activeProject?.scriptConfig.subtitleLanguage ?? 'hi'
  );
  const [wpm, setWpm] = useState(activeProject?.scriptConfig.targetWordsPerMinute ?? 140);
  const [bilingual, setBilingual] = useState(
    activeProject?.scriptConfig.bilingualSubtitles ?? false
  );
  const [autoFillers, setAutoFillers] = useState(
    activeProject?.scriptConfig.autoRemoveFillers ?? true
  );
  const [breakingDown, setBreakingDown] = useState(false);

  useEffect(() => {
    if (!activeProject) return;
    setRawScript(activeProject.scriptConfig.rawScript);
    setScriptLang(activeProject.scriptConfig.scriptLanguage);
    setVoiceLang(activeProject.scriptConfig.voiceoverLanguage);
    setSubLang(activeProject.scriptConfig.subtitleLanguage);
    setWpm(activeProject.scriptConfig.targetWordsPerMinute);
    setBilingual(activeProject.scriptConfig.bilingualSubtitles);
    setAutoFillers(activeProject.scriptConfig.autoRemoveFillers);
  }, [activeProject?.id]);

  const rawWordCount = useMemo(() => countScriptWords(rawScript), [rawScript]);
  const rawEstimatedSec = useMemo(
    () => estimateSpeechDurationSec(rawScript, scriptLang, wpm),
    [rawScript, scriptLang, wpm]
  );
  const detectedMentions = useMemo(() => extractCharacterMentions(rawScript), [rawScript]);

  const scenePacing = useMemo(() => {
    if (!activeProject) return null;
    return calculateScriptPacing(activeProject.scenes, {
      language: scriptLang,
      wordsPerMinute: wpm,
      maxDurationSec: MAX_VIDEO_DURATION_SEC,
    });
  }, [activeProject?.scenes, scriptLang, wpm]);

  const activePipelineJob = useMemo(() => {
    if (!activeProject) return null;
    return Object.values(activeJobs).find(
      (j) =>
        j.projectId === activeProject.id &&
        (j.status === 'queued' || j.status === 'processing')
    );
  }, [activeJobs, activeProject]);

  if (!activeProject) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm text-studio-secondary">
        Select or create a project from the Dashboard to open Script Studio.
      </div>
    );
  }

  const handleBreakdown = async () => {
    if (!rawScript.trim()) return;
    setBreakingDown(true);
    try {
      await runScriptBreakdown({
        rawScript,
        scriptLanguage: scriptLang,
        voiceoverLanguage: voiceLang,
        subtitleLanguage: subLang,
        targetWordsPerMinute: wpm,
        autoRemoveFillers: autoFillers,
        bilingualSubtitles: bilingual,
      });
    } finally {
      setBreakingDown(false);
    }
  };

  const insertCharacterMention = (handle: string) => {
    setRawScript((prev) => {
      const spacer = prev.length > 0 && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
      return `${prev}${spacer}@${handle} `;
    });
  };

  const utilizationPct = Math.min(100, Math.round((rawEstimatedSec / MAX_VIDEO_DURATION_SEC) * 100));

  return (
    <div className="flex-1 overflow-hidden flex flex-col lg:flex-row bg-studio-bg">
      {/* Left: 20-Minute Script & Language Controls */}
      <div className="w-full lg:w-[46%] border-b lg:border-b-0 lg:border-r border-studio-border flex flex-col bg-studio-surface">
        <div className="p-4 border-b border-studio-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Script &amp; Language Engine</h2>
              <p className="text-xs text-studio-secondary">
                Up to 20:00 long-form pacing ({wpm} WPM) · Use # for chapters &amp; @Character tags
              </p>
            </div>
            <span
              className={`font-timecode text-xs px-2.5 py-1 rounded-md border ${
                rawEstimatedSec > MAX_VIDEO_DURATION_SEC
                  ? 'border-red-700 bg-red-950/40 text-red-400'
                  : 'border-studio-border bg-studio-bg text-studio-text'
              }`}
            >
              {formatDurationMMSS(rawEstimatedSec)} / 20:00
            </span>
          </div>

          {/* 20-Min Capacity Meter */}
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-studio-bg rounded-full overflow-hidden border border-studio-borderSubtle">
              <div
                className={`h-full transition-all ${
                  rawEstimatedSec > MAX_VIDEO_DURATION_SEC ? 'bg-red-500' : 'bg-studio-blue'
                }`}
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-studio-muted">
              <span>{rawWordCount} words</span>
              <span>Ideal cadence: 130–150 WPM</span>
            </div>
          </div>

          {/* Independent Language Selectors */}
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-secondary flex items-center gap-1">
                <Languages className="w-3 h-3" /> Script
              </span>
              <select
                value={scriptLang}
                onChange={(e) => setScriptLang(e.target.value as LanguageCode)}
                className="w-full px-2 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-md"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-studio-secondary">Voiceover</span>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as LanguageCode)}
                className="w-full px-2 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-md"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-studio-secondary">Subtitles</span>
              <select
                value={subLang}
                onChange={(e) => setSubLang(e.target.value as LanguageCode)}
                className="w-full px-2 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-md"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Quick @Character Insert Bar */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-studio-muted flex items-center gap-1 mr-1">
              <AtSign className="w-3 h-3" /> Lock Character:
            </span>
            {characters.map((char) => (
              <button
                key={char.id}
                type="button"
                onClick={() => insertCharacterMention(char.handle)}
                className="px-2 py-0.5 text-[11px] font-medium bg-studio-panel hover:border-studio-blue border border-studio-border rounded-md"
              >
                @{char.handle}
              </button>
            ))}
            {characters.length === 0 && (
              <span className="text-[11px] text-studio-muted">
                Add characters in Characters tab to mention @Name
              </span>
            )}
          </div>
        </div>

        {/* Script Textarea */}
        <div className="flex-1 p-4 flex flex-col gap-3 min-h-[260px]">
          <textarea
            value={rawScript}
            onChange={(e) => setRawScript(e.target.value)}
            placeholder={`# Chapter 1: Opening\n@Aarav steps onto the quiet pier at sunrise...\n\n# Chapter 2: Discovery\n@Meera inspects the sonar telemetry...`}
            className="flex-1 w-full p-3.5 text-sm leading-relaxed bg-studio-bg border border-studio-border rounded-lg resize-none focus:outline-none focus:border-studio-blue"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-studio-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFillers}
                  onChange={(e) => setAutoFillers(e.target.checked)}
                  className="rounded border-studio-border"
                />
                Strip fillers (um/uh)
              </label>
              <label className="flex items-center gap-1.5 text-studio-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={bilingual}
                  onChange={(e) => setBilingual(e.target.checked)}
                  className="rounded border-studio-border"
                />
                Bilingual captions
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = stripFillerWords(rawScript);
                  setRawScript(res.cleanedText);
                }}
                className="px-2.5 py-1.5 text-xs border border-studio-border bg-studio-panel hover:bg-studio-border/50 rounded-md flex items-center gap-1"
              >
                <Scissors className="w-3.5 h-3.5" /> Clean Script
              </button>
              <button
                type="button"
                disabled={breakingDown || !rawScript.trim()}
                onClick={() => void handleBreakdown()}
                className="px-3.5 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover disabled:opacity-50 text-white rounded-md flex items-center gap-1.5"
              >
                {breakingDown ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Split into Scenes
              </button>
            </div>
          </div>

          {detectedMentions.length > 0 && (
            <div className="text-[11px] text-studio-secondary">
              Locked handles detected:{' '}
              <span className="font-timecode text-studio-text">
                {detectedMentions.map((h) => `@${h}`).join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Right: Timed Visual Beats + Director Camera Controls + Batch Render */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-studio-border bg-studio-surface flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">
              Story Scenes ({activeProject.scenes.length})
            </h2>
            <p className="text-xs text-studio-secondary">
              {scenePacing
                ? `${formatDurationMMSS(scenePacing.totalDurationSec)} total · ${scenePacing.averageWpm} avg WPM · ${activeProject.chapters.length} chapters`
                : 'Break down your script into 5–10s beats'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeProject.scenes.length === 0}
              onClick={() =>
                void generateAutoCaptions({ subtitleLanguage: subLang, bilingual })
              }
              className="px-3 py-1.5 text-xs font-medium bg-studio-panel hover:bg-studio-border/60 disabled:opacity-50 border border-studio-border rounded-md"
            >
              Auto-Captions
            </button>
            <button
              type="button"
              disabled={activeProject.scenes.length === 0 || Boolean(activePipelineJob)}
              onClick={() => void generateAllScenes()}
              className="px-3.5 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover disabled:opacity-50 text-white rounded-md flex items-center gap-1.5"
            >
              {activePipelineJob ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              Generate All Scenes
            </button>
            <button
              type="button"
              onClick={() => {
                void saveActiveProject().then(() => setActiveTab('editor'));
              }}
              className="px-3 py-1.5 text-xs font-medium border border-studio-border bg-studio-panel hover:bg-studio-border/60 rounded-md flex items-center gap-1"
            >
              <Play className="w-3.5 h-3.5 text-studio-blue" />
              Open Timeline
            </button>
          </div>
        </div>

        {activePipelineJob && (
          <div className="px-4 py-2.5 bg-studio-panel border-b border-studio-border flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-studio-blue" />
              <span>{activePipelineJob.stageLabel}</span>
            </div>
            <span className="font-timecode text-xs text-studio-secondary">
              {activePipelineJob.progress}%
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeProject.scenes.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-2 border border-dashed border-studio-border rounded-xl p-6">
              <Clapperboard className="w-8 h-8 text-studio-muted" />
              <p className="text-sm font-medium">No scenes yet</p>
              <p className="text-xs text-studio-secondary max-w-md">
                Write or paste your script on the left and click Auto-Scene Breakdown to slice it
                into timed 5–10s beats with @Character locks.
              </p>
            </div>
          ) : (
            activeProject.scenes.map((scene) => (
              <div
                key={scene.id}
                className="bg-studio-surface border border-studio-border rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[11px] font-timecode bg-studio-bg border border-studio-border rounded">
                      #{scene.order + 1} · {(scene.lockedDurationSec ?? scene.estimatedDurationSec).toFixed(1)}s
                    </span>
                    <input
                      type="text"
                      value={scene.title}
                      onChange={(e) => updateSceneLocal(scene.id, { title: e.target.value })}
                      className="text-sm font-semibold bg-transparent border-b border-transparent focus:border-studio-blue focus:outline-none"
                    />
                    {scene.chapterTitle && (
                      <span className="text-[11px] text-studio-muted">
                        {scene.chapterTitle}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {scene.status === 'ready' && (
                      <span className="text-[11px] text-emerald-500 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void generateSingleScene(scene.id)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-studio-panel hover:bg-studio-border/60 border border-studio-border rounded-md"
                    >
                      {scene.status === 'ready' ? 'Regenerate' : 'Generate Beat'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-3">
                  {/* Thumbnail preview */}
                  <div className="aspect-video bg-studio-canvas border border-studio-border rounded-lg overflow-hidden flex items-center justify-center">
                    {scene.thumbnailUrl ? (
                      <img
                        src={resolveMediaUrl(scene.thumbnailUrl)}
                        alt={scene.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-studio-muted">Draft Slate</span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={scene.narrationText}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, { narrationText: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-md focus:outline-none focus:border-studio-blue"
                    />
                    <input
                      type="text"
                      value={scene.visualPrompt}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, { visualPrompt: e.target.value })
                      }
                      placeholder="Visual prompt..."
                      className="w-full px-2.5 py-1.5 text-xs text-studio-secondary bg-studio-bg border border-studio-border rounded-md focus:outline-none focus:border-studio-blue"
                    />
                  </div>
                </div>

                {/* Runway-inspired Director Camera Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-studio-borderSubtle text-[11px]">
                  <label className="space-y-1">
                    <span className="text-studio-muted flex items-center gap-1">
                      <Camera className="w-3 h-3" /> Shot
                    </span>
                    <select
                      value={scene.camera.shotType}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, {
                          camera: { ...scene.camera, shotType: e.target.value as CameraShotType },
                        })
                      }
                      className="w-full px-2 py-1 bg-studio-bg border border-studio-border rounded"
                    >
                      {SHOT_TYPES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-studio-muted">Motion</span>
                    <select
                      value={scene.camera.movement}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, {
                          camera: { ...scene.camera, movement: e.target.value as CameraMovement },
                        })
                      }
                      className="w-full px-2 py-1 bg-studio-bg border border-studio-border rounded"
                    >
                      {CAMERA_MOVEMENTS.map((m) => (
                        <option key={m} value={m}>
                          {m.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-studio-muted">Lighting</span>
                    <select
                      value={scene.camera.lightingMood}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, {
                          camera: {
                            ...scene.camera,
                            lightingMood: e.target.value as LightingMood,
                          },
                        })
                      }
                      className="w-full px-2 py-1 bg-studio-bg border border-studio-border rounded"
                    >
                      {LIGHTING_MOODS.map((l) => (
                        <option key={l} value={l}>
                          {l.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-studio-muted">Duration (s)</span>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      step={0.5}
                      value={scene.lockedDurationSec ?? scene.estimatedDurationSec}
                      onChange={(e) =>
                        updateSceneLocal(scene.id, {
                          lockedDurationSec: Number(e.target.value) || 5,
                        })
                      }
                      className="w-full px-2 py-1 font-timecode bg-studio-bg border border-studio-border rounded"
                    />
                  </label>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
