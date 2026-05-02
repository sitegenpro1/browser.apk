import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { buildSearchUrl } from "@/lib/buildSearchUrl";
import { isLikelyUrl } from "@/lib/normalizeDomain";

const ENGINE_LABELS: Record<string, string> = {
  google_web: "Google Web Mode",
  google_normal: "Google Normal",
  duckduckgo: "DuckDuckGo",
  brave: "Brave Search",
};

export default function SearchScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { settings, reports, totalWarnedDomains } = useApp();

  const [query, setQuery] = useState("");
  const [engine, setEngine] = useState(settings.defaultSearchEngine);
  const [error, setError] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Please enter a search term or URL.");
      return;
    }
    setError("");

    const url = buildSearchUrl(trimmed, engine);
    if (!url) {
      setError("That URL looks unsafe and was blocked.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (Platform.OS === "web" && settings.openInNewTab) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      Linking.openURL(url);
    }
  }

  function handleCheckDomain() {
    const trimmed = query.trim();
    if (trimmed && isLikelyUrl(trimmed)) {
      router.push({ pathname: "/(tabs)/check", params: { domain: trimmed } });
    } else {
      router.push("/(tabs)/check");
    }
  }

  function handleReportSlop() {
    const trimmed = query.trim();
    if (trimmed && isLikelyUrl(trimmed)) {
      router.push({ pathname: "/(tabs)/report", params: { inputUrl: trimmed } });
    } else {
      router.push("/(tabs)/report");
    }
  }

  const engines = ["google_web", "google_normal", "duckduckgo", "brave"] as const;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 20, paddingBottom: bottomPad + 100 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={[styles.logoMark, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
            <Text style={[styles.logoLetter, { color: colors.primary }]}>H</Text>
          </View>
          <Text style={[styles.appName, { color: colors.foreground }]}>Human Web Browser</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Search the human web.
          </Text>
          <Text style={[styles.subTagline, { color: colors.mutedForeground }]}>
            No AI Overviews. Fewer AI-slop results.
          </Text>
        </View>

        <View style={styles.searchSection}>
          <View
            style={[
              styles.inputWrap,
              { backgroundColor: colors.card, borderColor: error ? colors.blockStrict : colors.border },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              placeholder="Search or enter URL..."
              placeholderTextColor={colors.mutedForeground}
              value={query}
              onChangeText={(t) => { setQuery(t); setError(""); }}
              onSubmitEditing={handleSearch}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              maxLength={500}
            />
          </View>
          {!!error && (
            <Text style={[styles.errorText, { color: colors.blockStrict }]}>{error}</Text>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.searchBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleSearch}
          >
            <Text style={[styles.searchBtnText, { color: colors.primaryForeground }]}>Search</Text>
          </Pressable>
        </View>

        <View style={styles.enginesSection}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Search engine</Text>
          <View style={styles.engines}>
            {engines.map((eng) => (
              <Pressable
                key={eng}
                style={({ pressed }) => [
                  styles.engineChip,
                  {
                    backgroundColor: engine === eng ? colors.primary : colors.card,
                    borderColor: engine === eng ? colors.primary : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                onPress={() => { setEngine(eng); Haptics.selectionAsync(); }}
              >
                <Text
                  style={[
                    styles.engineChipText,
                    { color: engine === eng ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {ENGINE_LABELS[eng]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.quickActions}>
          <QuickActionButton
            label="Check Website"
            icon="shield"
            color={colors.watch}
            onPress={handleCheckDomain}
            colors={colors}
          />
          <QuickActionButton
            label="Report AI Slop"
            icon="flag"
            color={colors.warn}
            onPress={handleReportSlop}
            colors={colors}
          />
          <QuickActionButton
            label="Demo Mode"
            icon="play"
            color={colors.primary}
            onPress={() => router.push("/demo")}
            colors={colors}
          />
        </View>

        <View style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: colors.foreground }]}>{totalWarnedDomains}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>domains warned</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: colors.foreground }]}>{reports.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>local reports</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function QuickActionButton({
  label,
  icon,
  color,
  onPress,
  colors,
}: {
  label: string;
  icon: string;
  color: string;
  onPress: () => void;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.quickBtn,
        { backgroundColor: color + "18", borderColor: color + "44", opacity: pressed ? 0.75 : 1 },
      ]}
      onPress={onPress}
    >
      <Text style={[styles.quickBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    gap: 24,
  },
  hero: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  logoMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logoLetter: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  appName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  tagline: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  subTagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  searchSection: {
    gap: 10,
  },
  inputWrap: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  input: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    height: 52,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -4,
  },
  searchBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  searchBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  enginesSection: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  engines: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  engineChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  engineChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  quickActions: {
    flexDirection: "row",
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  quickBtnText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  statsRow: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statNum: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },
});
