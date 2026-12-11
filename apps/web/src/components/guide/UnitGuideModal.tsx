import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderKanban,
  HelpCircle,
  Layers,
  Scissors,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useStudioStore, type WorkspaceTab } from '../../store/useStudioStore';

interface GuideUnit {
  unitNumber: number;
  title: string;
  tabTarget: WorkspaceTab;
  icon: typeof FolderKanban;
  summary: string;
  howItWorks: string[];
  quickTip: string;
}

const GUIDE_UNITS: GuideUnit[] = [
  {
    unitNumber: 1,
    title: 'Unit 1 — Projects & Templates',
    tabTarget: 'dashboard',
    icon: FolderKanban,
    summary:
      'Your home workspace for creating, organizing, and syncing video and photo projects across Web and Mobile.',
    howItWorks: [
      'Click "New Project" to choose your screen shape (16:9 Widescreen, 9:16 Vertical Reels, or 1:1 Square).',
      'Pick a ready-made template or start from a blank canvas up to 20 minutes long.',
      'Every edit automatically saves and syncs across your desktop and phone.',
    ],
    quickTip: 'Use the "Open Editor" button on any card to jump straight into editing.',
  },
  {
    unitNumber: 2,
    title: 'Unit 2 — Story & Script Workspace',
    tabTarget: 'script',
    icon: FileText,
    summary:
      'Write or paste your narration, track live speaking duration up to 20:00, and split long stories into timed scenes.',
    howItWorks: [
      'Choose separate languages for Script, Spoken Voiceover, and Subtitles (English, Hindi, Odia, Spanish, French, Japanese, and more).',
      'Use "# Chapter Name" lines to mark chapters and "@PersonName" to link people from your Cast list.',
      'Click "Split into Scenes" to turn your script into 5–10 second visual beats, then click "Build Scenes" to render clips.',
    ],
    quickTip: 'The top meter updates your estimated runtime live at 130–150 words per minute.',
  },
  {
    unitNumber: 3,
    title: 'Unit 3 — Cast & Voices',
    tabTarget: 'characters',
    icon: Users,
    summary:
      'Save recurring speakers, hosts, or characters so their appearance, clothing, and voice stay identical from scene to scene.',
    howItWorks: [
      'Create a profile with a short @Handle (for example, @Aarav), appearance notes, and a voice.',
      'Mention @Aarav in any script line to automatically attach that profile and voice to the scene.',
    ],
    quickTip: 'Profiles saved here are immediately shared between your Web browser and Mobile app.',
  },
  {
    unitNumber: 4,
    title: 'Unit 4 — Canvas & Photoshop Tools',
    tabTarget: 'editor',
    icon: Layers,
    summary:
      'Upload real photos, graphics, and videos from your device, paint directly on frames, stack layers, and fine-tune colors.',
    howItWorks: [
      'Media & Upload: Upload PNGs, photos, videos, or audio from your computer inside the left Media tab.',
      'Layers & Blend Modes: Reorder layers, toggle visibility/locks, and apply Multiply, Screen, Overlay, or Soft Light blending.',
      'Brush, Flip & Adjustments: Paint annotations with Brush/Eraser on the stage, Flip/Rotate 90°, add Drop Shadows & Strokes, tune Exposure/Contrast/Hue/Blur, or remove green-screen backgrounds.',
    ],
    quickTip: 'Drag any text, photo, or shape directly on the canvas and use its bottom-right handle to resize.',
  },
  {
    unitNumber: 5,
    title: 'Unit 5 — Multi-Track Timeline & Export',
    tabTarget: 'editor',
    icon: Scissors,
    summary:
      'Arrange video, B-roll overlays, captions, voiceovers, and background music on a frame-accurate timeline, then export MP4.',
    howItWorks: [
      'Scrub the red playhead along the ruler, press "S" to Split clips, drag edges to Trim, or press Delete to Ripple Delete.',
      'Apply Speed Curves (0.5x–4x), Drop Beat Markers, and enable Auto-Duck so music lowers naturally under speech.',
      'Click "Export" in the top bar to render 720p, 1080p, 2K, or 4K MP4 with optional .SRT subtitles and chapters.',
    ],
    quickTip: 'Use Ctrl+Z / Ctrl+Shift+Z anytime to Undo or Redo timeline changes.',
  },
];

