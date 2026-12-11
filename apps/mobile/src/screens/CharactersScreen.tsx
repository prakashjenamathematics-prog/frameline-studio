import { STUDIO_DARK_THEME, SUPPORTED_LANGUAGES } from '@frameline/shared';
import { Mic, Plus, Trash2, UserCheck } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useMobileStore } from '../store/useMobileStore';

export function CharactersScreen() {
  const { characters, createCharacter, deleteCharacter } = useMobileStore();

  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !prompt.trim()) return;
    setSaving(true);
    try {
      await createCharacter({
        name: name.trim(),
        handle: handle.trim() || name.trim(),
        descriptionPrompt: prompt.trim(),
        voiceId: SUPPORTED_LANGUAGES[0]?.accents[0]?.voiceId ?? 'fl_en_us_alex',
        voiceLanguage: 'en',
      });
      setName('');
      setHandle('');
      setPrompt('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-studio-bg" contentContainerStyle={{ padding: 16, gap: 14 }}>
      {/* Quick Character Creator */}
      <View className="bg-studio-surface border border-studio-border rounded-2xl p-4 gap-3">
        <Text className="text-sm font-semibold text-studio-text">Add Character Anchor</Text>
        <View className="flex-row gap-2">
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name (e.g. Aarav)"
            placeholderTextColor={STUDIO_DARK_THEME.textMuted}
            className="flex-1 bg-studio-bg border border-studio-border rounded-xl px-3 py-2.5 text-xs text-studio-text"
          />
          <TextInput
            value={handle}
            onChangeText={setHandle}
            placeholder="@Handle"
            placeholderTextColor={STUDIO_DARK_THEME.textMuted}
            className="w-28 bg-studio-bg border border-studio-border rounded-xl px-3 py-2.5 text-xs font-mono text-studio-text"
          />
        </View>
        <TextInput
          multiline
          value={prompt}
          onChangeText={setPrompt}
          placeholder="Physical appearance, wardrobe, and lighting consistency prompt..."
          placeholderTextColor={STUDIO_DARK_THEME.textMuted}
          className="min-h-[76px] bg-studio-bg border border-studio-border rounded-xl p-3 text-xs text-studio-text"
        />
        <Pressable
          disabled={saving}
          onPress={() => void handleSave()}
          className="bg-studio-blue rounded-xl py-3 flex-row items-center justify-center gap-1.5"
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Plus size={15} color="#FFFFFF" />
          )}
          <Text className="text-xs font-semibold text-white">Save to Cloud Library</Text>
        </Pressable>
      </View>

      <Text className="text-xs font-semibold uppercase tracking-wider text-studio-secondary">
        Synced Characters ({characters.length})
      </Text>

      {characters.map((char) => (
        <View
          key={char.id}
          className="bg-studio-surface border border-studio-border rounded-2xl p-4 gap-2"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2.5">
              <View className="w-9 h-9 rounded-xl bg-studio-panel border border-studio-border items-center justify-center">
                <UserCheck size={16} color={STUDIO_DARK_THEME.accentPrimary} />
              </View>
              <View>
                <Text className="text-sm font-semibold text-studio-text">{char.name}</Text>
                <Text className="text-xs font-mono text-studio-blue">@{char.handle}</Text>
              </View>
            </View>
            <Pressable onPress={() => void deleteCharacter(char.id)} className="p-1.5">
              <Trash2 size={15} color={STUDIO_DARK_THEME.textMuted} />
            </Pressable>
          </View>

          <Text className="text-xs text-studio-secondary">{char.descriptionPrompt}</Text>
          <View className="flex-row items-center justify-between pt-2 border-t border-studio-border">
            <View className="flex-row items-center gap-1">
              <Mic size={12} color={STUDIO_DARK_THEME.textSecondary} />
              <Text className="text-[11px] text-studio-secondary">{char.voiceId}</Text>
            </View>
            <Text className="text-[11px] font-mono text-studio-muted">
              Seed #{char.visualSeed}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
