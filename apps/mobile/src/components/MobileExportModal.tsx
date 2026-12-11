import {
  type ExportResolution,
  type FrameRate,
  STUDIO_DARK_THEME,
} from '@frameline/shared';
import { CheckCircle2, Download, Film, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, Text, View } from 'react-native';
import { resolveMobileMediaUrl } from '../lib/api';
import { useMobileStore } from '../store/useMobileStore';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function MobileExportModal({ visible, onClose }: Props) {
  const { activeProject, startExport, activeJobs, projectJobs, loadProjectJobs } =
    useMobileStore();
  const [resolution, setResolution] = useState<ExportResolution>(
    activeProject?.exportConfig.resolution ?? '1080p'
  );
  const [fps, setFps] = useState<FrameRate>(activeProject?.exportConfig.fps ?? 30);
  const [jobId, setJobId] = useState<string | null>(null);

  useEffect(() => {
    if (visible && activeProject) {
      void loadProjectJobs();
    }
  }, [visible, activeProject?.id, loadProjectJobs]);

  const recentExports = useMemo(
    () =>
      projectJobs
        .filter((j) => j.type === 'project_export' && j.status === 'completed' && j.result?.outputUrl)
        .slice(0, 2),
    [projectJobs]
  );

  if (!activeProject) return null;

  const currentJob = jobId ? activeJobs[jobId] : undefined;
  const isBusy = currentJob?.status === 'queued' || currentJob?.status === 'processing';

  const handleStartExport = async () => {
    const job = await startExport({
      resolution,
      fps,
      format: 'mp4',
      codec: 'h264',
      captionMode: 'srt',
      includeChapters: true,
    });
    if (job) setJobId(job.id);
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View className="flex-1 bg-black/75 justify-end">
        <View className="bg-studio-surface border-t border-studio-border rounded-t-3xl p-5 gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Film size={18} color={STUDIO_DARK_THEME.accentPrimary} />
              <Text className="text-base font-semibold text-studio-text">
                Cloud FFmpeg Export
              </Text>
            </View>
            <Pressable onPress={onClose} className="p-1">
              <X size={18} color={STUDIO_DARK_THEME.textSecondary} />
            </Pressable>
          </View>

          <Text className="text-xs text-studio-secondary">
            Renders on server so your phone never freezes during 20-minute 1080p/4K exports.
          </Text>

          <View className="gap-2">
            <Text className="text-xs font-medium text-studio-secondary">Resolution</Text>
            <View className="flex-row gap-2">
              {(['720p', '1080p', '4k'] as const).map((res) => (
                <Pressable
                  key={res}
                  onPress={() => setResolution(res)}
                  className={`flex-1 py-2.5 rounded-xl border items-center ${
                    resolution === res
                      ? 'bg-studio-blue border-studio-blue'
                      : 'bg-studio-bg border-studio-border'
                  }`}
                >
                  <Text className="text-xs font-semibold text-white uppercase">{res}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="gap-2">
            <Text className="text-xs font-medium text-studio-secondary">Frame Rate</Text>
            <View className="flex-row gap-2">
              {([24, 30, 60] as const).map((rate) => (
                <Pressable
                  key={rate}
                  onPress={() => setFps(rate)}
                  className={`flex-1 py-2.5 rounded-xl border items-center ${
                    fps === rate
                      ? 'bg-studio-blue border-studio-blue'
                      : 'bg-studio-bg border-studio-border'
                  }`}
                >
                  <Text className="text-xs font-semibold text-white">{rate} fps</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {currentJob && (
            <View className="bg-studio-bg border border-studio-border rounded-xl p-3.5 gap-2">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2 flex-1">
                  {currentJob.status === 'completed' ? (
                    <CheckCircle2 size={16} color="#16A34A" />
                  ) : (
                    <ActivityIndicator size="small" color={STUDIO_DARK_THEME.accentPrimary} />
                  )}
                  <Text className="text-xs text-studio-text flex-1" numberOfLines={1}>
                    {currentJob.stageLabel}
                  </Text>
                </View>
                <Text className="text-xs font-mono text-studio-text">{currentJob.progress}%</Text>
              </View>
              <View className="h-1.5 bg-studio-surface rounded-full overflow-hidden">
                <View
                  className="h-full bg-studio-blue"
                  style={{ width: `${currentJob.progress}%` }}
                />
              </View>

              {currentJob.status === 'completed' && currentJob.result?.outputUrl && (
                <Pressable
                  onPress={() => {
                    const url = resolveMobileMediaUrl(currentJob.result?.outputUrl);
                    if (url) void Linking.openURL(url);
                  }}
                  className="mt-1 py-2.5 rounded-xl bg-studio-blue flex-row items-center justify-center gap-2"
                >
                  <Download size={15} color="#FFFFFF" />
                  <Text className="text-xs font-semibold text-white">Open Rendered MP4</Text>
                </Pressable>
              )}
            </View>
          )}

          {recentExports.length > 0 && (
            <View className="gap-1.5 pt-1 border-t border-studio-border">
              <Text className="text-[11px] font-medium text-studio-secondary">Recent Exports</Text>
              {recentExports.map((exp) => (
                <Pressable
                  key={exp.id}
                  onPress={() => {
                    const url = resolveMobileMediaUrl(exp.result?.outputUrl);
                    if (url) void Linking.openURL(url);
                  }}
                  className="bg-studio-bg border border-studio-border rounded-xl px-3 py-2 flex-row items-center justify-between"
                >
                  <Text className="text-xs font-mono text-studio-secondary">
                    {String(exp.payload.resolution ?? '1080p')} · {String(exp.payload.fps ?? 30)}fps
                  </Text>
                  <Text className="text-xs font-semibold text-studio-blue">Open MP4</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable
            disabled={isBusy}
            onPress={() => void handleStartExport()}
            className="bg-studio-blue rounded-xl py-3.5 items-center"
          >
            <Text className="text-sm font-semibold text-white">
              {isBusy ? 'Rendering on Cloud...' : 'Start Cloud Export'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