export function UnitGuideModal() {
  const { guideOpen, completeGuide, setActiveTab, activeProject, projects, openProject } =
    useStudioStore();
  const [unitIdx, setUnitIdx] = useState(0);

  if (!guideOpen) return null;

  const current = GUIDE_UNITS[unitIdx]!;
  const Icon = current.icon;

  const handleOpenSection = async () => {
    if ((current.tabTarget === 'script' || current.tabTarget === 'editor') && !activeProject && projects[0]) {
      await openProject(projects[0].id, current.tabTarget);
    } else {
      setActiveTab(current.tabTarget);
    }
    await completeGuide();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-studio-surface border border-studio-border rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-studio-border flex items-center justify-between bg-studio-bg">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-studio-blue" />
            <div>
              <h2 className="text-sm font-semibold">Workspace Walkthrough</h2>
              <p className="text-[11px] text-studio-secondary">
                Unit-by-unit guide to every main section
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void completeGuide()}
            className="p-1 text-studio-muted hover:text-studio-text"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unit Selector Pills */}
        <div className="px-5 py-3 border-b border-studio-borderSubtle bg-studio-surface flex flex-wrap gap-1.5">
          {GUIDE_UNITS.map((unit, idx) => (
            <button
              key={unit.unitNumber}
              type="button"
              onClick={() => setUnitIdx(idx)}
              className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                idx === unitIdx
                  ? 'bg-studio-blue text-white border-studio-blue font-medium'
                  : 'bg-studio-bg border-studio-border text-studio-secondary hover:text-studio-text'
              }`}
            >
              Unit {unit.unitNumber}
            </button>
          ))}
        </div>

        {/* Active Unit Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-studio-panel border border-studio-border flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5 text-studio-blue" />
            </div>
            <div>
              <h3 className="text-base font-semibold">{current.title}</h3>
              <p className="text-xs text-studio-secondary mt-1 leading-relaxed">
                {current.summary}
              </p>
            </div>
          </div>

          <div className="bg-studio-bg border border-studio-border rounded-xl p-4 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-secondary">
              How This Part Works
            </div>
            <ul className="space-y-2">
              {current.howItWorks.map((item, idx) => (
                <li key={idx} className="text-xs text-studio-text flex items-start gap-2 leading-relaxed">
                  <span className="w-4 h-4 rounded-full bg-studio-panel border border-studio-border text-[10px] font-timecode flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="text-xs text-studio-secondary bg-studio-panel/60 border border-studio-borderSubtle rounded-lg px-3.5 py-2.5">
            <span className="font-semibold text-studio-text">Tip: </span>
            {current.quickTip}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 border-t border-studio-border bg-studio-bg flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void completeGuide()}
            className="text-xs text-studio-secondary hover:text-studio-text"
          >
            Skip Guide
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={unitIdx === 0}
              onClick={() => setUnitIdx((i) => Math.max(0, i - 1))}
              className="px-3 py-1.5 text-xs border border-studio-border rounded-lg disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back
            </button>

            <button
              type="button"
              onClick={() => void handleOpenSection()}
              className="px-3 py-1.5 text-xs border border-studio-border bg-studio-panel hover:border-studio-blue rounded-lg"
            >
              Open This Part
            </button>

            {unitIdx < GUIDE_UNITS.length - 1 ? (
              <button
                type="button"
                onClick={() => setUnitIdx((i) => Math.min(GUIDE_UNITS.length - 1, i + 1))}
                className="px-3.5 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-lg flex items-center gap-1"
              >
                Next Unit <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void completeGuide()}
                className="px-4 py-1.5 text-xs font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded-lg"
              >
                Finish Tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
