import AppLoading from "@/components/AppLoading";
import ModalProvider from "@/components/ModalProvider";
import { setupDatabase } from "@/db/database";
import DebugTab from "@/debug/DebugTab";
import { useAdsSync } from "@/hooks/useAdsSync";
import { useAutoModalsSync } from "@/hooks/useAutoModalsSync";
import { useDeviceSettingsSync } from "@/hooks/useDeviceSettingsSync";
import { useNotificationsSync } from "@/hooks/useNotificationsSync";
import { useLabelStore } from "@/store/labelStore";
import { useOnboardingStore } from "@/store/onboardingStore";
import { useTaskStore } from "@/store/taskStore";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";
import { featureFlags } from "react-native-screens";

// TEMP workaround: taps die after rotation (react-native-screens#4551) — remove once a release includes PR #4760
featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled = false;

// TEMP shim: RN 0.88 removed InteractionManager, react-native-draggable-flatlist 4.0.3 still calls it on data change.
// Mirrors upstream PR #628 (rAF) — remove once a release includes it
// eslint-disable-next-line @typescript-eslint/no-require-imports -- must patch the real exports object, not an import copy
Object.defineProperty(require("react-native"), "InteractionManager", {
  value: { runAfterInteractions: (cb: () => void) => requestAnimationFrame(cb) },
});

const RootStack = () => {
  const isReady = useOnboardingStore((state) => state.isReady);
  const onboardingComplete = useOnboardingStore((state) => state.onboardingComplete);

  if (!isReady) return <AppLoading />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Onboarding */}
      <Stack.Protected guard={!onboardingComplete}>
        <Stack.Screen name="(onboarding)" options={{ animation: "fade" }} />
      </Stack.Protected>

      {/* Main app, only after onboarding */}
      <Stack.Protected guard={onboardingComplete} redirectTo="/onboarding">
        <Stack.Screen name="(main)" />
        {/* Bottom sheets */}
        <Stack.Screen
          name="(sheets)"
          options={{
            presentation: "transparentModal",
            animation: "slide_from_bottom",
          }}
        />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [isDbReady, setIsDbReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    async function initDB() {
      try {
        // Initialize database
        await setupDatabase();
        // Initialize all stores AFTER database is ready
        await useLabelStore.getState().loadLabels();
        await useTaskStore.getState().loadTasks();
      } catch (error) {
        console.error("Failed to initialize database:", error);
        setInitError(error instanceof Error ? error.message : "Database initialization failed");
      } finally {
        setIsDbReady(true);
      }
    }
    initDB();
  }, []);

  // Initialization and global sync hooks
  // Permissions, on every return
  useDeviceSettingsSync();
  // Opens tapped reminders once the DB is ready
  useNotificationsSync(isDbReady);
  // After onboarding: one auto modal
  useAutoModalsSync();
  // After onboarding: consent, then ads
  useAdsSync();

  // Show error if initialization failed
  if (initError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Failed to initialize app</Text>
        <Text>{initError}</Text>
      </View>
    );
  }

  // Don't render anything until database is ready
  if (!isDbReady) return <AppLoading />;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <RootStack />
        <ModalProvider />
        {/* Debug mode only: opens the debug bottom sheet from any screen */}
        <DebugTab />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
