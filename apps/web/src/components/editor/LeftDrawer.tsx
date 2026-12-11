import {
  CAPTION_STYLE_PRESETS,
  type CaptionStyleId,
  LUT_PRESETS,
  PROJECT_TEMPLATES,
  type ShapeType,
  TRANSITION_PRESETS,
  type TransitionType,
  formatDurationMMSS,
} from '@frameline/shared';
import {
  ArrowLeftRight,
  FileText,
  Film,
  LayoutTemplate,
  Palette,
  Plus,
  Scissors,
  Shapes,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

type DrawerTab = 'media' | 'text' | 'shapes' | 'transitions' | 'filters' | 'transcript' | 'brand';

const SHAPE_OPTIONS: { type: ShapeType; label: string }[] = [
  { type: 'lower_third', label: 'Lower Third' },
  { type: 'rounded_rect', label: 'Callout Card' },
  { type: 'badge', label: 'Pill Badge' },
  { type: 'circle', label: 'Spotlight' },
  { type: 'progress_bar', label: 'Progress Bar' },
  { type: 'arrow', label: 'Arrow' },
];

export function LeftDrawer() {
  const {
    activeProject,
    mediaAssets,
    brandKits,
    selectedClipId,
    addTextOverlay,
    addShapeOverlay,
    addMediaClipToTrack,
    uploadMediaFile,
    updateClip,
    generateAutoCaptions,
    setPlayheadSec,
    createBrandKit,
    applyBrandKitToSelected,
    cleanTranscriptFillers,
    magicResize,
    applyTransitionToAll,
    pushNotice,
  } = useStudioStore();

  const [tab, setTab] = useState<DrawerTab>('media');
  const [newKitName, setNewKitName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!activeProject) return null;

  const tabs: { id: DrawerTab; label: string; icon: typeof Type }[] = [
    { id: 'media', label: 'Media', icon: Film },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'shapes', label: 'Shapes', icon: Shapes },
    { id: 'transitions', label: 'Trans', icon: ArrowLeftRight },
    { id: 'filters', label: 'Filters', icon: Palette },
    { id: 'transcript', label: 'Script', icon: FileText },
    { id: 'brand', label: 'Resize', icon: LayoutTemplate },
  ];

  const processUploadFile = async (file: File) => {
    setUploading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const assetType = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('audio/')
        ? 'audio'
        : 'video';

      const created = await uploadMediaFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64,
        type: assetType,
      });

      addMediaClipToTrack(created, assetType === 'image' ? 'broll_overlay' : undefined);
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processUploadFile(file);
    }
  };

  const targetClipForAction = (() => {
    for (const track of activeProject.timeline.tracks) {
      if (selectedClipId) {
        const match = track.clips.find((c) => c.id === selectedClipId);
        if (match) return match;
      }
    }
    return activeProject.timeline.tracks.find((t) => t.type === 'video')?.clips[0] ?? null;
  })();

  return (
    <aside className="w-72 border-r border-studio-border bg-studio-surface flex shrink-0 overflow-hidden">
      {/* Far-Left CapCut Category Rail */}
      <nav
        aria-label="Asset Categories"
        className="w-12 border-r border-studio-border bg-studio-bg flex flex-col items-center py-2 gap-1 shrink-0"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-10 py-1.5 rounded flex flex-col items-center gap-0.5 text-[9px] font-medium transition-colors ${
                active
                  ? 'bg-studio-panel text-studio-text border border-studio-border'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Asset Browser Body */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3 min-w-0">
        {tab === 'media' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Project Media ({mediaAssets.length})</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,audio/*"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 text-[10px] font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                {uploading ? '...' : 'Import'}
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => void handleDrop(e)}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-md p-3 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-studio-blue bg-studio-blue/10 text-studio-text'
                  : 'border-studio-border bg-studio-bg text-studio-secondary hover:border-studio-muted'
              }`}
            >
              <div className="text-[11px] font-medium">Drop video, photo, or audio</div>
              <div className="text-[10px] text-studio-muted">or click to browse device</div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {mediaAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="group relative bg-studio-bg border border-studio-border rounded overflow-hidden"
                >
                  {asset.thumbnailUrl ? (
                    <img
                      src={resolveMediaUrl(asset.thumbnailUrl)}
                      alt={asset.name}
                      className="w-full h-16 object-cover"
                    />
                  ) : (
                    <div className="w-full h-16 bg-studio-panel flex items-center justify-center text-[10px] uppercase font-timecode text-studio-muted">
                      {asset.type}
                    </div>
                  )}
                  <div className="px-1.5 py-1 flex items-center justify-between gap-1">
                    <span className="text-[10px] truncate">{asset.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        addMediaClipToTrack(
                          asset,
                          asset.type === 'video' || asset.type === 'image'
                            ? 'broll_overlay'
                            : undefined
                        )
                      }
                      className="p-0.5 bg-studio-panel hover:bg-studio-blue hover:text-white border border-studio-border rounded shrink-0"
                      title="Add to Timeline"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'text' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Text &amp; Captions</span>
              <button
                type="button"
                onClick={() => void generateAutoCaptions()}
                className="px-2 py-1 text-[10px] font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Auto Captions
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => addTextOverlay('Headline', 'Title Headline')}
                className="p-2.5 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded"
              >
                <div className="text-xs font-bold">Title</div>
                <div className="text-[10px] text-studio-muted">Bold heading</div>
              </button>
              <button
                type="button"
                onClick={() => addTextOverlay('Lower Third', '@Speaker · Role')}
                className="p-2.5 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded"
              >
                <div className="text-xs font-semibold">Lower 3rd</div>
                <div className="text-[10px] text-studio-muted">Name bar</div>
              </button>
            </div>

            <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
              <span className="text-[10px] uppercase tracking-wider text-studio-muted block">
                Caption Presets
              </span>
              {(Object.keys(CAPTION_STYLE_PRESETS) as CaptionStyleId[]).map((styleId) => {
                const style = CAPTION_STYLE_PRESETS[styleId];
                return (
                  <button
                    key={styleId}
                    type="button"
                    onClick={() => addTextOverlay(style.label, `${style.label}`)}
                    className="w-full p-2 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded flex items-center justify-between"
                  >
                    <span className="text-[11px] font-medium">{style.label}</span>
                    <span
                      className="px-1.5 py-0.5 text-[10px] rounded font-semibold"
                      style={{
                        color: style.color,
                        backgroundColor:
                          style.backgroundColor === 'transparent'
                            ? '#242429'
                            : style.backgroundColor,
                      }}
                    >
                      Aa
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'shapes' && (
          <div className="space-y-2">
            <span className="text-xs font-semibold block">Shapes &amp; Graphics</span>
            <div className="grid grid-cols-2 gap-1.5">
              {SHAPE_OPTIONS.map((shape) => (
                <button
                  key={shape.type}
                  type="button"
                  onClick={() => addShapeOverlay(shape.type)}
                  className="p-2.5 bg-studio-bg hover:border-studio-blue border border-studio-border rounded text-left space-y-1.5"
                >
                  <div
                    className={`bg-studio-blue/80 border border-white/25 ${
                      shape.type === 'circle'
                        ? 'w-5 h-5 rounded-full'
                        : shape.type === 'progress_bar'
                        ? 'w-full h-2 rounded-full'
                        : 'w-7 h-4 rounded-sm'
                    }`}
                  />
                  <div className="text-[11px] font-medium">{shape.label}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'transitions' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Transitions</span>
              <button
                type="button"
                onClick={() => applyTransitionToAll('cross_dissolve', 0.5)}
                className="text-[10px] text-studio-blue hover:underline"
              >
                Apply All
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TRANSITION_PRESETS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    if (!targetClipForAction) return;
                    updateClip(targetClipForAction.id, (c) => ({
                      ...c,
                      transitionIn: {
                        type: tr.id as TransitionType,
                        durationSec: 0.5,
                        easing: 'easeInOut',
                      },
                    }));
                    pushNotice('info', `Applied "${tr.label}" to ${targetClipForAction.name}.`);
                  }}
                  className="p-2 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded text-[11px]"
                >
                  <div className="font-medium truncate">{tr.label}</div>
                  <div className="text-[9px] text-studio-muted font-timecode">0.5s</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'filters' && (
          <div className="space-y-2.5">
            <span className="text-xs font-semibold block">Color Filters &amp; FX</span>
            <div className="grid grid-cols-2 gap-1.5">
              {LUT_PRESETS.map((lut) => (
                <button
                  key={lut.id}
                  type="button"
                  onClick={() => {
                    if (!targetClipForAction) return;
                    updateClip(targetClipForAction.id, (c) => ({
                      ...c,
                      colorGrade: {
                        ...lut.grade,
                        lutId: lut.id,
                        lutIntensity: 100,
                        hueShift: 0,
                        blurPx: 0,
                      },
                    }));
                    pushNotice('info', `Applied ${lut.name} filter.`);
                  }}
                  className="p-2 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded text-[11px]"
                >
                  {lut.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'transcript' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Transcript</span>
              {activeProject.transcript.length > 0 && (
                <button
                  type="button"
                  onClick={cleanTranscriptFillers}
                  className="px-2 py-0.5 text-[10px] rounded border border-studio-border bg-studio-panel hover:border-studio-blue flex items-center gap-1"
                >
                  <Scissors className="w-3 h-3" /> Clean
                </button>
              )}
            </div>

            {activeProject.chapters.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {activeProject.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setPlayheadSec(ch.timeSec)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-studio-bg border border-studio-border hover:border-studio-blue truncate max-w-full"
                  >
                    {ch.title} ({formatDurationMMSS(ch.timeSec)})
                  </button>
                ))}
              </div>
            )}

            {activeProject.transcript.length === 0 ? (
              <button
                type="button"
                onClick={() => void generateAutoCaptions()}
                className="w-full py-1.5 text-xs font-medium bg-studio-blue text-white rounded"
              >
                Generate Captions
              </button>
            ) : (
              activeProject.transcript.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPlayheadSec(seg.startSec)}
                  className="w-full text-left p-2 bg-studio-bg hover:border-studio-blue border border-studio-border rounded space-y-0.5"
                >
                  <div className="flex items-center justify-between text-[10px] text-studio-muted">
                    <span className="font-medium text-studio-blue">{seg.speakerName}</span>
                    <span className="font-timecode">{formatDurationMMSS(seg.startSec)}</span>
                  </div>
                  <p className="text-[11px] leading-snug">{seg.text}</p>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'brand' && (
          <div className="space-y-3">
            <div>
              <span className="text-xs font-semibold block mb-1.5">Canvas Ratio</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['16:9', '9:16', '1:1'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => void magicResize(ratio)}
                    className={`py-1.5 text-xs font-timecode rounded border ${
                      activeProject.aspectRatio === ratio
                        ? 'bg-studio-blue text-white border-studio-blue'
                        : 'bg-studio-bg border-studio-border hover:border-studio-blue'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
              <span className="text-xs font-semibold block">Brand Kits</span>
              {brandKits.map((kit) => (
                <div
                  key={kit.id}
                  className="p-2 bg-studio-bg border border-studio-border rounded flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                      style={{ backgroundColor: kit.primaryColor }}
                    />
                    <span className="text-[11px] truncate">{kit.name}</span>
                  </div>
                  <button
                    type="button"
                    disabled={!selectedClipId}
                    onClick={() => applyBrandKitToSelected(kit.id)}
                    className="px-2 py-0.5 text-[10px] rounded border border-studio-border bg-studio-panel hover:border-studio-blue disabled:opacity-40"
                  >
                    Apply
                  </button>
                </div>
              ))}
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newKitName}
                  onChange={(e) => setNewKitName(e.target.value)}
                  placeholder="Kit name"
                  className="flex-1 px-2 py-1 text-xs bg-studio-bg border border-studio-border rounded"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newKitName.trim()) return;
                    void createBrandKit({ name: newKitName.trim() });
                    setNewKitName('');
                  }}
                  className="px-2 py-1 text-xs bg-studio-blue text-white rounded"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-studio-borderSubtle space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-studio-muted block">
                Presets
              </span>
              {PROJECT_TEMPLATES.slice(0, 3).map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-2 bg-studio-bg border border-studio-border rounded text-[11px]"
                >
                  {tpl.name}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
