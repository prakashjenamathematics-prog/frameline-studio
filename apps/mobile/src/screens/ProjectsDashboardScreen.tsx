import {
  type AspectRatio,
  PROJECT_TEMPLATES,
  STUDIO_DARK_THEME,
  formatDurationMMSS,
} from '@frameline/shared';
import { Clock, Film, HelpCircle, Layers, LogOut, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

const LOGO_IMAGE = require('../../assets/frameline-logo.png');
import { useMobileStore } from '../store/useMobileStore';

interface Props {
  onOpenEditor: () => void;
  onOpenScript: () => void;
}

export function ProjectsDashboardScreen({ onOpenEditor, onOpenScript }: Props) {
  const {
    projects,
    loadingLibrary,
    loadLibrary,
    openProject,
    createProject,
    deleteProject,
    setGuideOpen,
    logout,
    user,
  } = useMobileStore();

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) return;
    setCreating(true);
    try {
      await createProject({ title: title.trim(), aspectRatio });
      setTitle('');
      setShowNew(false);
      onOpenScript();
    } finally {
      setCreating(false);
    }
  };

  return (
    <View className="flex-1 bg-studio-bg">
      {/* Top Bar */}
      <View className="px-4 py-3 border-b border-studio-border bg-studio-surface flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5">
          <View className="bg-white rounded-md px-2 py-0.5">
            <Image
              source={LOGO_IMAGE}
              resizeMode="contain"
              style={{ width: 96, height: 30 }}
            />
          </View>
          <Text className="text-[11px] text-studio-secondary" numberOfLines={1}>
            {user?.email || user?.phoneNumber || user?.name}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => setGuideOpen(true)}
            className="p-2 rounded-lg bg-studio-bg border border-studio-border"
          >
            <HelpCircle size={16} color={STUDIO_DARK_THEME.accentPrimary} />
          </Pressable>
          <Pressable
            onPress={() => setShowNew(true)}
            className="px-3.5 py-2 rounded-lg bg-studio-blue flex-row items-center gap-1.5"
          >
            <Plus size={15} color="#FFFFFF" />
            <Text className="text-xs font-semibold text-white">New</Text>
          </Pressable>
          <Pressable
            onPress={() => void logout()}
            className="p-2 rounded-lg bg-studio-bg border border-studio-border"
          >
            <LogOut size={16} color={STUDIO_DARK_THEME.textSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={loadingLibrary}
            onRefresh={() => void loadLibrary()}
            tintColor={STUDIO_DARK_THEME.accentPrimary}
          />
        }
      >
        <Text className="text-xs font-semibold uppercase tracking-wider text-studio-secondary">
          Cloud Projects ({projects.length})
        </Text>

        {projects.length === 0 ? (
          <View className="bg-studio-surface border border-studio-border rounded-2xl p-6 items-center gap-2">
            <Film size={28} color={STUDIO_DARK_THEME.textMuted} />
            <Text className="text-sm font-medium text-studio-text">No projects yet</Text>
            <Text className="text-xs text-studio-secondary text-center">
              Tap New to start a 20-minute AI video or pick a template below.
            </Text>
          </View>
        ) : (
          projects.map((proj) => (
            <View
              key={proj.id}
              className="bg-studio-surface border border-studio-border rounded-2xl p-4 gap-3"
            >
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-studio-text" numberOfLines={1}>
                    {proj.title}
                  </Text>
                  <View className="flex-row items-center gap-3 mt-1.5">
                    <Text className="text-[11px] text-studio-secondary font-mono">
                      {proj.aspectRatio} · {proj.fps}fps
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <Layers size={12} color={STUDIO_DARK_THEME.textSecondary} />
                      <Text className="text-[11px] text-studio-secondary">
                        {proj.sceneCount} beats
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <Clock size={12} color={STUDIO_DARK_THEME.textSecondary} />
                      <Text className="text-[11px] text-studio-secondary font-mono">
                        {formatDurationMMSS(proj.durationSec)}
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable onPress={() => void deleteProject(proj.id)} className="p-1.5">
                  <Trash2 size={15} color={STUDIO_DARK_THEME.textMuted} />
                </Pressable>
              </View>

              <View className="flex-row gap-2 pt-2 border-t border-studio-border">
                <Pressable
                  onPress={() => void openProject(proj.id).then(onOpenScript)}
                  className="flex-1 py-2.5 rounded-xl bg-studio-panel border border-studio-border items-center"
                >
                  <Text className="text-xs font-medium text-studio-text">Script</Text>
                </Pressable>
                <Pressable
                  onPress={() => void openProject(proj.id).then(onOpenEditor)}
                  className="flex-1 py-2.5 rounded-xl bg-studio-blue items-center"
                >
                  <Text className="text-xs font-semibold text-white">Open Editor</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}

        <Text className="text-xs font-semibold uppercase tracking-wider text-studio-secondary mt-2">
          Quick Templates
        </Text>

        <View className="gap-2.5">
          {PROJECT_TEMPLATES.slice(0, 4).map((tpl) => (
            <Pressable
              key={tpl.id}
              onPress={() => {
                setTitle(tpl.name);
                setAspectRatio(tpl.aspectRatio);
                setShowNew(true);
              }}
              className="bg-studio-surface border border-studio-border rounded-xl p-3.5 gap-1"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-studio-text">{tpl.name}</Text>
                <Text className="text-[10px] font-mono text-studio-secondary px-2 py-0.5 rounded bg-studio-bg border border-studio-border">
                  {tpl.aspectRatio}
                </Text>
              </View>
              <Text className="text-[11px] text-studio-secondary" numberOfLines={2}>
                {tpl.description}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* New Project Modal */}
      <Modal visible={showNew} transparent animationType="fade">
        <View className="flex-1 bg-black/75 justify-center p-5">
          <View className="bg-studio-surface border border-studio-border rounded-2xl p-5 gap-4">
            <Text className="text-base font-semibold text-studio-text">New Project</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Project title"
              placeholderTextColor={STUDIO_DARK_THEME.textMuted}
              className="bg-studio-bg border border-studio-border rounded-xl px-3.5 py-3 text-sm text-studio-text"
            />
            <View className="flex-row gap-2">
              {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
                <Pressable
                  key={ratio}
                  onPress={() => setAspectRatio(ratio)}
                  className={`flex-1 py-2.5 rounded-xl border items-center ${
                    aspectRatio === ratio
                      ? 'bg-studio-blue border-studio-blue'
                      : 'bg-studio-bg border-studio-border'
                  }`}
                >
                  <Text className="text-xs font-mono font-semibold text-white">{ratio}</Text>
                </Pressable>
              ))}
            </View>
            <View className="flex-row gap-2 pt-1">
              <Pressable
                onPress={() => setShowNew(false)}
                className="flex-1 py-3 rounded-xl border border-studio-border items-center"
              >
                <Text className="text-xs font-medium text-studio-secondary">Cancel</Text>
              </Pressable>
              <Pressable
                disabled={creating}
                onPress={() => void handleCreate()}
                className="flex-1 py-3 rounded-xl bg-studio-blue items-center"
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-xs font-semibold text-white">Create</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
