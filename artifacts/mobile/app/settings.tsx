import * as Haptics from "expo-haptics";
import { Stack } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SearchEngine, ThemeMode, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, resetData } = useApp();
  const [resetting, setResetting] = useState(false);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const engines: Array<{ value: SearchEngine; label: string }> = [
    { value: "google_web", label: "Google Web Mode (udm=14)" },
    { value: "google_normal", label: "Google Normal" },
    { value: "duckduckgo", label: "DuckDuckGo" },
    { value: "brave", label: "Brave Search" },
  ];

  const themes: Array<{ value: ThemeMode; label: string }> = [
    { value: "system", label: "System" },
    { value: "dark", label: "Dark" },
    { value: "light", label: "Light" },
  ];

  function confirmReset() {
    Alert.alert("Reset All Data", "Deletes all reports, lists, and settings. Cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reset", style: "destructive",
        onPress: async () => {
          setResetting(true);
          await resetData();
          setResetting(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: "Settings", headerBackTitle: "More" }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel label="Default Search Engine" colors={colors} />
        <OptionGroup colors={colors}>
          {engines.map((e, i) => (
            <React.Fragment key={e.value}>
              <Pressable
                style={styles.optionRow}
                onPress={() => { updateSettings({ defaultSearchEngine: e.value }); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionLabel, { color: colors.foreground }]}>{e.label}</Text>
                <Radio selected={settings.defaultSearchEngine === e.value} color={colors.primary} />
              </Pressable>
              {i < engines.length - 1 && <Sep colors={colors} indent={0} />}
            </React.Fragment>
          ))}
        </OptionGroup>

        <SectionLabel label="Behavior" colors={colors} />
        <OptionGroup colors={colors}>
          <ToggleRow
            label="Strict Mode"
            desc="Warn about heavily reported domains"
            value={settings.strictMode}
            onChange={(v) => { updateSettings({ strictMode: v }); Haptics.selectionAsync(); }}
            accentColor={colors.primary}
            colors={colors}
          />
          <Sep colors={colors} indent={16} />
          <ToggleRow
            label="Open in New Tab"
            desc="Opens links in a new browser tab (web)"
            value={settings.openInNewTab}
            onChange={(v) => { updateSettings({ openInNewTab: v }); Haptics.selectionAsync(); }}
            accentColor={colors.primary}
            colors={colors}
          />
          <Sep colors={colors} indent={16} />
          <ToggleRow
            label="Demo Data"
            desc="Include seeded example domain reports"
            value={settings.demoDataEnabled}
            onChange={(v) => { updateSettings({ demoDataEnabled: v }); Haptics.selectionAsync(); }}
            accentColor={colors.primary}
            colors={colors}
          />
        </OptionGroup>

        <SectionLabel label="Theme" colors={colors} />
        <OptionGroup colors={colors}>
          {themes.map((t, i) => (
            <React.Fragment key={t.value}>
              <Pressable
                style={styles.optionRow}
                onPress={() => { updateSettings({ theme: t.value }); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionLabel, { color: colors.foreground }]}>{t.label}</Text>
                <Radio selected={settings.theme === t.value} color={colors.primary} />
              </Pressable>
              {i < themes.length - 1 && <Sep colors={colors} indent={0} />}
            </React.Fragment>
          ))}
        </OptionGroup>

        <SectionLabel label="Data" colors={colors} />
        <Pressable
          style={({ pressed }) => [
            styles.dangerBtn,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed || resetting ? 0.7 : 1 },
          ]}
          onPress={confirmReset}
          disabled={resetting}
        >
          <Text style={[styles.dangerBtnText, { color: colors.blockStrict }]}>
            {resetting ? "Resetting..." : "Reset All Local Data"}
          </Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

type C = ReturnType<typeof import("@/hooks/useColors").useColors>;

function SectionLabel({ label, colors }: { label: string; colors: C }) {
  return <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>{label.toUpperCase()}</Text>;
}

function OptionGroup({ colors, children }: { colors: C; children: React.ReactNode }) {
  return <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>;
}

function Radio({ selected, color }: { selected: boolean; color: string }) {
  return (
    <View style={[styles.radio, { borderColor: selected ? color : "#555" }]}>
      {selected && <View style={[styles.radioDot, { backgroundColor: color }]} />}
    </View>
  );
}

function ToggleRow({ label, desc, value, onChange, accentColor, colors }: {
  label: string; desc: string; value: boolean; onChange: (v: boolean) => void; accentColor: string; colors: C;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={[styles.optionLabel, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.optionDesc, { color: colors.mutedForeground }]}>{desc}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#555", true: accentColor }}
        thumbColor="#fff"
      />
    </View>
  );
}

function Sep({ colors, indent }: { colors: C; indent: number }) {
  return <View style={[styles.sep, { backgroundColor: colors.border, marginLeft: indent }]} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 6 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 0.7, marginTop: 14, marginLeft: 4 },
  group: { borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  optionRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 13, gap: 10 },
  optionLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  optionDesc: { fontSize: 12, fontFamily: "Inter_400Regular" },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  toggleRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  toggleText: { flex: 1, gap: 2 },
  sep: { height: StyleSheet.hairlineWidth },
  dangerBtn: { borderRadius: 10, borderWidth: 1, paddingVertical: 14, alignItems: "center" },
  dangerBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
