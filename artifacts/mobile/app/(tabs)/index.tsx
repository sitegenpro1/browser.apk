import { Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrowserView, type BrowserViewHandle } from "@/components/BrowserView";
import { useApp } from "@/context/AppContext";
import { useBookmarks } from "@/context/BookmarksContext";
import { useHistory } from "@/context/HistoryContext";
import { useResearch } from "@/context/ResearchContext";
import { useTabs } from "@/context/TabsContext";
import { type SearchEngine, buildSearchUrl } from "@/lib/buildSearchUrl";
import { isLikelyUrl, normalizeDomain } from "@/lib/normalizeDomain";
import { useColors } from "@/hooks/useColors";

// ─── Search engine definitions ───────────────────────────────────────────────

const ENGINES: { value: SearchEngine; label: string }[] = [
  { value: "google_web", label: "Google Web Mode" },
  { value: "google_normal", label: "Google" },
  { value: "duckduckgo", label: "DuckDuckGo" },
  { value: "brave", label: "Brave Search" },
];

// ─── Search chips ─────────────────────────────────────────────────────────────

const SEARCH_CHIPS = [
  { id: "official", label: "Official", suffix: "site:gov OR site:edu" },
  { id: "forums", label: "Forums", suffix: "site:reddit.com OR \"forum\"" },
  { id: "reddit", label: "Reddit", suffix: "site:reddit.com" },
  { id: "docs", label: "Docs", suffix: "docs OR documentation" },
  { id: "academic", label: "Academic", suffix: "site:arxiv.org OR site:semanticscholar.org" },
  { id: "news", label: "News", suffix: "news" },
  { id: "pre_ai", label: "Pre-AI", suffix: "before:2022" },
];

// ─── Reader mode scripts ──────────────────────────────────────────────────────

const READER_ENTER_SCRIPT = `(function(){try{if(document.getElementById('hwb-reader-style')){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'reader',on:true}));return;}var s=document.createElement('style');s.id='hwb-reader-style';s.textContent='body{max-width:700px!important;margin:0 auto!important;padding:20px 24px!important;font-family:Georgia,serif!important;font-size:18px!important;line-height:1.75!important;background:#1a1a1c!important;color:#e8eaed!important;}h1,h2,h3,h4{font-family:system-ui,-apple-system,sans-serif!important;color:#e8eaed!important;}a{color:#8ab4f8!important;}img{max-width:100%!important;height:auto!important;display:block!important;margin:16px auto!important;}header,footer,nav,aside,[class*=\\'sidebar\\'],[class*=\\'banner\\'],[class*=\\'popup\\'],[id*=\\'popup\\'],[class*=\\'newsletter\\'],[class*=\\'modal\\']{display:none!important;}pre,code{background:#2c2c2e!important;color:#81c995!important;padding:2px 6px!important;border-radius:4px!important;}blockquote{border-left:3px solid #8ab4f8!important;margin-left:0!important;padding-left:16px!important;color:#9aa0a6!important;}';(document.head||document.documentElement).appendChild(s);window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'reader',on:true}));}catch(e){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'reader',on:false}));}})();true;`;

const READER_EXIT_SCRIPT = `(function(){try{var s=document.getElementById('hwb-reader-style');if(s)s.remove();window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'reader',on:false}));}catch(e){}})();true;`;

// ─── Find in page script builder ─────────────────────────────────────────────

function buildFindScript(query: string, forward: boolean): string {
  const q = JSON.stringify(query || "");
  return `(function(){try{if(!${q}){window.getSelection&&window.getSelection().removeAllRanges();window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'find',found:false}));return;}var f=window.find(${q},false,${!forward},true,false,true,false);window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'find',found:f}));}catch(e){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'find',found:false}));}})();true;`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

type ColorsType = ReturnType<typeof import("@/hooks/useColors").useColors>;

// ─── Find bar ────────────────────────────────────────────────────────────────

function FindBar({
  query,
  found,
  colors,
  onQueryChange,
  onNext,
  onPrev,
  onClose,
}: {
  query: string;
  found: boolean | null;
  colors: ColorsType;
  onQueryChange: (q: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<TextInput>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  return (
    <View style={[findStyles.bar, { backgroundColor: colors.toolbar, borderBottomColor: colors.border }]}>
      <Feather name="search" size={13} color={colors.mutedForeground} />
      <TextInput
        ref={inputRef}
        style={[findStyles.input, { color: colors.foreground }]}
        value={query}
        onChangeText={onQueryChange}
        placeholder="Find in page"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={onNext}
      />
      {found !== null && (
        <Text style={[findStyles.status, { color: found ? colors.clean : colors.blockStrict }]}>
          {found ? "✓" : "✗"}
        </Text>
      )}
      <Pressable hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })} onPress={onPrev}>
        <Feather name="chevron-up" size={18} color={colors.foreground} />
      </Pressable>
      <Pressable hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })} onPress={onNext}>
        <Feather name="chevron-down" size={18} color={colors.foreground} />
      </Pressable>
      <Pressable hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })} onPress={onClose}>
        <Feather name="x" size={16} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

