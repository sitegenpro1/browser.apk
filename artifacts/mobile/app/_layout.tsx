import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppLockOverlay } from "@/components/AppLockOverlay";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppProvider } from "@/context/AppContext";
import { BookmarksProvider } from "@/context/BookmarksContext";
import { DownloadProvider } from "@/context/DownloadContext";
import { HistoryProvider } from "@/context/HistoryContext";
import { ResearchProvider } from "@/context/ResearchContext";
import { SafetyProvider } from "@/context/SafetyContext";
import { TabsProvider } from "@/context/TabsContext";
import { VaultProvider } from "@/context/VaultContext";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: "Settings", presentation: "card" }} />
      <Stack.Screen name="demo" options={{ title: "Demo", presentation: "card" }} />
      <Stack.Screen name="waitlist" options={{ title: "Waitlist & Pricing", presentation: "card" }} />
      <Stack.Screen name="about" options={{ title: "About & Manifesto", presentation: "card" }} />
      <Stack.Screen name="tabs-overview" options={{ headerShown: false, presentation: "modal" }} />
      <Stack.Screen name="bookmarks" options={{ headerShown: false, presentation: "modal" }} />
      <Stack.Screen name="history" options={{ headerShown: false, presentation: "modal" }} />
      <Stack.Screen name="research" options={{ headerShown: false, presentation: "modal" }} />
      <Stack.Screen name="vault" options={{ title: "Password Vault", headerBackTitle: "More", presentation: "card" }} />
      <Stack.Screen name="privacy" options={{ title: "Privacy Policy", headerBackTitle: "More", presentation: "card" }} />
      <Stack.Screen name="safety" options={{ title: "Safety & Privacy", headerBackTitle: "More", presentation: "card" }} />
      <Stack.Screen name="downloads" options={{ title: "Downloads", headerBackTitle: "More", presentation: "card" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <SafetyProvider>
            <DownloadProvider>
              <AppProvider>
                <HistoryProvider>
                  <BookmarksProvider>
                    <TabsProvider>
                      <ResearchProvider>
                        <VaultProvider>
                          <GestureHandlerRootView>
                            <KeyboardProvider>
                              <RootLayoutNav />
                            </KeyboardProvider>
                          </GestureHandlerRootView>
                        </VaultProvider>
                      </ResearchProvider>
                    </TabsProvider>
                  </BookmarksProvider>
                </HistoryProvider>
              </AppProvider>
              <AppLockOverlay />
            </DownloadProvider>
          </SafetyProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
