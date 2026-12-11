import { STUDIO_DARK_THEME } from '@frameline/shared';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { FileText, FolderKanban, Scissors, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Pressable, SafeAreaView, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import './global.css';
import { MobileGuideModal } from './src/components/MobileGuideModal';
import { MobileSplashScreen } from './src/components/MobileSplashScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { CharactersScreen } from './src/screens/CharactersScreen';
import { MobileEditorScreen } from './src/screens/MobileEditorScreen';
import { ProjectsDashboardScreen } from './src/screens/ProjectsDashboardScreen';
import { ScriptScreen } from './src/screens/ScriptScreen';
import { useMobileStore } from './src/store/useMobileStore';

type RootTabParamList = {
  Projects: undefined;
  Script: undefined;
  Characters: undefined;
  Editor: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const StudioNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: STUDIO_DARK_THEME.background,
    card: STUDIO_DARK_THEME.surface,
    text: STUDIO_DARK_THEME.textPrimary,
    border: STUDIO_DARK_THEME.border,
    primary: STUDIO_DARK_THEME.accentPrimary,
  },
};

export default function App() {
  const [splashDone, setSplashDone] = useState(false);
  const {
    user,
    authLoading,
    hydrateSession,
    handleOAuthRedirectUrl,
    activeProject,
    dirtySync,
    syncConflictVersion,
    saveActiveProject,
    checkRemoteSync,
    reloadActiveProject,
    forceOverwriteCloud,
    statusMessage,
    setStatusMessage,
  } = useMobileStore();

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    void hydrateSession();
    void Linking.getInitialURL().then((url) => {
      if (url) void handleOAuthRedirectUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => {
      void handleOAuthRedirectUrl(url);
    });
    return () => sub.remove();
  }, [hydrateSession, handleOAuthRedirectUrl]);

  // Auto-save debounce (4s) on Mobile when timeline or script changes
  useEffect(() => {
    if (!activeProject?.id || !dirtySync || syncConflictVersion !== null) return;
    const t = setTimeout(() => {
      void saveActiveProject();
    }, 4000);
    return () => clearTimeout(t);
  }, [activeProject?.id, dirtySync, syncConflictVersion, saveActiveProject]);

  // Background cloud sync polling (5s) so Web edits propagate seamlessly to Mobile
  useEffect(() => {
    if (!activeProject?.id) return;
    const interval = setInterval(() => {
      void checkRemoteSync();
    }, 5000);
    return () => clearInterval(interval);
  }, [activeProject?.id, checkRemoteSync]);

  useEffect(() => {
    if (!statusMessage) return;
    const t = setTimeout(() => setStatusMessage(null), 3500);
    return () => clearTimeout(t);
  }, [statusMessage, setStatusMessage]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: STUDIO_DARK_THEME.background }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: !splashDone ? '#FFFFFF' : STUDIO_DARK_THEME.background }}>
        <StatusBar style={!splashDone ? 'dark' : 'light'} />
        {!splashDone || (authLoading && !user) ? (
          <MobileSplashScreen />
        ) : !user ? (
          <AuthScreen />
        ) : (
          <NavigationContainer theme={StudioNavTheme}>
            <Tab.Navigator
              screenOptions={{
                headerShown: false,
                tabBarStyle: {
                  backgroundColor: STUDIO_DARK_THEME.surface,
                  borderTopColor: STUDIO_DARK_THEME.border,
                  height: 58,
                  paddingBottom: 6,
                  paddingTop: 6,
                },
                tabBarActiveTintColor: STUDIO_DARK_THEME.accentPrimary,
                tabBarInactiveTintColor: STUDIO_DARK_THEME.textSecondary,
                tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
              }}
            >
              <Tab.Screen
                name="Projects"
                options={{
                  tabBarIcon: ({ color, size }) => <FolderKanban color={color} size={size - 2} />,
                }}
              >
                {({ navigation }) => (
                  <ProjectsDashboardScreen
                    onOpenScript={() => navigation.navigate('Script')}
                    onOpenEditor={() => navigation.navigate('Editor')}
                  />
                )}
              </Tab.Screen>

              <Tab.Screen
                name="Script"
                options={{
                  title: 'Story',
                  tabBarIcon: ({ color, size }) => <FileText color={color} size={size - 2} />,
                }}
              >
                {({ navigation }) => (
                  <ScriptScreen onOpenEditor={() => navigation.navigate('Editor')} />
                )}
              </Tab.Screen>

              <Tab.Screen
                name="Characters"
                component={CharactersScreen}
                options={{
                  title: 'Cast',
                  tabBarIcon: ({ color, size }) => <Users color={color} size={size - 2} />,
                }}
              />

              <Tab.Screen
                name="Editor"
                component={MobileEditorScreen}
                options={{
                  tabBarIcon: ({ color, size }) => <Scissors color={color} size={size - 2} />,
                }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        )}

        <MobileGuideModal />

        {syncConflictVersion !== null && (
          <View className="bg-amber-950/90 border-b border-amber-700 px-3 py-2 flex-row items-center justify-between gap-2">
            <Text className="text-[11px] text-amber-200 flex-1">
              Cloud v{syncConflictVersion} is newer.
            </Text>
            <Pressable
              onPress={() => void reloadActiveProject()}
              className="px-2.5 py-1 rounded bg-studio-blue"
            >
              <Text className="text-[11px] font-semibold text-white">Load Cloud</Text>
            </Pressable>
            <Pressable
              onPress={() => void forceOverwriteCloud()}
              className="px-2.5 py-1 rounded border border-amber-500"
            >
              <Text className="text-[11px] text-amber-200">Keep Mine</Text>
            </Pressable>
          </View>
        )}

        {statusMessage && (
          <View className="absolute top-12 left-4 right-4 bg-studio-panel border border-studio-border rounded-xl px-3.5 py-2.5">
            <Text className="text-xs text-studio-text text-center">{statusMessage}</Text>
          </View>
        )}
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
