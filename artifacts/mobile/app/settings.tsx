import * as Haptics from "expo-haptics";
import { Stack } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SearchEngine, ThemeMode, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, resetData } = useApp();
  const [resetting, setResetting] = useState(false);

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const engines: { value: SearchEngine; label: string }[] = [
    { value: "google_web", label: "Google Web Mode" },
    { value: "google_normal", label: "Google Normal" },
    { value: "duckduckgo", label: "DuckDuckGo" },
    { value: "brave", label: "Brave Search" },
  ];

  const themes: { value: ThemeMode; label: string }[] = [
    { value: "system", label: "System" },
    { value: "dark", label: "Dark" },
    { value: "light", label: "Light" },
  ];

  function handleReset() {
    Alert.alert(
      "Reset All Data",
      "This will delete all local reports, blocklist, trustlist, and reset settings. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            setResetting(true);
            await resetData();
            setResetting(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ]
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "Settings", headerBackTitle: "More" }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <SectionTitle label="Default Search Engine" colors={colors} />
        <View style={[styles.optionGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {engines.map((e, i) => (
            <React.Fragment key={e.value}>
              <Pressable
                style={styles.optionRow}
                onPress={() => { updateSettings({ defaultSearchEngine: e.value }); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionLabel, { color: colors.foreground }]}>{e.label}</Text>
                {settings.defaultSearchEngine === e.value && (
                  <View style={[styles.radioFill, { backgroundColor: colors.primary }]} />
                )}
                <View style={[styles.radio, { borderColor: settings.defaultSearchEngine === e.value ? colors.primary : colors.border }]}>
                  {settings.defaultSearchEngine === e.value && <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />}
                </View>
              </Pressable>
              {i < engines.length - 1 && <View style={[styles.div, { backgroundColor: colors.border }]} />}
            </React.Fragment>
          ))}
        </View>

        <SectionTitle label="Behavior" colors={colors} />
        <View style={[styles.optionGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ToggleRow
            label="Strict Mode"
            description="Warns about heavily reported domains"
            value={settings.strictMode}
            onChange={(v) => { updateSettings({ strictMode: v }); Haptics.selectionAsync(); }}
            colors={colors}
            accentColor={colors.primary}
          />
          <View style={[styles.div, { backgroundColor: colors.border }]} />
          <ToggleRow
            label="Open in New Tab"
            description="Opens searches in a new browser tab"
            value={settings.openInNewTab}
            onChange={(v) => { updateSettings({ openInNewTab: v }); Haptics.selectionAsync(); }}
            colors={colors}
            accentColor={colors.primary}
          />
          <View style={[styles.div, { backgroundColor: colors.border }]} />
          <ToggleRow
            label="Demo Data"
            description="Include seeded example domain reports"
            value={settings.demoDataEnabled}
            onChange={(v) => { updateSettings({ demoDataEnabled: v }); Haptics.selectionAsync(); }}
            colors={colors}
            accentColor={colors.primary}
          />
        </View>

        <SectionTitle label="Theme" colors={colors} />
        <View style={[styles.optionGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {themes.map((t, i) => (
            <React.Fragment key={t.value}>
              <Pressable
                style={styles.optionRow}
                onPress={() => { updateSettings({ theme: t.value }); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionLabel, { color: colors.foreground }]}>{t.label}</Text>
                <View style={[styles.radio, { borderColor: settings.theme === t.value ? colors.primary : colors.border }]}>
                  {settings.theme === t.value && <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />}
                </View>
              </Pressable>
              {i < themes.length - 1 && <View style={[styles.div, { backgroundColor: colors.border }]} />}
            </React.Fragment>
          ))}
        </View>

        <SectionTitle label="Data" colors={colors} />
        <Pressable
          style={({ pressed }) => [
            styles.resetBtn,
            { backgroundColor: colors.blockStrict + "18", borderColor: colors.blockStrict + "44", opacity: pressed || resetting ? 0.7 : 1 },
          ]}
          onPress={handleReset}
          disabled={resetting}
        >
          <Text style={[styles.resetBtnText, { color: colors.blockStrict }]}>
            {resetting ? "Resetting..." : "Reset All Local Data"}
          </Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

type ColorsType = ReturnType<typeof import("@/hooks/useColors").useColors>;

function SectionTitle({ label, colors }: { label: string; colors: ColorsType }) {
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{label.toUpperCase()}</Text>
  );
}

function ToggleRow({ label, description, value, onChange, colors, accentColor }: {
  label: string; description: string; value: boolean; onChange: (v: boolean) => void; colors: ColorsType; accentColor: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={[styles.optionLabel, { color: colors.foreground }]}>{label}</Text>
        {!!description && <Text style={[styles.optionDesc, { color: colors.mutedForeground }]}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: accentColor }}
        thumbColor="#fff"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 0.8, marginTop: 10 },
  optionGroup: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  optionRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  optionLabel: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium" },
  optionDesc: { fontSize: 12, fontFamily: "Inter_400Regular" },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  radioFill: {},
  div: { height: 1, marginHorizontal: 16 },
  toggleRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  toggleText: { flex: 1, gap: 2 },
  resetBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 15, alignItems: "center" },
  resetBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
