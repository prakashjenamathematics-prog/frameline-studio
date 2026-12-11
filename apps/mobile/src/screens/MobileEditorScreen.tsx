import {
  ASPECT_RATIO_PRESETS,
  type AspectRatio,
  type BlendMode,
  LUT_PRESETS,
  SPEED_CURVE_PRESETS,
  type SpeedCurvePreset,
  STUDIO_DARK_THEME,
  type TimelineClip,
  formatTimecode,
} from '@frameline/shared';
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  Cloud,
  Download,
  Gauge,
  Palette,
  Pause,
  Play,
  Redo2,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Volume2,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { MobileExportModal } from '../components/MobileExportModal';
import { resolveMobileMediaUrl } from '../lib/api';
import { useMobileStore } from '../store/useMobileStore';

type ToolSheet = 'none' | 'speed' | 'filter' | 'audio';

function DraggableOverlayChip({
  clip,
  stageWidth,
  stageHeight,
  selected,
  onSelect,
  onCommitPosition,
}: {
  clip: TimelineClip;
  stageWidth: number;
  stageHeight: number;
  selected: boolean;
  onSelect: () => void;
  onCommitPosition: (x: number, y: number) => void;
}) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const pan = Gesture.Pan()
    .onStart(() => {
      runOnJS(onSelect)();
    })
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      const nextX = Math.max(
        0.08,
        Math.min(0.92, clip.transform.x + e.translationX / Math.max(1, stageWidth))
      );
      const nextY = Math.max(
        0.08,
        Math.min(0.92, clip.transform.y + e.translationY / Math.max(1, stageHeight))
      );
      translateX.value = 0;
      translateY.value = 0;
      runOnJS(onCommitPosition)(
        Math.round(nextX * 1000) / 1000,
        Math.round(nextY * 1000) / 1000
      );
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          animatedStyle,
          {
            position: 'absolute',
            left: `${clip.transform.x * 100}%`,
            top: `${clip.transform.y * 100}%`,
            marginLeft: -90,
            marginTop: -18,
            width: 180,
          },
        ]}
        className={`px-2.5 py-1.5 rounded-lg items-center ${
          selected ? 'border-2 border-studio-blue' : 'border border-white/20'
        }`}
      >
        <View
          style={{
            backgroundColor: clip.text?.backgroundColor ?? 'rgba(18,18,20,0.78)',
            borderRadius: 6,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <Text
            style={{ color: clip.text?.color ?? '#F4F4F5' }}
            className="text-xs font-semibold text-center"
            numberOfLines={2}
          >
            {clip.text?.content ?? clip.name}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function MobileEditorScreen() {
  const {
    activeProject,
    playheadSec,
    isPlaying,
    selectedClipId,
    undoStack,
    redoStack,
    dirtySync,
    savingProject,
    setPlayheadSec,
    setIsPlaying,
    selectClip,
    undo,
    redo,
    splitClipAtPlayhead,
    rippleDeleteClip,
    updateClip,
    addTextOverlay,
    generateAutoCaptions,
    saveActiveProject,
    magicResize,
    setClipBlendMode,
  } = useMobileStore();

  const [toolSheet, setToolSheet] = useState<ToolSheet>('none');
  const [exportOpen, setExportOpen] = useState(false);
  const [stageLayout, setStageLayout] = useState({ width: 320, height: 220 });

  // 60fps Reanimated shared values for timeline pan-scrub & pinch-to-zoom
  const zoomPxPerSec = useSharedValue(40);
  const pinchStartZoom = useSharedValue(40);
  const canvasScale = useSharedValue(1);
  const scrubStartSec = useSharedValue(0);
  const [zoomState, setZoomState] = useState(40);

  // Active video & overlay clips at playheadSec
  const activeVideoClip = useMemo(() => {
    if (!activeProject) return undefined;
    const videoTrack = activeProject.timeline.tracks.find((t) => t.type === 'video');
    return videoTrack?.clips.find(
      (c) => playheadSec >= c.startTimeSec && playheadSec <= c.startTimeSec + c.durationSec
    );
  }, [activeProject, playheadSec]);

  const activeOverlays = useMemo(() => {
    if (!activeProject) return [];
    const list: TimelineClip[] = [];
    for (const track of activeProject.timeline.tracks) {
      if (track.type === 'video' || track.type === 'voiceover' || track.type === 'music_sfx') {
        continue;
      }
      for (const clip of track.clips) {
        if (playheadSec >= clip.startTimeSec && playheadSec <= clip.startTimeSec + clip.durationSec) {
          list.push(clip);
        }
      }
    }
    return list;
  }, [activeProject, playheadSec]);

  const selectedClip = useMemo(() => {
    if (!activeProject || !selectedClipId) return null;
    for (const track of activeProject.timeline.tracks) {
      const found = track.clips.find((c) => c.id === selectedClipId);
      if (found) return found;
    }
    return null;
  }, [activeProject, selectedClipId]);

  const videoSource = activeVideoClip?.mediaUrl?.endsWith('.mp4')
    ? resolveMobileMediaUrl(activeVideoClip.mediaUrl) ?? null
    : null;

  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    if (!videoSource) return;
    if (isPlaying) {
      player.play();
    } else {
      player.pause();
    }
  }, [isPlaying, player, videoSource]);

  // Playback ticker on mobile
  useEffect(() => {
    if (!isPlaying || !activeProject) return;
    const interval = setInterval(() => {
      const current = useMobileStore.getState().playheadSec;
      const maxDur = activeProject.timeline.durationSec || 0;
      const next = current + 0.05;
      if (maxDur > 0 && next >= maxDur) {
        setPlayheadSec(maxDur);
        setIsPlaying(false);
      } else {
        setPlayheadSec(next);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [isPlaying, activeProject?.timeline.durationSec, setPlayheadSec, setIsPlaying]);

  // Pinch-to-zoom Preview Canvas gesture
  const canvasPinch = Gesture.Pinch().onUpdate((e) => {
    canvasScale.value = Math.max(0.7, Math.min(2.2, e.scale));
  });
  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: canvasScale.value }],
  }));

  // 60fps Timeline Scrub + Pinch-to-Zoom gestures
  const timelinePan = Gesture.Pan()
    .onStart(() => {
      scrubStartSec.value = playheadSec;
    })
    .onUpdate((e) => {
      const next = Math.max(0, scrubStartSec.value - e.translationX / Math.max(8, zoomPxPerSec.value));
      runOnJS(setPlayheadSec)(Math.round(next * 100) / 100);
    });

  const timelinePinch = Gesture.Pinch()
    .onStart(() => {
      pinchStartZoom.value = zoomPxPerSec.value;
    })
    .onUpdate((e) => {
      const nextZoom = Math.max(12, Math.min(140, pinchStartZoom.value * e.scale));
      zoomPxPerSec.value = nextZoom;
      runOnJS(setZoomState)(Math.round(nextZoom));
    });

  const timelineGesture = Gesture.Simultaneous(timelinePan, timelinePinch);

  if (!activeProject) {
    return (
      <View className="flex-1 bg-studio-bg items-center justify-center p-6">
        <Text className="text-sm text-studio-secondary text-center">
          Open a project from the Projects tab to launch the Touch Timeline Editor.
        </Text>
      </View>
    );
  }

  const ratioPreset =
    ASPECT_RATIO_PRESETS[activeProject.aspectRatio] ?? ASPECT_RATIO_PRESETS['16:9'];
  const totalSec = Math.max(20, activeProject.timeline.durationSec + 4);
  const timelineWidth = Math.max(600, totalSec * zoomState);

  return (
    <View className="flex-1 bg-studio-bg">
      {/* Top Bar: Project, Magic Resize, Cloud Sync, Export */}
      <View className="px-3 py-2 border-b border-studio-border bg-studio-surface flex-row items-center justify-between gap-2">
        <Pressable
          onPress={() => {
            const order: AspectRatio[] = ['16:9', '9:16', '1:1'];
            const next = order[(order.indexOf(activeProject.aspectRatio) + 1) % order.length]!;
            void magicResize(next);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-studio-bg border border-studio-border"
        >
          <Text className="text-[11px] font-mono text-studio-text">
            {activeProject.aspectRatio}
          </Text>
        </Pressable>

        <Text className="text-xs font-semibold text-studio-text flex-1 text-center" numberOfLines={1}>
          {activeProject.title}
        </Text>

        <View className="flex-row items-center gap-1.5">
          <Pressable
            onPress={() => void saveActiveProject()}
            disabled={savingProject}
            className={`px-2.5 py-1.5 rounded-lg border flex-row items-center gap-1 ${
              dirtySync ? 'border-amber-600 bg-amber-950/30' : 'border-studio-border bg-studio-bg'
            }`}
          >
            <Cloud size={13} color={dirtySync ? '#F59E0B' : STUDIO_DARK_THEME.textSecondary} />
            <Text className="text-[11px] text-studio-text">
              {savingProject ? '...' : `v${activeProject.syncVersion}`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setExportOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-studio-blue flex-row items-center gap-1"
          >
            <Download size={13} color="#FFFFFF" />
            <Text className="text-[11px] font-semibold text-white">Export</Text>
          </Pressable>
        </View>
      </View>

      {/* Top Section: Full-width Pinch-to-Zoom Video Preview Canvas + Touch-Drag Overlays */}
      <View
        className="h-[38%] bg-[#0C0C0E] items-center justify-center overflow-hidden p-3"
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setStageLayout({ width, height });
        }}
      >
        <GestureDetector gesture={canvasPinch}>
          <Animated.View
            style={[
              canvasAnimatedStyle,
              {
                aspectRatio: ratioPreset.ratio,
                maxWidth: '100%',
                maxHeight: '100%',
                backgroundColor: '#121214',
                borderWidth: 1,
                borderColor: '#2E2E35',
                overflow: 'hidden',
              },
            ]}
          >
            {videoSource ? (
              <VideoView
                player={player}
                style={{ width: '100%', height: '100%' }}
                nativeControls={false}
              />
            ) : (
              <View className="flex-1 items-center justify-center p-4">
                <Text className="text-xs font-semibold text-studio-text">
                  {activeVideoClip?.name ?? 'Timeline Preview'}
                </Text>
                <Text className="text-[11px] font-mono text-studio-muted mt-1">
                  {formatTimecode(playheadSec, activeProject.fps)}
                </Text>
              </View>
            )}

            {/* Touch-Draggable Text & Overlay Chips */}
            {activeOverlays.map((clip) => (
              <DraggableOverlayChip
                key={clip.id}
                clip={clip}
                stageWidth={stageLayout.width}
                stageHeight={stageLayout.height}
                selected={selectedClipId === clip.id}
                onSelect={() => selectClip(clip.id)}
                onCommitPosition={(x, y) =>
                  updateClip(clip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, x, y },
                  }))
                }
              />
            ))}
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Middle Bar: Play/Pause, Undo/Redo, Precise Timecode */}
      <View className="px-4 py-2 border-y border-studio-border bg-studio-surface flex-row items-center justify-between">
        <Text className="text-xs font-mono text-studio-text">
          {formatTimecode(playheadSec, activeProject.fps)}
        </Text>

        <View className="flex-row items-center gap-4">
          <Pressable disabled={undoStack.length === 0} onPress={undo} className="p-1.5">
            <Undo2
              size={18}
              color={
                undoStack.length === 0
                  ? STUDIO_DARK_THEME.textMuted
                  : STUDIO_DARK_THEME.textPrimary
              }
            />
          </Pressable>

          <Pressable
            onPress={() => setIsPlaying(!isPlaying)}
            className="w-9 h-9 rounded-full bg-studio-blue items-center justify-center"
          >
            {isPlaying ? (
              <Pause size={16} color="#FFFFFF" />
            ) : (
              <Play size={16} color="#FFFFFF" />
            )}
          </Pressable>

          <Pressable disabled={redoStack.length === 0} onPress={redo} className="p-1.5">
            <Redo2
              size={18}
              color={
                redoStack.length === 0
                  ? STUDIO_DARK_THEME.textMuted
                  : STUDIO_DARK_THEME.textPrimary
              }
            />
          </Pressable>
        </View>

        <Text className="text-xs font-mono text-studio-secondary">
          {formatTimecode(activeProject.timeline.durationSec, activeProject.fps)}
        </Text>
      </View>

      {/* Bottom Section: 60fps Pinch-to-Zoom & Scrub Multi-Track Timeline */}
      <View className="flex-1 bg-studio-bg relative">
        <GestureDetector gesture={timelineGesture}>
          <View className="flex-1 overflow-hidden">
            {/* Fixed Center Playhead Red Line */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: '50%',
                top: 0,
                bottom: 0,
                width: 2,
                backgroundColor: STUDIO_DARK_THEME.playhead,
                zIndex: 30,
              }}
            />

            <ScrollView className="flex-1" contentContainerStyle={{ paddingVertical: 10 }}>
              <View
                style={{
                  width: timelineWidth,
                  transform: [{ translateX: 180 - playheadSec * zoomState }],
                }}
                className="gap-1.5"
              >
                {activeProject.timeline.tracks.map((track) => {
                  const color = STUDIO_DARK_THEME.trackColors[track.type];
                  return (
                    <View key={track.id} className="h-11 bg-studio-surface relative justify-center">
                      {track.clips.map((clip) => {
                        const left = clip.startTimeSec * zoomState;
                        const width = Math.max(28, clip.durationSec * zoomState);
                        const isSel = selectedClipId === clip.id;
                        return (
                          <Pressable
                            key={clip.id}
                            onPress={() => selectClip(clip.id)}
                            style={{
                              position: 'absolute',
                              left,
                              width,
                              height: 36,
                              backgroundColor: color.bg,
                              borderColor: isSel ? '#FFFFFF' : color.border,
                              borderWidth: isSel ? 2 : 1,
                              borderRadius: 6,
                              paddingHorizontal: 6,
                              justifyContent: 'center',
                            }}
                          >
                            <Text className="text-[11px] font-medium text-white" numberOfLines={1}>
                              {clip.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </GestureDetector>

        {/* Contextual Speed / Filter / Audio Drawer */}
        {toolSheet !== 'none' && selectedClip && (
          <View className="border-t border-studio-border bg-studio-panel px-4 py-3 gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-semibold text-studio-text">
                {toolSheet.toUpperCase()} · {selectedClip.name}
              </Text>
              <Pressable onPress={() => setToolSheet('none')}>
                <Text className="text-xs text-studio-blue">Done</Text>
              </Pressable>
            </View>

            {toolSheet === 'speed' && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {([0.5, 1, 1.5, 2, 4] as const).map((spd) => (
                    <Pressable
                      key={spd}
                      onPress={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          speed: spd,
                          durationSec: Math.max(
                            0.4,
                            Math.round(((c.sourceOutSec - c.sourceInSec) / spd) * 100) / 100
                          ),
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border ${
                        selectedClip.speed === spd
                          ? 'bg-studio-blue border-studio-blue'
                          : 'bg-studio-bg border-studio-border'
                      }`}
                    >
                      <Text className="text-xs font-mono text-white">{spd}x</Text>
                    </Pressable>
                  ))}
                  {(Object.keys(SPEED_CURVE_PRESETS) as SpeedCurvePreset[])
                    .slice(1, 5)
                    .map((preset) => (
                      <Pressable
                        key={preset}
                        onPress={() =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            speedCurve: {
                              mode: 'curve',
                              preset,
                              points: SPEED_CURVE_PRESETS[preset].points,
                              opticalFlow: true,
                              keepAudioPitch: true,
                            },
                          }))
                        }
                        className="px-3 py-1.5 rounded-lg bg-studio-bg border border-studio-border"
                      >
                        <Text className="text-xs text-studio-text">
                          {SPEED_CURVE_PRESETS[preset].label}
                        </Text>
                      </Pressable>
                    ))}
                </View>
              </ScrollView>
            )}

            {toolSheet === 'filter' && (
              <View className="gap-2">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {LUT_PRESETS.map((lut) => (
                      <Pressable
                        key={lut.id}
                        onPress={() =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            colorGrade: { ...lut.grade, lutId: lut.id, lutIntensity: 100 },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg border ${
                          selectedClip.colorGrade?.lutId === lut.id
                            ? 'bg-studio-blue border-studio-blue'
                            : 'bg-studio-bg border-studio-border'
                        }`}
                      >
                        <Text className="text-xs text-white">{lut.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>

                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {(['normal', 'multiply', 'screen', 'overlay', 'soft_light'] as BlendMode[]).map(
                      (blend) => (
                        <Pressable
                          key={blend}
                          onPress={() => setClipBlendMode(selectedClip.id, blend)}
                          className={`px-2.5 py-1 rounded-lg border ${
                            selectedClip.blendMode === blend
                              ? 'bg-studio-blue border-studio-blue'
                              : 'bg-studio-bg border-studio-border'
                          }`}
                        >
                          <Text className="text-[11px] text-white capitalize">
                            {blend.replace(/_/g, ' ')}
                          </Text>
                        </Pressable>
                      )
                    )}
                    <Pressable
                      onPress={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: { ...c.transform, flipX: !c.transform.flipX },
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-studio-bg border border-studio-border"
                    >
                      <Text className="text-[11px] text-white">Flip H</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: {
                            ...c.transform,
                            rotation: (c.transform.rotation + 90) % 360,
                          },
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-studio-bg border border-studio-border"
                    >
                      <Text className="text-[11px] text-white">Rotate 90°</Text>
                    </Pressable>
                  </View>
                </ScrollView>
              </View>
            )}

            {toolSheet === 'audio' && (
              <View className="flex-row gap-2">
                {([0, 0.5, 1, 1.5] as const).map((vol) => (
                  <Pressable
                    key={vol}
                    onPress={() =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        audio: {
                          volume: vol,
                          muted: vol === 0,
                          fadeInSec: c.audio?.fadeInSec ?? 0.1,
                          fadeOutSec: c.audio?.fadeOutSec ?? 0.1,
                          pitchSemitones: c.audio?.pitchSemitones ?? 0,
                          studioSound: true,
                          noiseReduction: 40,
                          dialogueLeveler: true,
                          beatMarkers: c.audio?.beatMarkers ?? [],
                        },
                      }))
                    }
                    className="flex-1 py-1.5 rounded-lg bg-studio-bg border border-studio-border items-center"
                  >
                    <Text className="text-xs font-mono text-studio-text">
                      {Math.round(vol * 100)}%
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Contextual CapCut/VN Bottom Toolbar */}
        <View className="border-t border-studio-border bg-studio-surface px-2 py-2 flex-row items-center justify-around">
          <Pressable onPress={() => splitClipAtPlayhead()} className="items-center gap-1 px-2">
            <Scissors size={17} color={STUDIO_DARK_THEME.textPrimary} />
            <Text className="text-[10px] text-studio-secondary">Split</Text>
          </Pressable>

          <Pressable
            onPress={() => setToolSheet((s) => (s === 'speed' ? 'none' : 'speed'))}
            className="items-center gap-1 px-2"
          >
            <Gauge size={17} color={STUDIO_DARK_THEME.textPrimary} />
            <Text className="text-[10px] text-studio-secondary">Speed</Text>
          </Pressable>

          <Pressable onPress={() => void generateAutoCaptions()} className="items-center gap-1 px-2">
            <Sparkles size={17} color={STUDIO_DARK_THEME.accentPrimary} />
            <Text className="text-[10px] text-studio-secondary">Captions</Text>
          </Pressable>

          <Pressable onPress={() => addTextOverlay('Mobile Title')} className="items-center gap-1 px-2">
            <Type size={17} color={STUDIO_DARK_THEME.textPrimary} />
            <Text className="text-[10px] text-studio-secondary">Text</Text>
          </Pressable>

          <Pressable
            onPress={() => setToolSheet((s) => (s === 'audio' ? 'none' : 'audio'))}
            className="items-center gap-1 px-2"
          >
            <Volume2 size={17} color={STUDIO_DARK_THEME.textPrimary} />
            <Text className="text-[10px] text-studio-secondary">Audio</Text>
          </Pressable>

          <Pressable
            onPress={() => setToolSheet((s) => (s === 'filter' ? 'none' : 'filter'))}
            className="items-center gap-1 px-2"
          >
            <Palette size={17} color={STUDIO_DARK_THEME.textPrimary} />
            <Text className="text-[10px] text-studio-secondary">Filter</Text>
          </Pressable>

          {selectedClipId && (
            <Pressable
              onPress={() => rippleDeleteClip(selectedClipId)}
              className="items-center gap-1 px-2"
            >
              <Trash2 size={17} color="#EF4444" />
              <Text className="text-[10px] text-red-400">Delete</Text>
            </Pressable>
          )}
        </View>
      </View>

      <MobileExportModal visible={exportOpen} onClose={() => setExportOpen(false)} />
    </View>
  );
}
