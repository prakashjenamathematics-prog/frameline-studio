import {
  type LanguageCode,
  MAX_VIDEO_DURATION_SEC,
  STUDIO_DARK_THEME,
  SUPPORTED_LANGUAGES,
  countScriptWords,
  estimateSpeechDurationSec,
  formatDurationMMSS,
} from '@frameline/shared';
import { AtSign, Sparkles, Wand2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useMobileStore } from '../store/useMobileStore';

interface Props {
  onOpenEditor: () => void;
}

export function ScriptScreen({ onOpenEditor }: Props) {
  const {
    activeProject,
    characters,
    runScriptBreakdown,
    generateAllScenes,
    generateAutoCaptions,
    activeJobs,
  } = useMobileStore();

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
  const [breakingDown, setBreakingDown] = useState(false);

  useEffect(() => {
    if (!activeProject) return;
    setRawScript(activeProject.scriptConfig.rawScript);
    setScriptLang(activeProject.scriptConfig.scriptLanguage);
    setVoiceLang(activeProject.scriptConfig.voiceoverLanguage);
    setSubLang(activeProject.scriptConfig.subtitleLanguage);
  }, [activeProject?.id]);

  const wordCount = useMemo(() => countScriptWords(rawScript), [rawScript]);
  const estSeconds = useMemo(
    () => estimateSpeechDurationSec(rawScript, scriptLang, 140),
    [rawScript, scriptLang]
  );

  const runningJob = useMemo(() => {
    if (!activeProject) return null;
    return Object.values(activeJobs).find(
      (j) =>
        j.projectId === activeProject.id &&
        (j.status === 'queued' || j.status === 'processing')
    );
  }, [activeJobs, activeProject]);

  if (!activeProject) {
    return (
      <View className="flex-1 bg-studio-bg items-center justify-center p-6">
        <Text className="text-sm text-studio-secondary text-center">
          Open or create a project from the Projects tab to edit scripts up to 20 minutes.
        </Text>
      </View>
    );
  }

  const cycleLang = (current: LanguageCode, setter: (l: LanguageCode) => void) => {
    const idx = SUPPORTED_LANGUAGES.findIndex((l) => l.code === current);
    const next = SUPPORTED_LANGUAGES[(idx + 1) % SUPPORTED_LANGUAGES.length]!;
    setter(next.code);
  };

  return (
    <ScrollView className="flex-1 bg-studio-bg" contentContainerStyle={{ padding: 16, gap: 14 }}>
      {/* Header & Pacing Meter */}
      <View className="bg-studio-surface border border-studio-border rounded-2xl p-4 gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-studio-text" numberOfLines={1}>
            {activeProject.title}
          </Text>
          <Text className="text-xs font-mono text-studio-text px-2 py-1 rounded bg-studio-bg border border-studio-border">
            {formatDurationMMSS(estSeconds)} / 20:00
          </Text>
        </View>

        <View className="h-1.5 bg-studio-bg rounded-full overflow-hidden">
          <View
            className="h-full bg-studio-blue"
            style={{ width: `${Math.min(100, (estSeconds / MAX_VIDEO_DURATION_SEC) * 100)}%` }}
          />
        </View>

        <Text className="text-[11px] text-studio-secondary">
          {wordCount} words · Tap language pills to cycle Script / Voice / Subtitle languages
        </Text>

        {/* Independent Language Pills */}
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => cycleLang(scriptLang, setScriptLang)}
            className="flex-1 py-2 px-2 rounded-xl bg-studio-bg border border-studio-border items-center"
          >
            <Text className="text-[10px] text-studio-muted">Script</Text>
            <Text className="text-xs font-semibold text-studio-text uppercase">{scriptLang}</Text>
          </Pressable>
          <Pressable
            onPress={() => cycleLang(voiceLang, setVoiceLang)}
            className="flex-1 py-2 px-2 rounded-xl bg-studio-bg border border-studio-border items-center"
          >
            <Text className="text-[10px] text-studio-muted">Voiceover</Text>
            <Text className="text-xs font-semibold text-studio-text uppercase">{voiceLang}</Text>
          </Pressable>
          <Pressable
            onPress={() => cycleLang(subLang, setSubLang)}
            className="flex-1 py-2 px-2 rounded-xl bg-studio-bg border border-studio-border items-center"
          >
            <Text className="text-[10px] text-studio-muted">Subtitles</Text>
            <Text className="text-xs font-semibold text-studio-text uppercase">{subLang}</Text>
          </Pressable>
        </View>
      </View>

      {/* @Character Quick Insert */}
      {characters.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
          <View className="flex-row items-center gap-2">
            <AtSign size={14} color={STUDIO_DARK_THEME.textSecondary} />
            {characters.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setRawScript((prev) => `${prev} @${c.handle} `)}
                className="px-2.5 py-1.5 rounded-lg bg-studio-surface border border-studio-border"
              >
                <Text className="text-xs font-mono text-studio-text">@{c.handle}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {/* Script Input */}
      <TextInput
        multiline
        textAlignVertical="top"
        value={rawScript}
        onChangeText={setRawScript}
        placeholder="# Chapter 1&#10;@Aarav steps onto the pier..."
        placeholderTextColor={STUDIO_DARK_THEME.textMuted}
        className="min-h-[180px] bg-studio-surface border border-studio-border rounded-2xl p-4 text-sm text-studio-text"
      />

      {/* Action Buttons */}
      <View className="flex-row gap-2">
        <Pressable
          disabled={breakingDown || !rawScript.trim()}
          onPress={async () => {
            setBreakingDown(true);
            try {
              await runScriptBreakdown({
                rawScript,
                scriptLanguage: scriptLang,
                voiceoverLanguage: voiceLang,
                subtitleLanguage: subLang,
                autoRemoveFillers: true,
                bilingualSubtitles: true,
              });
            } finally {
              setBreakingDown(false);
            }
          }}
          className="flex-1 py-3 rounded-xl bg-studio-panel border border-studio-border flex-row items-center justify-center gap-2"
        >
          {breakingDown ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Sparkles size={15} color={STUDIO_DARK_THEME.accentPrimary} />
          )}
          <Text className="text-xs font-semibold text-studio-text">Auto-Breakdown</Text>
        </Pressable>

        <Pressable
          disabled={activeProject.scenes.length === 0 || Boolean(runningJob)}
          onPress={() => void generateAllScenes()}
          className="flex-1 py-3 rounded-xl bg-studio-blue flex-row items-center justify-center gap-2"
        >
          {runningJob ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Wand2 size={15} color="#FFFFFF" />
          )}
          <Text className="text-xs font-semibold text-white">Generate All</Text>
        </Pressable>
      </View>

      {runningJob && (
        <View className="bg-studio-panel border border-studio-border rounded-xl p-3 flex-row items-center justify-between">
          <Text className="text-xs text-studio-text flex-1" numberOfLines={1}>
            {runningJob.stageLabel}
          </Text>
          <Text className="text-xs font-mono text-studio-blue ml-2">{runningJob.progress}%</Text>
        </View>
      )}

      {/* Scene List */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold text-studio-secondary">
            Timed Beats ({activeProject.scenes.length})
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => void generateAutoCaptions({ subtitleLanguage: subLang, bilingual: true })}
              className="px-2.5 py-1 rounded-lg bg-studio-surface border border-studio-border"
            >
              <Text className="text-[11px] text-studio-text">Auto-Captions</Text>
            </Pressable>
            <Pressable
              onPress={onOpenEditor}
              className="px-2.5 py-1 rounded-lg bg-studio-blue"
            >
              <Text className="text-[11px] font-semibold text-white">Timeline</Text>
            </Pressable>
          </View>
        </View>

        {activeProject.scenes.map((scene) => (
          <View
            key={scene.id}
            className="bg-studio-surface border border-studio-border rounded-xl p-3.5 gap-1.5"
          >
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-semibold text-studio-text">
                #{scene.order + 1} · {scene.title}
              </Text>
              <Text className="text-[11px] font-mono text-studio-secondary">
                {(scene.lockedDurationSec ?? scene.estimatedDurationSec).toFixed(1)}s ·{' '}
                {scene.status}
              </Text>
            </View>
            <Text className="text-xs text-studio-secondary">{scene.narrationText}</Text>
            <Text className="text-[10px] text-studio-muted">
              {scene.camera.shotType.replace(/_/g, ' ')} · {scene.camera.movement.replace(/_/g, ' ')}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
