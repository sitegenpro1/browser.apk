import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrowserView, type BrowserViewHandle } from "@/components/BrowserView";
import { useApp } from "@/context/AppContext";
import { type SearchEngine } from "@/lib/buildSearchUrl";
import { buildSearchUrl } from "@/lib/buildSearchUrl";
import { normalizeDomain } from "@/lib/normalizeDomain";
import { type DomainReputation } from "@/lib/riskScore";
import { useColors } from "@/hooks/useColors";

const ENGINES: { value: SearchEngine; label: string }[] = [
  { value: "google_web", label: "Google Web" },
  { value: "google_normal", label: "Google" },
  { value: "duckduckgo", label: "DuckDuckGo" },
  { value: "brave", label: "Brave" },
];

export default function BrowserScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    settings,
    getDomainReputation,
    blockedDomains,
    trustedDomains,
    reports,
    totalWarnedDomains,
  } = useApp();

  const [activeUrl, setActiveUrl] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [selectedEngine, setSelectedEngine] = useState<SearchEngine>(
    settings.defaultSearchEngine
  );
  const [warningDismissed, setWarningDismissed] = useState(false);

  const browserRef = useRef<BrowserViewHandle>(null);
  const addressInputRef = useRef<TextInput>(null);

  const isHome = !activeUrl;
  const isHttps = activeUrl.startsWith("https");

  const currentDomain = useMemo(() => {
    if (!activeUrl) return "";
    return normalizeDomain(activeUrl) ?? "";
  }, [activeUrl]);

  const reputation = useMemo(() => {
    if (!currentDomain) return null;
    return getDomainReputation(currentDomain);
  }, [currentDomain, getDomainReputation]);

  const isTrusted = currentDomain ? trustedDomains.includes(currentDomain) : false;
  const isBlocked = currentDomain ? blockedDomains.includes(currentDomain) : false;
  const showWarning =
    !warningDismissed &&
    reputation &&
    !isTrusted &&
    ["warn", "hide_strict", "block_strict"].includes(reputation.tier);

  function getDisplayUrl(url: string): string {
    if (!url) return "";
    try {
      const u = new URL(url);
      let host = u.hostname;
      if (host.startsWith("www.")) host = host.slice(4);
      return host;
    } catch {
      return url;
    }
  }

  function navigate(input: string) {
    const trimmed = input.trim();
    if (!trimmed) return;
    const url = buildSearchUrl(trimmed, selectedEngine);
    if (!url) return;
    setActiveUrl(url);
    setAddressInput(getDisplayUrl(url));
    setIsEditingAddress(false);
    setWarningDismissed(false);
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function handleUrlChange(url: string) {
    setActiveUrl(url);
    if (!isEditingAddress) {
      setAddressInput(getDisplayUrl(url));
    }
  }

  function handleAddressFocus() {
    setIsEditingAddress(true);
    setAddressInput(activeUrl || "");
  }

  function handleAddressBlur() {
    setIsEditingAddress(false);
    setAddressInput(activeUrl ? getDisplayUrl(activeUrl) : "");
  }

  function shieldColor() {
    if (!reputation) return colors.mutedForeground;
    switch (reputation.tier) {
      case "warn": return colors.warn;
      case "hide_strict": return colors.hideStrict;
      case "block_strict": return colors.blockStrict;
      default: return colors.clean;
    }
  }

  const topPad = Platform.OS === "web" ? 0 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>
      {/* ── Toolbar ── */}
      <View style={[styles.toolbar, { backgroundColor: colors.toolbar }]}>
        <View style={styles.navBtns}>
          <Pressable
            style={({ pressed }) => [styles.navBtn, { opacity: canGoBack ? (pressed ? 0.5 : 1) : 0.25 }]}
            onPress={() => browserRef.current?.goBack()}
            disabled={!canGoBack}
            hitSlop={6}
          >
            <Feather name="arrow-left" size={19} color={colors.foreground} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.navBtn, { opacity: canGoForward ? (pressed ? 0.5 : 1) : 0.25 }]}
            onPress={() => browserRef.current?.goForward()}
            disabled={!canGoForward}
            hitSlop={6}
          >
            <Feather name="arrow-right" size={19} color={colors.foreground} />
          </Pressable>
        </View>

        <Pressable
          style={[styles.addressBar, { backgroundColor: colors.addressBar }]}
          onPress={() => {
            if (!isEditingAddress) {
              setIsEditingAddress(true);
              setAddressInput(activeUrl || "");
              setTimeout(() => addressInputRef.current?.focus(), 50);
            }
          }}
        >
          {!isEditingAddress && activeUrl ? (
            <Feather
              name={isHttps ? "lock" : "globe"}
              size={11}
              color={isHttps ? colors.clean : colors.mutedForeground}
              style={styles.lockIcon}
            />
          ) : null}
          <TextInput
            ref={addressInputRef}
            style={[styles.addressInput, { color: colors.foreground }]}
            value={isEditingAddress ? addressInput : activeUrl ? getDisplayUrl(activeUrl) : ""}
            onChangeText={setAddressInput}
            onFocus={handleAddressFocus}
            onBlur={handleAddressBlur}
            onSubmitEditing={() => navigate(addressInput)}
            placeholder="Search or enter address"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            keyboardType="url"
            selectTextOnFocus
          />
          {isEditingAddress && addressInput.length > 0 && (
            <Pressable onPress={() => setAddressInput("")} hitSlop={10} style={styles.clearBtn}>
              <Feather name="x" size={13} color={colors.mutedForeground} />
            </Pressable>
          )}
        </Pressable>

        <View style={styles.rightBtns}>
          {!isHome && (
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={() =>
                isLoading ? browserRef.current?.stopLoading() : browserRef.current?.reload()
              }
              hitSlop={6}
            >
              <Feather
                name={isLoading ? "x" : "refresh-cw"}
                size={17}
                color={colors.foreground}
              />
            </Pressable>
          )}
          {currentDomain && reputation && reputation.tier !== "clean" && (
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={() =>
                router.push({ pathname: "/(tabs)/check", params: { domain: currentDomain } })
              }
              hitSlop={6}
            >
              <Feather name="shield" size={17} color={shieldColor()} />
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Progress bar ── */}
      {isLoading && (
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` as any },
            ]}
          />
        </View>
      )}

      {/* ── Warning banner ── */}
      {showWarning && reputation && (
        <WarningBanner
          reputation={reputation}
          colors={colors}
          onCheck={() =>
            router.push({ pathname: "/(tabs)/check", params: { domain: currentDomain } })
          }
          onDismiss={() => setWarningDismissed(true)}
        />
      )}

      {/* ── Blocked banner ── */}
      {isBlocked && !isTrusted && (
        <View style={[styles.banner, { backgroundColor: colors.blockStrict + "20" }]}>
          <Feather name="slash" size={12} color={colors.blockStrict} />
          <Text style={[styles.bannerText, { color: colors.blockStrict }]}>
            On your personal blocklist
          </Text>
        </View>
      )}

      {/* ── Main content ── */}
      {isHome ? (
        <HomeTab
          colors={colors}
          selectedEngine={selectedEngine}
          setSelectedEngine={setSelectedEngine}
          onNavigate={navigate}
          onCheck={() => router.push("/(tabs)/check")}
          onReport={() => router.push("/(tabs)/report")}
          onDemo={() => router.push("/demo")}
          totalWarnedDomains={totalWarnedDomains}
          totalReports={reports.length}
        />
      ) : (
        <BrowserView
          ref={browserRef}
          url={activeUrl}
          onUrlChange={handleUrlChange}
          onLoadStart={() => { setIsLoading(true); setProgress(0.05); }}
          onLoadEnd={() => { setIsLoading(false); setProgress(1); }}
          onLoadProgress={setProgress}
          onCanGoBack={setCanGoBack}
          onCanGoForward={setCanGoForward}
        />
      )}
    </View>
  );
}

function WarningBanner({
  reputation,
  colors,
  onCheck,
  onDismiss,
}: {
  reputation: DomainReputation;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
  onCheck: () => void;
  onDismiss: () => void;
}) {
  const tierColor =
    reputation.tier === "block_strict"
      ? colors.blockStrict
      : reputation.tier === "hide_strict"
      ? colors.hideStrict
      : colors.warn;

  return (
    <View style={[styles.banner, { backgroundColor: tierColor + "20" }]}>
      <Feather name="alert-triangle" size={12} color={tierColor} style={{ marginRight: 2 }} />
      <Text style={[styles.bannerText, { color: tierColor, flex: 1 }]} numberOfLines={1}>
        Community reports: {reputation.domain}
      </Text>
      <Pressable onPress={onCheck} style={[styles.bannerBtn, { borderColor: tierColor + "60" }]}>
        <Text style={[styles.bannerBtnText, { color: tierColor }]}>Check</Text>
      </Pressable>
      <Pressable onPress={onDismiss} hitSlop={8}>
        <Feather name="x" size={13} color={tierColor} />
      </Pressable>
    </View>
  );
}

function HomeTab({
  colors,
  selectedEngine,
  setSelectedEngine,
  onNavigate,
  onCheck,
  onReport,
  onDemo,
  totalWarnedDomains,
  totalReports,
}: {
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
  selectedEngine: SearchEngine;
  setSelectedEngine: (e: SearchEngine) => void;
  onNavigate: (q: string) => void;
  onCheck: () => void;
  onReport: () => void;
  onDemo: () => void;
  totalWarnedDomains: number;
  totalReports: number;
}) {
  const [query, setQuery] = useState("");

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.homeContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.homeLogo}>
        <View style={[styles.homeLogoMark, { backgroundColor: colors.primary + "1a" }]}>
          <Text style={[styles.homeLogoLetter, { color: colors.primary }]}>H</Text>
        </View>
        <Text style={[styles.homeTitle, { color: colors.foreground }]}>Human Web Browser</Text>
        <Text style={[styles.homeSubtitle, { color: colors.mutedForeground }]}>
          Search the human web — no AI overviews.
        </Text>
      </View>

      <View style={[styles.homeSearchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="search" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
        <TextInput
          style={[styles.homeSearchInput, { color: colors.foreground }]}
          placeholder="Search or enter address"
          placeholderTextColor={colors.mutedForeground}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => onNavigate(query)}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={500}
        />
        {query.length > 0 && (
          <Pressable onPress={() => onNavigate(query)} hitSlop={8}>
            <Feather name="arrow-right" size={16} color={colors.primary} />
          </Pressable>
        )}
      </View>

      <View style={styles.engineRow}>
        {ENGINES.map((e) => (
          <Pressable
            key={e.value}
            onPress={() => { setSelectedEngine(e.value); Haptics.selectionAsync(); }}
            style={[
              styles.engineChip,
              {
                backgroundColor:
                  selectedEngine === e.value ? colors.primary + "22" : colors.card,
                borderColor:
                  selectedEngine === e.value ? colors.primary + "88" : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.engineChipText,
                { color: selectedEngine === e.value ? colors.primary : colors.mutedForeground },
              ]}
            >
              {e.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.quickRow}>
        <QuickBtn icon="shield" label="Check Domain" color={colors.watch} onPress={onCheck} colors={colors} />
        <QuickBtn icon="flag" label="Report Slop" color={colors.warn} onPress={onReport} colors={colors} />
        <QuickBtn icon="play" label="Demo" color={colors.primary} onPress={onDemo} colors={colors} />
      </View>

      <View style={[styles.statsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: colors.foreground }]}>{totalWarnedDomains}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>warned</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: colors.foreground }]}>{totalReports}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>reports</Text>
        </View>
      </View>
    </ScrollView>
  );
}

function QuickBtn({
  icon,
  label,
  color,
  onPress,
  colors,
}: {
  icon: any;
  label: string;
  color: string;
  onPress: () => void;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.quickBtn,
        { backgroundColor: color + "18", borderColor: color + "40", opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={onPress}
    >
      <Feather name={icon} size={15} color={color} />
      <Text style={[styles.quickBtnLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  toolbar: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 4,
  },
  navBtns: { flexDirection: "row", gap: 2 },
  navBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18 },
  rightBtns: { flexDirection: "row", gap: 2 },

  addressBar: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 6,
  },
  lockIcon: {},
  addressInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    height: 38,
    padding: 0,
  },
  clearBtn: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  progressTrack: { height: 2 },
  progressFill: { height: 2 },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
  },
  bannerText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  bannerBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  bannerBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  homeContent: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 40,
    gap: 20,
    alignItems: "center",
  },
  homeLogo: { alignItems: "center", gap: 8 },
  homeLogoMark: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  homeLogoLetter: { fontSize: 26, fontFamily: "Inter_700Bold" },
  homeTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  homeSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },

  homeSearchBox: {
    width: "100%",
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  homeSearchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    height: 52,
  },

  engineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
  },
  engineChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  engineChipText: { fontSize: 12, fontFamily: "Inter_500Medium" },

  quickRow: { flexDirection: "row", gap: 8, width: "100%" },
  quickBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: "center",
    gap: 5,
  },
  quickBtnLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textAlign: "center" },

  statsBar: {
    width: "100%",
    flexDirection: "row",
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 12,
  },
  statItem: { flex: 1, alignItems: "center", gap: 1 },
  statNum: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  statDivider: { width: 1, marginVertical: 4 },
});
