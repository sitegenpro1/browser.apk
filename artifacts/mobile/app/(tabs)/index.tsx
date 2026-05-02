import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { useColors } from "@/hooks/useColors";

// ─── Search engine definitions ───────────────────────────────────────────────

const ENGINES: { value: SearchEngine; label: string }[] = [
  { value: "google_web", label: "Google Web Mode" },
  { value: "google_normal", label: "Google" },
  { value: "duckduckgo", label: "DuckDuckGo" },
  { value: "brave", label: "Brave Search" },
];

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function BrowserScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    settings,
    getDomainReputation,
    blockedDomains,
    trustedDomains,
    addTrustedDomain,
    reports,
    totalWarnedDomains,
  } = useApp();

  // ─ browser state ─
  const [activeUrl, setActiveUrl] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  // ─ UX state ─
  const [selectedEngine, setSelectedEngine] = useState<SearchEngine>(
    settings.defaultSearchEngine
  );
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [forceLoad, setForceLoad] = useState(false);
  const [aiToast, setAiToast] = useState<{ success: boolean } | null>(null);

  const browserRef = useRef<BrowserViewHandle>(null);
  const addressRef = useRef<TextInput>(null);

  const isHome = !activeUrl;
  const isHttps = activeUrl.startsWith("https");

  // ─ derived domain & reputation ─
  const currentDomain = useMemo(
    () => (activeUrl ? (normalizeDomain(activeUrl) ?? "") : ""),
    [activeUrl]
  );
  const reputation = useMemo(
    () => (currentDomain ? getDomainReputation(currentDomain) : null),
    [currentDomain, getDomainReputation]
  );
  const isTrusted = currentDomain ? trustedDomains.includes(currentDomain) : false;
  const isBlocked = !forceLoad && currentDomain
    ? blockedDomains.includes(currentDomain)
    : false;
  const showWarning =
    !warningDismissed &&
    reputation &&
    !isTrusted &&
    ["warn", "hide_strict", "block_strict"].includes(reputation.tier);

  // ─ AI toast auto-dismiss ─
  useEffect(() => {
    if (!aiToast) return;
    const t = setTimeout(() => setAiToast(null), 3500);
    return () => clearTimeout(t);
  }, [aiToast]);

  // ─ helpers ─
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
    setForceLoad(false);
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function goHome() {
    setActiveUrl("");
    setAddressInput("");
    setIsEditingAddress(false);
    setWarningDismissed(false);
    setForceLoad(false);
    setCanGoBack(false);
    setCanGoForward(false);
    Keyboard.dismiss();
  }

  function handleUrlChange(url: string) {
    setActiveUrl(url);
    if (!isEditingAddress) setAddressInput(getDisplayUrl(url));
  }

  function handleNavigationRequest(url: string) {
    // Called by WebView when it wants to redirect (e.g. adding udm=14)
    setActiveUrl(url);
    setAddressInput(getDisplayUrl(url));
  }

  function handleAddressFocus() {
    setIsEditingAddress(true);
    setAddressInput(activeUrl || "");
  }

  function handleAddressBlur() {
    setIsEditingAddress(false);
    setAddressInput(activeUrl ? getDisplayUrl(activeUrl) : "");
  }

  function handleAiHideResult(success: boolean) {
    setAiToast({ success });
  }

  function shieldColor() {
    if (!reputation) return colors.mutedForeground;
    switch (reputation.tier) {
      case "block_strict": return colors.blockStrict;
      case "hide_strict": return colors.hideStrict;
      case "warn": return colors.warn;
      default: return colors.clean;
    }
  }

  const topPad = Platform.OS === "web" ? 0 : insets.top;

  // ─ Blocked domain screen ─
  if (isBlocked && !isHome) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>
        {/* Minimal toolbar */}
        <View style={[styles.toolbar, { backgroundColor: colors.toolbar }]}>
          <Pressable onPress={goHome} style={styles.navBtn} hitSlop={8}>
            <Feather name="arrow-left" size={19} color={colors.foreground} />
          </Pressable>
          <View style={[styles.addressBar, { backgroundColor: colors.addressBar }]}>
            <Feather name="slash" size={11} color={colors.blockStrict} />
            <Text style={[styles.addressDisplay, { color: colors.blockStrict }]} numberOfLines={1}>
              {currentDomain}
            </Text>
          </View>
        </View>

        {/* Blocked warning body */}
        <View style={[styles.blockedScreen, { backgroundColor: colors.background }]}>
          <View style={[styles.blockedIcon, { backgroundColor: colors.blockStrict + "18" }]}>
            <Feather name="slash" size={36} color={colors.blockStrict} />
          </View>
          <Text style={[styles.blockedTitle, { color: colors.foreground }]}>
            Blocked domain
          </Text>
          <Text style={[styles.blockedDomain, { color: colors.blockStrict }]}>
            {currentDomain}
          </Text>
          <Text style={[styles.blockedBody, { color: colors.mutedForeground }]}>
            This domain is on your personal blocklist.
            {reputation && reputation.totalReports > 0
              ? `\n${reputation.totalReports} community report${reputation.totalReports !== 1 ? "s" : ""} on record.`
              : ""}
          </Text>

          <View style={styles.blockedActions}>
            <Pressable
              style={({ pressed }) => [
                styles.blockedBtnPrimary,
                { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
              ]}
              onPress={goHome}
            >
              <Feather name="arrow-left" size={15} color={colors.primaryForeground} />
              <Text style={[styles.blockedBtnPrimaryText, { color: colors.primaryForeground }]}>
                Go Back
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.blockedBtnSecondary,
                { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
              ]}
              onPress={() => setForceLoad(true)}
            >
              <Text style={[styles.blockedBtnSecondaryText, { color: colors.foreground }]}>
                Open Anyway
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                addTrustedDomain(currentDomain);
                setForceLoad(true);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }}
              style={({ pressed }) => [styles.blockedBtnText, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.blockedBtnTextLabel, { color: colors.clean }]}>
                Trust This Domain
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // ─ Main browser layout ─
  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>

      {/* ── Toolbar ── */}
      <View style={[styles.toolbar, { backgroundColor: colors.toolbar }]}>
        {/* Back/forward (hidden on home) */}
        {!isHome && (
          <View style={styles.navBtns}>
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: canGoBack ? (pressed ? 0.5 : 1) : 0.25 }]}
              onPress={() => browserRef.current?.goBack()}
              disabled={!canGoBack}
              hitSlop={6}
            >
              <Feather name="arrow-left" size={18} color={colors.foreground} />
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: canGoForward ? (pressed ? 0.5 : 1) : 0.25 }]}
              onPress={() => browserRef.current?.goForward()}
              disabled={!canGoForward}
              hitSlop={6}
            >
              <Feather name="arrow-right" size={18} color={colors.foreground} />
            </Pressable>
          </View>
        )}

        {/* Address bar */}
        <Pressable
          style={[styles.addressBar, { backgroundColor: colors.addressBar }]}
          onPress={() => {
            if (!isEditingAddress) {
              setIsEditingAddress(true);
              setAddressInput(activeUrl || "");
              setTimeout(() => addressRef.current?.focus(), 40);
            }
          }}
        >
          {!isEditingAddress && activeUrl ? (
            <Feather
              name={isHttps ? "lock" : "globe"}
              size={11}
              color={isHttps ? colors.clean : colors.mutedForeground}
              style={{ marginRight: 4 }}
            />
          ) : null}
          <TextInput
            ref={addressRef}
            style={[styles.addressInput, { color: colors.foreground }]}
            value={
              isEditingAddress
                ? addressInput
                : activeUrl
                ? getDisplayUrl(activeUrl)
                : ""
            }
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
            <Pressable onPress={() => setAddressInput("")} hitSlop={10}>
              <Feather name="x" size={13} color={colors.mutedForeground} />
            </Pressable>
          )}
        </Pressable>

        {/* Right actions */}
        <View style={styles.navBtns}>
          {!isHome && (
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={() =>
                isLoading
                  ? browserRef.current?.stopLoading()
                  : browserRef.current?.reload()
              }
              hitSlop={6}
            >
              <Feather
                name={isLoading ? "x" : "refresh-cw"}
                size={16}
                color={colors.foreground}
              />
            </Pressable>
          )}
          {currentDomain && reputation && reputation.tier !== "clean" && (
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/check",
                  params: { domain: currentDomain },
                })
              }
              hitSlop={6}
            >
              <Feather name="shield" size={16} color={shieldColor()} />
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
              {
                backgroundColor: colors.primary,
                width: `${Math.round(progress * 100)}%` as any,
              },
            ]}
          />
        </View>
      )}

      {/* ── Community warning banner ── */}
      {showWarning && reputation && (
        <View
          style={[
            styles.warningBanner,
            {
              backgroundColor:
                reputation.tier === "block_strict"
                  ? colors.blockStrict + "20"
                  : reputation.tier === "hide_strict"
                  ? colors.hideStrict + "20"
                  : colors.warn + "20",
            },
          ]}
        >
          <Feather
            name="alert-triangle"
            size={12}
            color={
              reputation.tier === "block_strict"
                ? colors.blockStrict
                : reputation.tier === "hide_strict"
                ? colors.hideStrict
                : colors.warn
            }
          />
          <Text
            style={[
              styles.warningText,
              {
                color:
                  reputation.tier === "block_strict"
                    ? colors.blockStrict
                    : reputation.tier === "hide_strict"
                    ? colors.hideStrict
                    : colors.warn,
                flex: 1,
              },
            ]}
            numberOfLines={1}
          >
            Community reports: {reputation.totalReports} on {currentDomain}
          </Text>
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/(tabs)/check",
                params: { domain: currentDomain },
              })
            }
            style={[styles.warningBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.warningBtnText, { color: colors.foreground }]}>
              Details
            </Text>
          </Pressable>
          <Pressable onPress={() => setWarningDismissed(true)} hitSlop={8}>
            <Feather name="x" size={13} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {/* ── AI toast ── */}
      {aiToast && (
        <View
          style={[
            styles.aiToast,
            {
              backgroundColor: aiToast.success
                ? colors.clean + "20"
                : colors.warn + "20",
            },
          ]}
        >
          <Feather
            name={aiToast.success ? "check-circle" : "alert-circle"}
            size={12}
            color={aiToast.success ? colors.clean : colors.warn}
          />
          <Text
            style={[
              styles.aiToastText,
              { color: aiToast.success ? colors.clean : colors.warn },
            ]}
          >
            {aiToast.success
              ? "Web Mode active · AI Overview hidden"
              : "Web Mode active · AI hiding fallback failed"}
          </Text>
        </View>
      )}

      {/* ── Content area ── */}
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
        <View style={styles.webviewContainer}>
          <BrowserView
            ref={browserRef}
            url={activeUrl}
            onUrlChange={handleUrlChange}
            onLoadStart={() => { setIsLoading(true); setProgress(0.05); }}
            onLoadEnd={() => { setIsLoading(false); setProgress(1); }}
            onLoadProgress={setProgress}
            onCanGoBack={setCanGoBack}
            onCanGoForward={setCanGoForward}
            onNavigationRequest={handleNavigationRequest}
            onAiHideResult={handleAiHideResult}
          />
        </View>
      )}

      {/* ── Browser footer (when browsing) ── */}
      {!isHome && (
        <View style={[styles.footer, { backgroundColor: colors.toolbar, borderTopColor: colors.border }]}>
          <FooterBtn
            icon="arrow-left"
            color={canGoBack ? colors.foreground : colors.mutedForeground}
            disabled={!canGoBack}
            onPress={() => {
              browserRef.current?.goBack();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          />
          <FooterBtn
            icon="arrow-right"
            color={canGoForward ? colors.foreground : colors.mutedForeground}
            disabled={!canGoForward}
            onPress={() => {
              browserRef.current?.goForward();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          />
          <FooterBtn
            icon="home"
            color={colors.foreground}
            onPress={() => {
              goHome();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          />
          <FooterBtn
            icon="flag"
            color={colors.warn}
            onPress={() => {
              router.push({
                pathname: "/(tabs)/report",
                params: { inputUrl: currentDomain },
              });
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          />
          <FooterBtn
            icon="settings"
            color={colors.mutedForeground}
            onPress={() => router.push("/settings")}
          />
        </View>
      )}
    </View>
  );
}

// ─── Footer button ────────────────────────────────────────────────────────────

function FooterBtn({
  icon,
  color,
  disabled,
  onPress,
}: {
  icon: any;
  color: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.footerBtn,
        { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 },
      ]}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
    >
      <Feather name={icon} size={20} color={color} />
    </Pressable>
  );
}

// ─── Home/new-tab page ────────────────────────────────────────────────────────

type ColorsType = ReturnType<typeof import("@/hooks/useColors").useColors>;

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
  colors: ColorsType;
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
      style={[styles.home, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.homeContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.homeLogo}>
        <View style={[styles.homeLogoMark, { backgroundColor: colors.primary + "18" }]}>
          <Text style={[styles.homeLogoLetter, { color: colors.primary }]}>H</Text>
        </View>
        <Text style={[styles.homeTitle, { color: colors.foreground }]}>Human Web Browser</Text>
        <Text style={[styles.homeSubtitle, { color: colors.mutedForeground }]}>
          Search without AI overviews.
        </Text>
      </View>

      <View style={[styles.homeSearch, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="search" size={15} color={colors.mutedForeground} />
        <TextInput
          style={[styles.homeSearchInput, { color: colors.foreground }]}
          placeholder="Search or enter address"
          placeholderTextColor={colors.mutedForeground}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => { onNavigate(query); setQuery(""); }}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={500}
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => { onNavigate(query); setQuery(""); }}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Feather name="arrow-right" size={17} color={colors.primary} />
          </Pressable>
        )}
      </View>

      <View style={styles.engineRow}>
        {ENGINES.map((e) => (
          <Pressable
            key={e.value}
            onPress={() => {
              setSelectedEngine(e.value);
              Haptics.selectionAsync();
            }}
            style={[
              styles.engineChip,
              {
                backgroundColor:
                  selectedEngine === e.value ? colors.primary + "20" : colors.card,
                borderColor:
                  selectedEngine === e.value ? colors.primary + "80" : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.engineChipText,
                {
                  color:
                    selectedEngine === e.value ? colors.primary : colors.mutedForeground,
                },
              ]}
            >
              {e.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.quickRow}>
        <QuickBtn icon="shield" label="Check" color={colors.watch} onPress={onCheck} />
        <QuickBtn icon="flag" label="Report" color={colors.warn} onPress={onReport} />
        <QuickBtn icon="play" label="Demo" color={colors.primary} onPress={onDemo} />
      </View>

      <View style={[styles.stats, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: colors.foreground }]}>
            {totalWarnedDomains}
          </Text>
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
}: {
  icon: any;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.quickBtn,
        { backgroundColor: color + "18", borderColor: color + "40", opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={onPress}
    >
      <Feather name={icon} size={16} color={color} />
      <Text style={[styles.quickBtnLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Toolbar
  toolbar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 4,
  },
  navBtns: { flexDirection: "row" },
  navBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
  },
  addressBar: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  addressInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    height: 36,
    padding: 0,
  },
  addressDisplay: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },

  // Progress bar
  progressTrack: { height: 2 },
  progressFill: { height: 2 },

  // Warning banner
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
  },
  warningText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  warningBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  warningBtnText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },

  // AI toast
  aiToast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  aiToastText: { fontSize: 11, fontFamily: "Inter_500Medium" },

  // WebView container
  webviewContainer: { flex: 1 },

  // Browser footer
  footer: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerBtn: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },

  // Blocked domain screen
  blockedScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
  },
  blockedIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  blockedTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  blockedDomain: { fontSize: 14, fontFamily: "Inter_500Medium" },
  blockedBody: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 280,
  },
  blockedActions: { gap: 10, width: "100%", maxWidth: 280, marginTop: 8 },
  blockedBtnPrimary: {
    borderRadius: 10,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  blockedBtnPrimaryText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  blockedBtnSecondary: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: "center",
  },
  blockedBtnSecondaryText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  blockedBtnText: { paddingVertical: 8, alignItems: "center" },
  blockedBtnTextLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },

  // Home tab
  home: { flex: 1 },
  homeContent: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 40,
    gap: 18,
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
  homeSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  homeSearch: {
    width: "100%",
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 8,
  },
  homeSearchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    height: 50,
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
    paddingVertical: 12,
    alignItems: "center",
    gap: 6,
  },
  quickBtnLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  stats: {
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
