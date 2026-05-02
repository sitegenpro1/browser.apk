import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { normalizeDomain } from "@/lib/normalizeDomain";

export default function ListsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    blockedDomains,
    trustedDomains,
    addBlockedDomain,
    removeBlockedDomain,
    addTrustedDomain,
    removeTrustedDomain,
    exportData,
    importData,
  } = useApp();

  const [blockInput, setBlockInput] = useState("");
  const [trustInput, setTrustInput] = useState("");
  const [blockError, setBlockError] = useState("");
  const [trustError, setTrustError] = useState("");
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  function handleAddBlocked() {
    const input = blockInput.trim();
    if (!input) { setBlockError("Enter a domain."); return; }
    const d = normalizeDomain(input);
    if (!d) { setBlockError("Invalid domain."); return; }
    addBlockedDomain(d);
    setBlockInput("");
    setBlockError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function handleAddTrusted() {
    const input = trustInput.trim();
    if (!input) { setTrustError("Enter a domain."); return; }
    const d = normalizeDomain(input);
    if (!d) { setTrustError("Invalid domain."); return; }
    addTrustedDomain(d);
    setTrustInput("");
    setTrustError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function handleExport() {
    const data = exportData();
    if (Platform.OS === "web") {
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "human-web-browser-export.json";
      a.click();
      URL.revokeObjectURL(url);
    } else {
      Alert.alert("Export Data", "Data export is available on web. The JSON has been logged.", [
        { text: "OK" },
      ]);
    }
  }

  function handleImport() {
    if (Platform.OS === "web") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const text = ev.target?.result as string;
          if (!text) { setImportError("Empty file."); return; }
          const ok = importData(text);
          if (ok) {
            setImportSuccess(true);
            setImportError("");
          } else {
            setImportError("Invalid JSON or format not recognized.");
          }
        };
        reader.readAsText(file);
      };
      input.click();
    } else {
      Alert.alert("Import", "File import is available on the web version.");
    }
  }

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>My Lists</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Personal blocklist and trustlist for domain control.
      </Text>

      {importSuccess && (
        <View style={[styles.successBanner, { backgroundColor: colors.clean + "22", borderColor: colors.clean + "44" }]}>
          <Text style={[styles.successText, { color: colors.clean }]}>Data imported successfully.</Text>
        </View>
      )}
      {!!importError && (
        <View style={[styles.errorBanner, { backgroundColor: colors.blockStrict + "22", borderColor: colors.blockStrict + "44" }]}>
          <Text style={[styles.errorBannerText, { color: colors.blockStrict }]}>{importError}</Text>
        </View>
      )}

      <SectionHeader
        label="Blocklist"
        count={blockedDomains.length}
        description="Always shows a strong warning."
        colors={colors}
      />
      <AddDomainRow
        placeholder="block.example.com"
        value={blockInput}
        onChangeText={(t) => { setBlockInput(t); setBlockError(""); }}
        onAdd={handleAddBlocked}
        error={blockError}
        colors={colors}
        accentColor={colors.blockStrict}
      />
      {blockedDomains.length === 0 ? (
        <EmptyListCard label="No blocked domains yet." colors={colors} />
      ) : (
        <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {blockedDomains.map((d, i) => (
            <DomainRow
              key={d}
              domain={d}
              showDivider={i < blockedDomains.length - 1}
              onRemove={() => { removeBlockedDomain(d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              accentColor={colors.blockStrict}
              colors={colors}
            />
          ))}
        </View>
      )}

      <SectionHeader
        label="Trustlist"
        count={trustedDomains.length}
        description="Overrides community warnings visually."
        colors={colors}
      />
      <AddDomainRow
        placeholder="trusted.example.com"
        value={trustInput}
        onChangeText={(t) => { setTrustInput(t); setTrustError(""); }}
        onAdd={handleAddTrusted}
        error={trustError}
        colors={colors}
        accentColor={colors.clean}
      />
      {trustedDomains.length === 0 ? (
        <EmptyListCard label="No trusted domains yet." colors={colors} />
      ) : (
        <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {trustedDomains.map((d, i) => (
            <DomainRow
              key={d}
              domain={d}
              showDivider={i < trustedDomains.length - 1}
              onRemove={() => { removeTrustedDomain(d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              accentColor={colors.clean}
              colors={colors}
            />
          ))}
        </View>
      )}

      <View style={styles.importExportRow}>
        <Pressable
          style={({ pressed }) => [
            styles.ioBtn,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={handleExport}
        >
          <Feather name="download" size={14} color={colors.mutedForeground} />
          <Text style={[styles.ioBtnText, { color: colors.mutedForeground }]}>Export JSON</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.ioBtn,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={handleImport}
        >
          <Feather name="upload" size={14} color={colors.mutedForeground} />
          <Text style={[styles.ioBtnText, { color: colors.mutedForeground }]}>Import JSON</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

type ColorsType = ReturnType<typeof import("@/hooks/useColors").useColors>;

function SectionHeader({ label, count, description, colors }: { label: string; count: number; description: string; colors: ColorsType }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderTop}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{label}</Text>
        <View style={[styles.countBadge, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.countText, { color: colors.mutedForeground }]}>{count}</Text>
        </View>
      </View>
      <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>{description}</Text>
    </View>
  );
}

function AddDomainRow({ placeholder, value, onChangeText, onAdd, error, colors, accentColor }: {
  placeholder: string; value: string; onChangeText: (t: string) => void; onAdd: () => void; error: string; colors: ColorsType; accentColor: string;
}) {
  return (
    <View style={styles.addRow}>
      <View style={[styles.addInput, { backgroundColor: colors.card, borderColor: error ? colors.blockStrict : colors.border, flex: 1 }]}>
        <TextInput
          style={[styles.addInputText, { color: colors.foreground }]}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onAdd}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={200}
        />
      </View>
      <Pressable
        style={({ pressed }) => [styles.addBtn, { backgroundColor: accentColor, opacity: pressed ? 0.8 : 1 }]}
        onPress={onAdd}
      >
        <Feather name="plus" size={20} color="#fff" />
      </Pressable>
      {!!error && <Text style={[styles.addError, { color: colors.blockStrict }]}>{error}</Text>}
    </View>
  );
}

function EmptyListCard({ label, colors }: { label: string; colors: ColorsType }) {
  return (
    <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function DomainRow({ domain, showDivider, onRemove, accentColor, colors }: {
  domain: string; showDivider: boolean; onRemove: () => void; accentColor: string; colors: ColorsType;
}) {
  return (
    <>
      <View style={styles.domainRow}>
        <View style={[styles.domainDot, { backgroundColor: accentColor }]} />
        <Text style={[styles.domainText, { color: colors.foreground }]} numberOfLines={1}>{domain}</Text>
        <Pressable onPress={onRemove} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
          <Feather name="x" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>
      {showDivider && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 12 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: -4 },
  successBanner: { borderRadius: 12, borderWidth: 1, padding: 12 },
  successText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  errorBanner: { borderRadius: 12, borderWidth: 1, padding: 12 },
  errorBannerText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  sectionHeader: { gap: 2, marginTop: 8 },
  sectionHeaderTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  sectionDesc: { fontSize: 12, fontFamily: "Inter_400Regular" },
  addRow: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
  addInput: { borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 2 },
  addInputText: { fontSize: 14, fontFamily: "Inter_400Regular", height: 42 },
  addBtn: { width: 42, height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  addError: { fontSize: 12, fontFamily: "Inter_400Regular", width: "100%" },
  listCard: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  domainRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  domainDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  domainText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  divider: { height: 1, marginHorizontal: 14 },
  emptyCard: { borderRadius: 14, borderWidth: 1, padding: 16, alignItems: "center" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  importExportRow: { flexDirection: "row", gap: 10, marginTop: 8 },
  ioBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10, borderWidth: 1, paddingVertical: 12 },
  ioBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
