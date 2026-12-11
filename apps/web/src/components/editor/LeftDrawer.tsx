import {
  CAPTION_STYLE_PRESETS,
  type CaptionStyleId,
  PROJECT_TEMPLATES,
  type ShapeType,
  formatDurationMMSS,
} from '@frameline/shared';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileText,
  Film,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  Plus,
  Scissors,
  Shapes,
  Sparkles,
  Type,
  Unlock,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

type DrawerTab = 'layers' | 'media' | 'text' | 'shapes' | 'transcript' | 'brand';

const SHAPE_OPTIONS: { type: ShapeType; label: string }[] = [
  { type: 'lower_third', label: 'Lower Third Bar' },
  { type: 'rounded_rect', label: 'Callout Card' },
  { type: 'badge', label: 'Topic Badge' },
  { type: 'circle', label: 'Spotlight Circle' },
  { type: 'progress_bar', label: 'Progress Bar' },
  { type: 'arrow', label: 'Pointer Arrow' },
];

export function LeftDrawer() {
  const {
    activeProject,
    mediaAssets,
    brandKits,
    selectedClipId,
    selectClip,
    addTextOverlay,
    addShapeOverlay,
    addMediaClipToTrack,
    uploadMediaFile,
    reorderClipZIndex,
    duplicateClip,
    updateClip,
    generateAutoCaptions,
    setPlayheadSec,
    createBrandKit,
    applyBrandKitToSelected,
    cleanTranscriptFillers,
    magicResize,
  } = useStudioStore();

  const [tab, setTab] = useState<DrawerTab>('layers');
  const [newKitName, setNewKitName] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stackedLayers = useMemo(() => {
    if (!activeProject) return [];
    return activeProject.timeline.tracks
      .flatMap((t) =>
        t.clips.map((c) => ({
          clip: c,
          trackName: t.name,
          trackType: t.type,
        }))
      )
      .sort((a, b) => b.clip.transform.zIndex - a.clip.transform.zIndex);
  }, [activeProject]);

  if (!activeProject) return null;

  const tabs: { id: DrawerTab; label: string; icon: typeof Type }[] = [
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'media', label: 'Media', icon: Film },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'shapes', label: 'Shapes', icon: Shapes },
    { id: 'transcript', label: 'Script', icon: FileText },
    { id: 'brand', label: 'Style', icon: Palette },
  ];

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
      e.target.value = '';
    }
  };

  return (
    <aside className="w-72 border-r border-studio-border bg-studio-surface flex flex-col shrink-0">
      {/* Compact Drawer Tabs */}
      <div className="grid grid-cols-6 border-b border-studio-border bg-studio-bg p-1 gap-0.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 rounded flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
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
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === 'layers' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Photoshop Layer Stack</span>
              <span className="text-[10px] font-timecode text-studio-muted">
                {stackedLayers.length} layers
              </span>
            </div>

            {stackedLayers.length === 0 ? (
              <p className="text-xs text-studio-secondary leading-relaxed">
                Upload a photo, add text, or build scenes to arrange layers here.
              </p>
            ) : (
              stackedLayers.map(({ clip, trackName }) => {
                const isSelected = selectedClipId === clip.id;
                return (
                  <div
                    key={clip.id}
                    onClick={() => selectClip(clip.id, clip.trackId)}
                    className={`p-2 rounded-lg border cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-studio-panel border-studio-blue'
                        : 'bg-studio-bg border-studio-border hover:border-studio-blue/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{clip.name}</div>
                      <div className="text-[10px] text-studio-muted">
                        {trackName} · Blend: {clip.blendMode.replace(/_/g, ' ')} · Z{clip.transform.zIndex}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateClip(clip.id, (c) => ({ ...c, locked: !c.locked }));
                        }}
                        className={`p-1 ${
                          clip.locked ? 'text-amber-500' : 'text-studio-muted hover:text-studio-text'
                        }`}
                        title="Lock / Unlock Layer"
                      >
                        {clip.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateClip(clip.id);
                        }}
                        className="p-1 text-studio-muted hover:text-studio-text"
                        title="Duplicate Layer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderClipZIndex(clip.id, 'up');
                        }}
                        className="p-1 text-studio-muted hover:text-studio-text"
                        title="Bring Forward"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderClipZIndex(clip.id, 'down');
                        }}
                        className="p-1 text-studio-muted hover:text-studio-text"
                        title="Send Backward"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'media' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Media &amp; Photos ({mediaAssets.length})</span>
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
                className="px-2.5 py-1 text-[11px] font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>

            {mediaAssets.length === 0 ? (
              <p className="text-xs text-studio-secondary">
                Upload photos, PNG overlays, video clips, or audio from your computer.
              </p>
            ) : (
              mediaAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-2 bg-studio-bg border border-studio-border rounded-lg flex items-center gap-2.5"
                >
                  {asset.thumbnailUrl ? (
                    <img
                      src={resolveMediaUrl(asset.thumbnailUrl)}
                      alt={asset.name}
                      className="w-12 h-8 object-cover rounded border border-studio-border shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-8 rounded bg-studio-panel border border-studio-border flex items-center justify-center text-[10px] uppercase text-studio-muted shrink-0">
                      {asset.type}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{asset.name}</div>
                    <div className="text-[10px] text-studio-muted font-timecode">
                      {asset.durationSec ? `${asset.durationSec.toFixed(1)}s` : asset.type}
                    </div>
                  </div>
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
                    className="p-1.5 bg-studio-panel hover:bg-studio-blue hover:text-white border border-studio-border rounded"
                    title="Add to Canvas & Timeline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'text' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Text &amp; Subtitles</span>
              <button
                type="button"
                onClick={() => void generateAutoCaptions()}
                className="px-2 py-1 text-[11px] font-medium bg-studio-blue hover:bg-studio-blueHover text-white rounded flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Auto-Captions
              </button>
            </div>

            <button
              type="button"
              onClick={() => addTextOverlay('Headline Overlay', 'Key Takeaway')}
              className="w-full py-2 px-3 text-left bg-studio-panel hover:border-studio-blue border border-studio-border rounded-lg"
            >
              <div className="text-sm font-bold">Add Heading</div>
              <div className="text-[11px] text-studio-secondary">Title layer at playhead</div>
            </button>

            <button
              type="button"
              onClick={() => addTextOverlay('Speaker Lower Third', '@Aarav · Host')}
              className="w-full py-2 px-3 text-left bg-studio-panel hover:border-studio-blue border border-studio-border rounded-lg"
            >
              <div className="text-xs font-semibold">Speaker Lower Third</div>
              <div className="text-[11px] text-studio-secondary">Name &amp; title card</div>
            </button>

            <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
              <span className="text-[11px] font-medium text-studio-secondary">Caption Styles</span>
              {(Object.keys(CAPTION_STYLE_PRESETS) as CaptionStyleId[]).map((styleId) => {
                const style = CAPTION_STYLE_PRESETS[styleId];
                return (
                  <button
                    key={styleId}
                    type="button"
                    onClick={() => addTextOverlay(style.label, `${style.label} Sample`)}
                    className="w-full p-2.5 text-left bg-studio-bg hover:border-studio-blue border border-studio-border rounded-lg flex items-center justify-between"
                  >
                    <span className="text-xs font-medium">{style.label}</span>
                    <span
                      className="px-2 py-0.5 text-[10px] rounded"
                      style={{
                        color: style.color,
                        backgroundColor:
                          style.backgroundColor === 'transparent'
                            ? '#1B1B1F'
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
            <span className="text-xs font-semibold block">Graphic Overlays &amp; Shapes</span>
            <p className="text-[11px] text-studio-secondary">
              Drag, resize, and blend graphic cards directly on the canvas.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {SHAPE_OPTIONS.map((shape) => (
                <button
                  key={shape.type}
                  type="button"
                  onClick={() => addShapeOverlay(shape.type)}
                  className="p-3 bg-studio-panel hover:border-studio-blue border border-studio-border rounded-lg text-left space-y-1.5"
                >
                  <div className="w-6 h-4 rounded-sm bg-studio-blue/80 border border-white/20" />
                  <div className="text-[11px] font-medium">{shape.label}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'transcript' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Script &amp; Chapters</span>
              {activeProject.transcript.length > 0 && (
                <button
                  type="button"
                  onClick={cleanTranscriptFillers}
                  className="px-2 py-0.5 text-[10px] rounded border border-studio-border bg-studio-panel hover:border-studio-blue flex items-center gap-1"
                >
                  <Scissors className="w-3 h-3" /> Clean Fillers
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
                    className="px-2 py-0.5 text-[10px] rounded bg-studio-bg border border-studio-border hover:border-studio-blue truncate max-w-full"
                  >
                    {ch.title} ({formatDurationMMSS(ch.timeSec)})
                  </button>
                ))}
              </div>
            )}
            {activeProject.transcript.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-studio-secondary">
                  Generate Auto-Captions to jump to any spoken line in the timeline.
                </p>
                <button
                  type="button"
                  onClick={() => void generateAutoCaptions()}
                  className="w-full py-1.5 text-xs font-medium bg-studio-blue text-white rounded-md"
                >
                  Build Transcript
                </button>
              </div>
            ) : (
              activeProject.transcript.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPlayheadSec(seg.startSec)}
                  className="w-full text-left p-2.5 bg-studio-bg hover:border-studio-blue border border-studio-border rounded-lg space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px] text-studio-muted">
                    <span className="font-medium text-studio-blue">{seg.speakerName}</span>
                    <span className="font-timecode">{formatDurationMMSS(seg.startSec)}</span>
                  </div>
                  <p className="text-xs leading-relaxed">{seg.text}</p>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'brand' && (
          <div className="space-y-3">
            <div>
              <span className="text-xs font-semibold block mb-1.5">Resize Canvas</span>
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

            <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
              <span className="text-xs font-semibold block">Brand Kits</span>
              {brandKits.map((kit) => (
                <div
                  key={kit.id}
                  className="p-2.5 bg-studio-bg border border-studio-border rounded-lg flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex gap-1 shrink-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: kit.primaryColor }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: kit.secondaryColor }}
                      />
                    </div>
                    <span className="text-xs font-medium truncate">{kit.name}</span>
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
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newKitName}
                  onChange={(e) => setNewKitName(e.target.value)}
                  placeholder="New brand kit"
                  className="flex-1 px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-md"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newKitName.trim()) return;
                    void createBrandKit({ name: newKitName.trim() });
                    setNewKitName('');
                  }}
                  className="px-2.5 py-1.5 text-xs bg-studio-blue text-white rounded-md"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
              <span className="text-xs font-semibold flex items-center gap-1">
                <LayoutTemplate className="w-3.5 h-3.5" /> Templates
              </span>
              {PROJECT_TEMPLATES.slice(0, 3).map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-2 bg-studio-bg border border-studio-border rounded-lg text-[11px]"
                >
                  <div className="font-medium">{tpl.name}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
