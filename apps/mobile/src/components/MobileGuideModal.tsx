import { STUDIO_DARK_THEME } from '@frameline/shared';
import { HelpCircle, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useMobileStore } from '../store/useMobileStore';

const MOBILE_GUIDE_UNITS = [
  {
    unit: 1,
    title: 'Unit 1 — Projects & Sync',
    summary: 'Create vertical Reels (9:16), YouTube (16:9), or Square (1:1) projects synced to your desktop.',
    steps: [
      'Tap New on the Projects tab to start from a blank canvas or template.',
      'All edits save automatically and stay in sync with your Web workspace.',
    ],
  },
  {
    unit: 2,
    title: 'Unit 2 — Story & Script',
    summary: 'Write scripts up to 20 minutes and split them into timed visual scenes.',
    steps: [
      'Tap Script, Voiceover, and Subtitles pills to pick different languages for each.',
      'Tap Auto-Breakdown to divide long text into 5–10s scenes, then tap Build All.',
    ],
  },
  {
    unit: 3,
    title: 'Unit 3 — Cast & Voices',
    summary: 'Keep recurring speakers consistent across every scene.',
    steps: [
      'Save a person with a short @Handle (like @Aarav) and voice profile.',
      'Mention @Aarav in your script so every scene keeps the same look and voice.',
    ],
  },
  {
    unit: 4,
    title: 'Unit 4 — Touch Canvas & Photo FX',
    summary: 'Adjust layers, blend modes, color filters, flip/rotate, and drag overlays.',
    steps: [
      'Pinch the top canvas to zoom and drag text or photo chips anywhere on screen.',
      'Use Filter & Layer tools to apply Blend Modes, LUT looks, or Flip/Rotate 90°.',
    ],
  },
  {
    unit: 5,
    title: 'Unit 5 — Timeline & Cloud Export',
    summary: 'Scrub smoothly at 60fps, split clips, and render 1080p/4K MP4 on the server.',
    steps: [
      'Swipe horizontally on the timeline to scrub and pinch with two fingers to zoom.',
      'Tap Export in the top bar to render MP4 on the cloud without draining your battery.',
    ],
  },
];

export function MobileGuideModal() {
  const { guideOpen, completeGuide } = useMobileStore();
  const [idx, setIdx] = useState(0);

  const unit = MOBILE_GUIDE_UNITS[idx]!;

  return (
    <Modal visible={guideOpen} transparent animationType="fade">
      <View className="flex-1 bg-black/75 justify-center p-5">
        <View className="bg-studio-surface border border-studio-border rounded-2xl p-5 gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <HelpCircle size={18} color={STUDIO_DARK_THEME.accentPrimary} />
              <Text className="text-sm font-semibold text-studio-text">App Guide</Text>
            </View>
            <Pressable onPress={() => void completeGuide()}>
              <X size={18} color={STUDIO_DARK_THEME.textSecondary} />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-1.5">
              {MOBILE_GUIDE_UNITS.map((item, i) => (
                <Pressable
                  key={item.unit}
                  onPress={() => setIdx(i)}
                  className={`px-2.5 py-1 rounded-lg border ${
                    i === idx
                      ? 'bg-studio-blue border-studio-blue'
                      : 'bg-studio-bg border-studio-border'
                  }`}
                >
                  <Text className="text-xs font-medium text-white">Unit {item.unit}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <View className="gap-2">
            <Text className="text-base font-semibold text-studio-text">{unit.title}</Text>
            <Text className="text-xs text-studio-secondary">{unit.summary}</Text>
          </View>

          <View className="bg-studio-bg border border-studio-border rounded-xl p-3.5 gap-2">
            {unit.steps.map((s, sIdx) => (
              <Text key={sIdx} className="text-xs text-studio-text leading-5">
                {sIdx + 1}. {s}
              </Text>
            ))}
          </View>

          <View className="flex-row justify-between items-center pt-1">
            <Pressable onPress={() => void completeGuide()}>
              <Text className="text-xs text-studio-secondary">Skip</Text>
            </Pressable>

            <View className="flex-row gap-2">
              {idx > 0 && (
                <Pressable
                  onPress={() => setIdx((i) => i - 1)}
                  className="px-3.5 py-2 rounded-xl border border-studio-border"
                >
                  <Text className="text-xs text-studio-text">Back</Text>
                </Pressable>
              )}
              {idx < MOBILE_GUIDE_UNITS.length - 1 ? (
                <Pressable
                  onPress={() => setIdx((i) => i + 1)}
                  className="px-4 py-2 rounded-xl bg-studio-blue"
                >
                  <Text className="text-xs font-semibold text-white">Next Unit</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void completeGuide()}
                  className="px-4 py-2 rounded-xl bg-studio-blue"
                >
                  <Text className="text-xs font-semibold text-white">Done</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