const findStyles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", height: 28 },
  status: { fontSize: 12, fontFamily: "Inter_600SemiBold", minWidth: 14, textAlign: "center" },
});

// ─── Actions sheet ────────────────────────────────────────────────────────────

type SheetAction = {
  icon: string;
  label: string;
  subtitle?: string;
  color?: string;
  onPress: () => void;
};

function ActionsSheet({
  visible,
  currentUrl,
  currentDomain,
  isBookmarked,
  isReaderMode,
  isDarkMode,
  isTrusted,
  colors,
  insets,
  onClose,
  onBookmark,
  onFind,
  onReaderMode,
  onDarkMode,
  onNewTab,
  onCopyUrl,
  onShare,
  onOpenExternal,
  onTrust,
  onBlock,
  onReport,
  onResearch,
}: {
  visible: boolean;
  currentUrl: string;
  currentDomain: string;
  isBookmarked: boolean;
  isReaderMode: boolean;
  isDarkMode: boolean;
  isTrusted: boolean;
  colors: ColorsType;
  insets: { bottom: number };
  onClose: () => void;
  onBookmark: () => void;
  onFind: () => void;
  onReaderMode: () => void;
  onDarkMode: () => void;
  onNewTab: () => void;
  onCopyUrl: () => void;
  onShare: () => void;
  onOpenExternal: () => void;
  onTrust: () => void;
  onBlock: () => void;
  onReport: () => void;
  onResearch: () => void;
}) {
  const sections: SheetAction[][] = [
    [
      {
        icon: isBookmarked ? "bookmark" : "bookmark",
        label: isBookmarked ? "Remove Bookmark" : "Bookmark Page",
        color: isBookmarked ? colors.primary : colors.foreground,
        onPress: onBookmark,
      },
      { icon: "search", label: "Find in Page", color: colors.foreground, onPress: onFind },
      {
        icon: "book-open",
        label: isReaderMode ? "Exit Reader Mode" : "Reader Mode",
        color: isReaderMode ? colors.primary : colors.foreground,
        onPress: onReaderMode,
      },
      {
        icon: "moon",
        label: isDarkMode ? "Exit Force Dark Mode" : "Force Dark Mode",
        color: isDarkMode ? "#c58af9" : colors.foreground,
        onPress: onDarkMode,
      },
    ],
    [
      { icon: "plus-square", label: "New Tab", color: colors.foreground, onPress: onNewTab },
      { icon: "copy", label: "Copy URL", color: colors.foreground, onPress: onCopyUrl },
      { icon: "share", label: "Share Page", color: colors.foreground, onPress: onShare },
      { icon: "external-link", label: "Open in Browser", color: colors.foreground, onPress: onOpenExternal },
    ],
    [
      { icon: "folder-plus", label: "Add to Research", color: colors.primary, onPress: onResearch },
      {
        icon: "check-circle",
        label: isTrusted ? "Trusted Domain" : "Trust This Domain",
        color: isTrusted ? colors.clean : colors.foreground,
        onPress: onTrust,
      },
      { icon: "slash", label: "Block This Domain", color: colors.blockStrict, onPress: onBlock },
      { icon: "flag", label: "Report This Site", color: colors.warn, onPress: onReport },
    ],
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={sheetStyles.overlay} onPress={onClose}>
        <Pressable
          style={[sheetStyles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 8 }]}
          onPress={() => {}}
        >
          <View style={[sheetStyles.handle, { backgroundColor: colors.border }]} />
          {currentUrl ? (
            <View style={[sheetStyles.urlRow, { borderBottomColor: colors.border }]}>
              <Feather name="globe" size={12} color={colors.mutedForeground} />
              <Text style={[sheetStyles.urlText, { color: colors.mutedForeground }]} numberOfLines={1}>
                {currentDomain || currentUrl}
              </Text>
            </View>
          ) : null}
          {sections.map((section, si) => (
            <View key={si} style={si > 0 ? [sheetStyles.section, { borderTopColor: colors.border }] : undefined}>
              {section.map((action) => (
                <Pressable
                  key={action.label}
                  style={({ pressed }) => [sheetStyles.row, { opacity: pressed ? 0.6 : 1 }]}
                  onPress={action.onPress}
                >
                  <View style={[sheetStyles.rowIcon, { backgroundColor: (action.color ?? colors.foreground) + "15" }]}>
                    <Feather name={action.icon as any} size={16} color={action.color ?? colors.foreground} />
                  </View>
                  <Text style={[sheetStyles.rowLabel, { color: action.color ?? colors.foreground }]}>
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const sheetStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  urlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  urlText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  section: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 4 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 13, gap: 14 },
  rowIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

// ─── Footer button ────────────────────────────────────────────────────────────

function FooterBtn({
  icon,
  color,
  disabled,
  badge,
  onPress,
}: {
  icon: any;
  color: string;
  disabled?: boolean;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.footerBtn, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
    >
      <Feather name={icon} size={20} color={color} />
      {badge != null && badge > 0 && (
        <View style={[styles.footerBadge, { backgroundColor: color }]}>
          <Text style={styles.footerBadgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

// ─── Quick button ─────────────────────────────────────────────────────────────

function QuickBtn({ icon, label, color, onPress }: { icon: any; label: string; color: string; onPress: () => void }) {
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

// ─── Home page ────────────────────────────────────────────────────────────────

function HomeTab({
  colors,
  selectedEngine,
  setSelectedEngine,
  activeChip,
  setActiveChip,
  onNavigate,
  onCheck,
  onReport,
  onHistory,
  onBookmarks,
  onResearch,
  totalWarnedDomains,
  totalReports,
  aiHiddenCount,
}: {
  colors: ColorsType;
  selectedEngine: SearchEngine;
  setSelectedEngine: (e: SearchEngine) => void;
  activeChip: string | null;
  setActiveChip: (c: string | null) => void;
  onNavigate: (q: string) => void;
  onCheck: () => void;
  onReport: () => void;
  onHistory: () => void;
  onBookmarks: () => void;
  onResearch: () => void;
  totalWarnedDomains: number;
  totalReports: number;
  aiHiddenCount: number;
}) {
  const [query, setQuery] = useState("");

  return (
    <ScrollView
      style={[styles.home, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.homeContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Logo / hero */}
      <View style={styles.homeLogo}>
        <View style={[styles.homeLogoMark, { backgroundColor: colors.primary + "18" }]}>
          <Text style={[styles.homeLogoLetter, { color: colors.primary }]}>H</Text>
        </View>
        <Text style={[styles.homeTitle, { color: colors.foreground }]}>Human Web Browser</Text>
        <Text style={[styles.homeSubtitle, { color: colors.mutedForeground }]}>
          Search without AI overviews.
        </Text>
      </View>

      {/* Search bar */}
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

      {/* Engine chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScrollContainer}
        contentContainerStyle={styles.chipScroll}
      >
        {ENGINES.map((e) => (
          <Pressable
            key={e.value}
            onPress={() => { setSelectedEngine(e.value); Haptics.selectionAsync(); }}
            style={[
              styles.engineChip,
              {
                backgroundColor: selectedEngine === e.value ? colors.primary + "20" : colors.card,
                borderColor: selectedEngine === e.value ? colors.primary + "80" : colors.border,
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
      </ScrollView>

      {/* Search modifier chips */}
      <View style={styles.sectionLabelRow}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Search modifiers</Text>
        {activeChip && (
          <Pressable onPress={() => setActiveChip(null)}>
            <Text style={[styles.clearChip, { color: colors.primary }]}>Clear</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScrollContainer}
        contentContainerStyle={styles.chipScroll}
      >
        {SEARCH_CHIPS.map((chip) => (
          <Pressable
            key={chip.id}
            onPress={() => { setActiveChip(activeChip === chip.id ? null : chip.id); Haptics.selectionAsync(); }}
            style={[
              styles.searchChip,
              {
                backgroundColor: activeChip === chip.id ? colors.primary + "20" : colors.card,
                borderColor: activeChip === chip.id ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={[styles.searchChipText, { color: activeChip === chip.id ? colors.primary : colors.mutedForeground }]}>
              {chip.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Quick actions */}
      <View style={styles.quickRow}>
        <QuickBtn icon="shield" label="Check" color={colors.watch} onPress={onCheck} />
        <QuickBtn icon="flag" label="Report" color={colors.warn} onPress={onReport} />
        <QuickBtn icon="clock" label="History" color={colors.mutedForeground} onPress={onHistory} />
        <QuickBtn icon="bookmark" label="Saved" color={colors.primary} onPress={onBookmarks} />
        <QuickBtn icon="folder" label="Research" color={colors.clean} onPress={onResearch} />
      </View>

      {/* Stats */}
      <View style={[styles.stats, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: colors.clean }]}>{aiHiddenCount}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>AI hidden</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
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

// ─── Main browser screen ──────────────────────────────────────────────────────

export default function BrowserScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // ─ contexts ─
  const {
    settings,
    getDomainReputation,
    blockedDomains,
    trustedDomains,
    addTrustedDomain,
    addBlockedDomain,
    reports,
    totalWarnedDomains,
    aiHiddenCount,
    incrementAiHiddenCount,
  } = useApp();
  const { tabs, activeTab, createTab, updateTab } = useTabs();
  const { addBookmark, removeBookmarkByUrl, isBookmarked } = useBookmarks();
  const { addHistoryEntry, isPrivateMode } = useHistory();
  const { addSource } = useResearch();

  // ─ browser state ─
  const [activeUrl, setActiveUrl] = useState(activeTab?.url || "");
  const [loadKey, setLoadKey] = useState(0);
  const [addressInput, setAddressInput] = useState("");
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  // ─ features state ─
  const [selectedEngine, setSelectedEngine] = useState<SearchEngine>(settings.defaultSearchEngine);
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findFound, setFindFound] = useState<boolean | null>(null);
  const [isReaderMode, setIsReaderMode] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showSheet, setShowSheet] = useState(false);

  // ─ text selection state ─
  const [selectedText, setSelectedText] = useState("");
  const [showSelectionSheet, setShowSelectionSheet] = useState(false);

  // ─ domain safety state ─
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [forceLoad, setForceLoad] = useState(false);
  const [aiToast, setAiToast] = useState<{ success: boolean } | null>(null);

  // ─ refs ─
  const browserRef = useRef<BrowserViewHandle>(null);
  const addressRef = useRef<TextInput>(null);
  const prevTabIdRef = useRef(activeTab.id);

  // ─ derived ─
  const isHome = !activeUrl;
  const isHttps = activeUrl.startsWith("https");
  const currentDomain = useMemo(
    () => (activeUrl ? (normalizeDomain(activeUrl) ?? "") : ""),
    [activeUrl]
  );
  const reputation = useMemo(
    () => (currentDomain ? getDomainReputation(currentDomain) : null),
    [currentDomain, getDomainReputation]
  );
  const isTrusted = currentDomain ? trustedDomains.includes(currentDomain) : false;
  const isBlocked = !forceLoad && currentDomain ? blockedDomains.includes(currentDomain) : false;
  const showWarning =
    !warningDismissed &&
    reputation &&
    !isTrusted &&
    ["warn", "hide_strict", "block_strict"].includes(reputation.tier);
  const bookmarkedUrl = activeUrl ? isBookmarked(activeUrl) : false;

  // ─ tab sync effect ─
  useEffect(() => {
    if (prevTabIdRef.current !== activeTab.id) {
      prevTabIdRef.current = activeTab.id;
      const url = activeTab.url || "";
      setActiveUrl(url);
      setAddressInput(url ? getDisplayUrl(url) : "");
      setIsEditingAddress(false);
      setWarningDismissed(false);
      setForceLoad(false);
      setShowFindBar(false);
      setIsReaderMode(false);
      setIsDarkMode(false);
      setShowSelectionSheet(false);
      setSelectedText("");
      setCanGoBack(false);
      setCanGoForward(false);
      if (url) setLoadKey((k) => k + 1);
    }
  }, [activeTab.id]);

  // ─ AI toast dismiss ─
  useEffect(() => {
    if (!aiToast) return;
    const t = setTimeout(() => setAiToast(null), 3500);
    return () => clearTimeout(t);
  }, [aiToast]);

  // ─ navigate ─
  const navigate = useCallback(
    (input: string) => {
      const trimmed = input.trim();
      if (!trimmed) return;
      const chipObj = activeChip ? SEARCH_CHIPS.find((c) => c.id === activeChip) : null;
      const queryText = chipObj && !isLikelyUrl(trimmed) ? `${trimmed} ${chipObj.suffix}` : trimmed;
      const url = buildSearchUrl(queryText, selectedEngine);
      if (!url) return;
      setActiveUrl(url);
      setAddressInput(getDisplayUrl(url));
      setIsEditingAddress(false);
      setWarningDismissed(false);
      setForceLoad(false);
      setIsReaderMode(false);
      setLoadKey((k) => k + 1);
      updateTab(activeTab.id, { url });
      Keyboard.dismiss();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [activeChip, selectedEngine, activeTab.id, updateTab]
  );

  function goHome() {
    setActiveUrl("");
    setAddressInput("");
    setIsEditingAddress(false);
    setWarningDismissed(false);
    setForceLoad(false);
    setCanGoBack(false);
    setCanGoForward(false);
    setShowFindBar(false);
    setIsReaderMode(false);
    updateTab(activeTab.id, { url: "", title: "New Tab" });
    Keyboard.dismiss();
  }

  function handleUrlChange(url: string) {
    setActiveUrl(url);
    if (!isEditingAddress) setAddressInput(getDisplayUrl(url));
    updateTab(activeTab.id, { url });
  }

  function handleTitleChange(title: string) {
    if (title) {
      updateTab(activeTab.id, { title });
      if (activeUrl) addHistoryEntry(activeUrl, title);
    }
  }

  function handleNavigationRequest(url: string) {
    setActiveUrl(url);
    setAddressInput(getDisplayUrl(url));
    setLoadKey((k) => k + 1);
    updateTab(activeTab.id, { url });
  }

  function handleAiHideResult(success: boolean) {
    setAiToast({ success });
    if (success) incrementAiHiddenCount();
  }

  function handleWebViewMessage(data: any) {
    try {
      const msg = typeof data === "string" ? JSON.parse(data) : data;
      if (msg.type === "find") setFindFound(Boolean(msg.found));
      else if (msg.type === "reader") setIsReaderMode(Boolean(msg.on));
    } catch {}
  }

  function handleTextSelection(text: string) {
    if (text && text.length > 0) {
      setSelectedText(text);
      setShowSelectionSheet(true);
    } else {
      setShowSelectionSheet(false);
      setSelectedText("");
    }
  }

  function toggleDarkMode() {
    const next = !isDarkMode;
    setIsDarkMode(next);
    setShowSheet(false);
    if (browserRef.current) {
      browserRef.current.injectScript(
        next
          ? `(function(){try{if(document.getElementById('hwb-dark-filter'))return;var s=document.createElement('style');s.id='hwb-dark-filter';s.textContent='html{filter:invert(1) hue-rotate(180deg)!important;}img,video,canvas,picture,svg,iframe{filter:invert(1) hue-rotate(180deg)!important;}';(document.head||document.documentElement).appendChild(s);}catch(e){}})();true;`
          : `(function(){try{var s=document.getElementById('hwb-dark-filter');if(s)s.remove();}catch(e){}})();true;`
      );
    }
    Haptics.selectionAsync();
  }

  function doFind(query: string, forward: boolean) {
    if (!browserRef.current) return;
    browserRef.current.injectScript(buildFindScript(query, forward));
  }

  function toggleReaderMode() {
    if (!browserRef.current) return;
    browserRef.current.injectScript(isReaderMode ? READER_EXIT_SCRIPT : READER_ENTER_SCRIPT);
  }

  function toggleBookmark() {
    if (!activeUrl) return;
    if (bookmarkedUrl) {
      removeBookmarkByUrl(activeUrl);
    } else {
      addBookmark(activeUrl, activeTab.title || getDisplayUrl(activeUrl));
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  function handleOpenFind() {
    setShowSheet(false);
    setShowFindBar(true);
  }

  function handleCopyUrl() {
    Clipboard.setStringAsync(activeUrl).catch(() => {});
    setShowSheet(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  function handleShareUrl() {
    Share.share({ url: activeUrl, message: activeUrl }).catch(() => {});
    setShowSheet(false);
  }

  function handleOpenExternal() {
    Linking.openURL(activeUrl).catch(() => {});
    setShowSheet(false);
  }

  function handleTrust() {
    addTrustedDomain(currentDomain);
    setShowSheet(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  function handleBlock() {
    addBlockedDomain(currentDomain);
    setShowSheet(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  function handleReport() {
    setShowSheet(false);
    router.push({ pathname: "/(tabs)/report", params: { inputUrl: currentDomain } });
  }

  function handleAddToResearch() {
    setShowSheet(false);
    router.push({ pathname: "/research", params: { url: activeUrl, title: activeTab.title || "" } });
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
        <View style={[styles.blockedScreen, { backgroundColor: colors.background }]}>
          <View style={[styles.blockedIcon, { backgroundColor: colors.blockStrict + "18" }]}>
            <Feather name="slash" size={36} color={colors.blockStrict} />
          </View>
          <Text style={[styles.blockedTitle, { color: colors.foreground }]}>Blocked domain</Text>
          <Text style={[styles.blockedDomain, { color: colors.blockStrict }]}>{currentDomain}</Text>
          <Text style={[styles.blockedBody, { color: colors.mutedForeground }]}>
            This domain is on your personal blocklist.
            {reputation && reputation.totalReports > 0
              ? `\n${reputation.totalReports} community report${reputation.totalReports !== 1 ? "s" : ""} on record.`
              : ""}
          </Text>
          <View style={styles.blockedActions}>
            <Pressable
              style={({ pressed }) => [styles.blockedBtnPrimary, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
              onPress={goHome}
            >
              <Feather name="arrow-left" size={15} color={colors.primaryForeground} />
              <Text style={[styles.blockedBtnPrimaryText, { color: colors.primaryForeground }]}>Go Back</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.blockedBtnSecondary, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]}
              onPress={() => setForceLoad(true)}
            >
              <Text style={[styles.blockedBtnSecondaryText, { color: colors.foreground }]}>Open Anyway</Text>
            </Pressable>
            <Pressable
              onPress={() => { addTrustedDomain(currentDomain); setForceLoad(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
              style={({ pressed }) => [styles.blockedBtnText, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.blockedBtnTextLabel, { color: colors.clean }]}>Trust This Domain</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // ─ Main layout ─
  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>

      {/* ── Private mode banner ── */}
      {isPrivateMode && (
        <View style={[styles.privateBanner, { backgroundColor: colors.primary + "18" }]}>
          <Feather name="eye-off" size={11} color={colors.primary} />
          <Text style={[styles.privateBannerText, { color: colors.primary }]}>
            Private browsing — history not saved
          </Text>
        </View>
      )}

      {/* ── Toolbar ── */}
      <View style={[styles.toolbar, { backgroundColor: colors.toolbar }]}>

        {/* Tabs button */}
        <Pressable
          style={({ pressed }) => [styles.tabsBtn, { borderColor: colors.foreground, opacity: pressed ? 0.6 : 1 }]}
          onPress={() => router.push("/tabs-overview")}
          hitSlop={4}
        >
          <Text style={[styles.tabsBtnText, { color: colors.foreground }]}>{tabs.length}</Text>
        </Pressable>

        {/* Back/forward */}
        {!isHome && (
          <View style={styles.navBtns}>
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: canGoBack ? (pressed ? 0.5 : 1) : 0.25 }]}
              onPress={() => { browserRef.current?.goBack(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              disabled={!canGoBack}
              hitSlop={6}
            >
              <Feather name="arrow-left" size={17} color={colors.foreground} />
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: canGoForward ? (pressed ? 0.5 : 1) : 0.25 }]}
              onPress={() => { browserRef.current?.goForward(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              disabled={!canGoForward}
              hitSlop={6}
            >
              <Feather name="arrow-right" size={17} color={colors.foreground} />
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
            value={isEditingAddress ? addressInput : activeUrl ? getDisplayUrl(activeUrl) : ""}
            onChangeText={setAddressInput}
            onFocus={() => { setIsEditingAddress(true); setAddressInput(activeUrl || ""); }}
            onBlur={() => { setIsEditingAddress(false); setAddressInput(activeUrl ? getDisplayUrl(activeUrl) : ""); }}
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

        {/* Right toolbar buttons */}
        {!isHome && (
          <View style={styles.navBtns}>
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={() => isLoading ? browserRef.current?.stopLoading() : browserRef.current?.reload()}
              hitSlop={6}
            >
              <Feather name={isLoading ? "x" : "refresh-cw"} size={15} color={colors.foreground} />
            </Pressable>
            {/* Reader mode shortcut */}
            <Pressable
              style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
              onPress={toggleReaderMode}
              hitSlop={6}
            >
              <Feather name="book-open" size={15} color={isReaderMode ? colors.primary : colors.mutedForeground} />
            </Pressable>
            {/* Shield indicator */}
            {currentDomain && reputation && reputation.tier !== "clean" && (
              <Pressable
                style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
                onPress={() => router.push({ pathname: "/(tabs)/check", params: { domain: currentDomain } })}
                hitSlop={6}
              >
                <Feather name="shield" size={15} color={shieldColor()} />
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* ── Progress bar ── */}
      {isLoading && (
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` as any }]} />
        </View>
      )}

      {/* ── Community warning banner ── */}
      {showWarning && reputation && (
        <View
          style={[
            styles.warningBanner,
            {
              backgroundColor:
                reputation.tier === "block_strict" ? colors.blockStrict + "20"
                : reputation.tier === "hide_strict" ? colors.hideStrict + "20"
                : colors.warn + "20",
            },
          ]}
        >
          <Feather
            name="alert-triangle"
            size={12}
            color={
              reputation.tier === "block_strict" ? colors.blockStrict
              : reputation.tier === "hide_strict" ? colors.hideStrict
              : colors.warn
            }
          />
          <Text
            style={[
              styles.warningText,
              {
                color:
                  reputation.tier === "block_strict" ? colors.blockStrict
                  : reputation.tier === "hide_strict" ? colors.hideStrict
                  : colors.warn,
                flex: 1,
              },
            ]}
            numberOfLines={1}
          >
            {reputation.totalReports} report{reputation.totalReports !== 1 ? "s" : ""} · {currentDomain}
          </Text>
          <Pressable
            onPress={() => router.push({ pathname: "/(tabs)/check", params: { domain: currentDomain } })}
            style={[styles.warningBtn, { borderColor: colors.warn + "60" }]}
          >
            <Text style={[styles.warningBtnText, { color: colors.warn }]}>Details</Text>
          </Pressable>
          <Pressable onPress={() => setWarningDismissed(true)} hitSlop={8}>
            <Feather name="x" size={14} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {/* ── AI toast ── */}
      {aiToast && (
        <View style={[styles.aiToast, { backgroundColor: aiToast.success ? colors.clean + "18" : colors.warn + "18" }]}>
          <Feather
            name={aiToast.success ? "check-circle" : "alert-circle"}
            size={11}
            color={aiToast.success ? colors.clean : colors.warn}
          />
          <Text style={[styles.aiToastText, { color: aiToast.success ? colors.clean : colors.warn }]}>
            {aiToast.success ? "Web Mode active · AI Overview hidden" : "Web Mode active · AI hiding failed"}
          </Text>
        </View>
      )}

      {/* ── Find bar ── */}
      {showFindBar && (
        <FindBar
          query={findQuery}
          found={findFound}
          colors={colors}
          onQueryChange={(q) => { setFindQuery(q); doFind(q, true); }}
          onNext={() => doFind(findQuery, true)}
          onPrev={() => doFind(findQuery, false)}
          onClose={() => {
            setShowFindBar(false);
            setFindQuery("");
            setFindFound(null);
            doFind("", true);
          }}
        />
      )}

      {/* ── Content area ── */}
      {isHome ? (
        <HomeTab
          colors={colors}
          selectedEngine={selectedEngine}
          setSelectedEngine={setSelectedEngine}
          activeChip={activeChip}
          setActiveChip={setActiveChip}
          onNavigate={navigate}
          onCheck={() => router.push("/(tabs)/check")}
          onReport={() => router.push("/(tabs)/report")}
          onHistory={() => router.push("/history")}
          onBookmarks={() => router.push("/bookmarks")}
          onResearch={() => router.push("/research")}
          totalWarnedDomains={totalWarnedDomains}
          totalReports={reports.length}
          aiHiddenCount={aiHiddenCount}
        />
      ) : (
        <View style={styles.webviewContainer}>
          <BrowserView
            key={`${activeTab.id}-${loadKey}`}
            ref={browserRef}
            url={activeUrl}
            forceDarkMode={isDarkMode}
            onUrlChange={handleUrlChange}
            onTitleChange={handleTitleChange}
            onLoadStart={() => { setIsLoading(true); setProgress(0.08); }}
            onLoadEnd={() => { setIsLoading(false); setProgress(1); }}
            onLoadProgress={setProgress}
            onCanGoBack={setCanGoBack}
            onCanGoForward={setCanGoForward}
            onNavigationRequest={handleNavigationRequest}
            onAiHideResult={handleAiHideResult}
            onTextSelection={handleTextSelection}
          />
        </View>
      )}

      {/* ── Browser footer ── */}
      {!isHome && (
        <View style={[styles.footer, { backgroundColor: colors.toolbar, borderTopColor: colors.border, paddingBottom: insets.bottom > 0 ? insets.bottom - 8 : 0 }]}>
          <FooterBtn
            icon="arrow-left"
            color={canGoBack ? colors.foreground : colors.mutedForeground}
            disabled={!canGoBack}
            onPress={() => { browserRef.current?.goBack(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          />
          <FooterBtn
            icon="arrow-right"
            color={canGoForward ? colors.foreground : colors.mutedForeground}
            disabled={!canGoForward}
            onPress={() => { browserRef.current?.goForward(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          />
          <FooterBtn
            icon="home"
            color={colors.foreground}
            onPress={() => { goHome(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          />
          <FooterBtn
            icon="bookmark"
            color={bookmarkedUrl ? colors.primary : colors.foreground}
            onPress={() => { toggleBookmark(); }}
          />
          <FooterBtn
            icon="more-horizontal"
            color={colors.foreground}
            onPress={() => { setShowSheet(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          />
        </View>
      )}

      {/* ── Actions sheet ── */}
      <ActionsSheet
        visible={showSheet}
        currentUrl={activeUrl}
        currentDomain={currentDomain}
        isBookmarked={bookmarkedUrl}
        isReaderMode={isReaderMode}
        isDarkMode={isDarkMode}
        isTrusted={isTrusted}
        colors={colors}
        insets={insets}
        onClose={() => setShowSheet(false)}
        onBookmark={() => { setShowSheet(false); toggleBookmark(); }}
        onFind={handleOpenFind}
        onReaderMode={() => { setShowSheet(false); toggleReaderMode(); }}
        onDarkMode={toggleDarkMode}
        onNewTab={() => { setShowSheet(false); createTab(); }}
        onCopyUrl={handleCopyUrl}
        onShare={handleShareUrl}
        onOpenExternal={handleOpenExternal}
        onTrust={handleTrust}
        onBlock={handleBlock}
        onReport={handleReport}
        onResearch={handleAddToResearch}
      />

      {/* ── Text selection sheet ── */}
      {showSelectionSheet && selectedText.length > 0 && (
        <SelectionSheet
          text={selectedText}
          colors={colors}
          insets={insets}
          onClose={() => { setShowSelectionSheet(false); setSelectedText(""); }}
          onSearch={() => {
            setShowSelectionSheet(false);
            navigate(selectedText);
          }}
          onTranslate={() => {
            setShowSelectionSheet(false);
            navigate(`https://translate.google.com/?sl=auto&tl=en&text=${encodeURIComponent(selectedText)}&op=translate`);
          }}
          onAddToResearch={() => {
            setShowSelectionSheet(false);
            addSource({
              url: activeUrl,
              title: activeTab.title || getDisplayUrl(activeUrl),
              domain: currentDomain,
              note: selectedText.slice(0, 500),
              tag: "useful",
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }}
          onCopy={() => {
            Clipboard.setStringAsync(selectedText).catch(() => {});
            setShowSelectionSheet(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }}
        />
      )}
    </View>
  );
}

// ─── Text Selection Sheet ─────────────────────────────────────────────────────

function SelectionSheet({
  text,
  colors,
  insets,
  onClose,
  onSearch,
  onTranslate,
  onAddToResearch,
  onCopy,
}: {
  text: string;
  colors: ColorsType;
  insets: { bottom: number };
  onClose: () => void;
  onSearch: () => void;
  onTranslate: () => void;
  onAddToResearch: () => void;
  onCopy: () => void;
}) {
  const preview = text.length > 80 ? text.slice(0, 80) + "…" : text;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={selStyles.overlay} onPress={onClose}>
        <Pressable
          style={[selStyles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 8 }]}
          onPress={() => {}}
        >
          <View style={[selStyles.handle, { backgroundColor: colors.border }]} />
          <View style={[selStyles.previewRow, { borderBottomColor: colors.border }]}>
            <Feather name="type" size={12} color={colors.mutedForeground} />
            <Text style={[selStyles.previewText, { color: colors.mutedForeground }]} numberOfLines={2}>
              {preview}
            </Text>
          </View>
          <View style={selStyles.actions}>
            <SelectionAction icon="search" label="Search" color={colors.primary} onPress={onSearch} />
            <SelectionAction icon="globe" label="Translate" color={colors.clean} onPress={onTranslate} />
            <SelectionAction icon="folder-plus" label="Research" color={colors.watch} onPress={onAddToResearch} />
            <SelectionAction icon="copy" label="Copy" color={colors.foreground} onPress={onCopy} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SelectionAction({ icon, label, color, onPress }: { icon: any; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [selStyles.action, { opacity: pressed ? 0.6 : 1 }]}
      onPress={onPress}
    >
      <View style={[selStyles.actionIcon, { backgroundColor: color + "18" }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <Text style={[selStyles.actionLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const selStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 10 },
  previewRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 18, fontStyle: "italic" },
  actions: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 14, gap: 8 },
  action: { flex: 1, alignItems: "center", gap: 7 },
  actionIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Private banner
  privateBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
  },
  privateBannerText: { fontSize: 11, fontFamily: "Inter_500Medium" },

  // Toolbar
  toolbar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 3,
  },

  // Tabs button (Chrome-style square)
  tabsBtn: {
    width: 28,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 1,
  },
  tabsBtnText: { fontSize: 11, fontFamily: "Inter_700Bold", lineHeight: 13 },

  navBtns: { flexDirection: "row" },
  navBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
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
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerBtn: {
    flex: 1,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  footerBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  footerBadgeText: { fontSize: 8, fontFamily: "Inter_700Bold", color: "#fff" },

  // Blocked domain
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
  blockedBody: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, maxWidth: 280 },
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
    paddingTop: 40,
    paddingBottom: 40,
    gap: 16,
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
  homeSearchInput: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", height: 50 },
  chipScrollContainer: { width: "100%" },
  chipScroll: { gap: 6, flexDirection: "row" },
  engineChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  engineChipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  sectionLabelRow: { flexDirection: "row", alignItems: "center", width: "100%", justifyContent: "space-between" },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.5 },
  clearChip: { fontSize: 12, fontFamily: "Inter_500Medium" },
  searchChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  searchChipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  quickRow: { flexDirection: "row", gap: 6, width: "100%" },
  quickBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: "center",
    gap: 5,
  },
  quickBtnLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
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
