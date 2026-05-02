import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/context/AppContext";
import { useBookmarks } from "@/context/BookmarksContext";
import { useHistory } from "@/context/HistoryContext";
import { useResearch } from "@/context/ResearchContext";
import { useColors } from "@/hooks/useColors";

const MENU: Array<{ label: string; desc: string; icon: any; href: string }> = [
  { label: "Settings", desc: "Engine, strict mode, theme", icon: "settings", href: "/settings" },
  { label: "Export / Import Data", desc: "Backup or restore all your data", icon: "download", href: "/data-export" },
  { label: "Demo", desc: "See the full product story", icon: "play-circle", href: "/demo" },
  { label: "Waitlist & Pricing", desc: "Join for early access", icon: "star", href: "/waitlist" },
  { label: "About & Manifesto", desc: "Why the human web matters", icon: "info", href: "/about" },
];

const BROWSER_MENU: Array<{ label: string; desc: string; icon: any; href: string; color?: string }> = [
  { label: "History", desc: "Pages you've visited", icon: "clock", href: "/history" },
  { label: "Bookmarks", desc: "Saved pages", icon: "bookmark", href: "/bookmarks" },
  { label: "Research Tray", desc: "Saved sources & notes", icon: "folder", href: "/research" },
];

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { totalWarnedDomains, reports, aiHiddenCount } = useApp();
  const { bookmarks } = useBookmarks();
  const { history, isPrivateMode } = useHistory();
  const { sources } = useResearch();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  const counts: Record<string, number> = {
    "/history": history.length,
    "/bookmarks": bookmarks.length,
    "/research": sources.length,
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 12, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: colors.foreground }]}>More</Text>

      {/* Dashboard stats */}
      <View style={[styles.statsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statsRow}>
          <StatItem num={aiHiddenCount} label="AI hidden" color={colors.clean} />
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <StatItem num={totalWarnedDomains} label="warned sites" color={colors.warn} />
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <StatItem num={reports.length} label="reports sent" color={colors.primary} />
        </View>
        {isPrivateMode && (
          <View style={[styles.privateNote, { borderTopColor: colors.border }]}>
            <Feather name="eye-off" size={10} color={colors.primary} />
            <Text style={[styles.privateNoteText, { color: colors.primary }]}>Private mode is ON</Text>
          </View>
        )}
      </View>

      {/* Browser tools section */}
      <View>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Browser</Text>
        <View style={[styles.menuGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {BROWSER_MENU.map((item, i) => (
            <React.Fragment key={item.href}>
              <Pressable
                style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.6 : 1 }]}
                onPress={() => router.push(item.href as any)}
              >
                <View style={[styles.menuIcon, { backgroundColor: colors.primary + "1a" }]}>
                  <Feather name={item.icon} size={16} color={colors.primary} />
                </View>
                <View style={styles.menuText}>
                  <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
                  <Text style={[styles.menuDesc, { color: colors.mutedForeground }]}>{item.desc}</Text>
                </View>
                {counts[item.href] > 0 && (
                  <View style={[styles.countBadge, { backgroundColor: colors.primary + "20" }]}>
                    <Text style={[styles.countBadgeText, { color: colors.primary }]}>{counts[item.href]}</Text>
                  </View>
                )}
                <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
              </Pressable>
              {i < BROWSER_MENU.length - 1 && <View style={[styles.sep, { backgroundColor: colors.border }]} />}
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* App section */}
      <View>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>App</Text>
        <View style={[styles.menuGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {MENU.map((item, i) => (
            <React.Fragment key={item.href}>
              <Pressable
                style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.6 : 1 }]}
                onPress={() => router.push(item.href as any)}
              >
                <View style={[styles.menuIcon, { backgroundColor: colors.primary + "1a" }]}>
                  <Feather name={item.icon} size={16} color={colors.primary} />
                </View>
                <View style={styles.menuText}>
                  <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
                  <Text style={[styles.menuDesc, { color: colors.mutedForeground }]}>{item.desc}</Text>
                </View>
                <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
              </Pressable>
              {i < MENU.length - 1 && <View style={[styles.sep, { backgroundColor: colors.border }]} />}
            </React.Fragment>
          ))}
        </View>
      </View>

      <View style={[styles.versionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.versionName, { color: colors.foreground }]}>Human Web Browser</Text>
        <Text style={[styles.versionInfo, { color: colors.mutedForeground }]}>
          MVP v1.0 · Replit Buildathon 2026
        </Text>
        <Text style={[styles.versionTag, { color: colors.mutedForeground }]}>
          Local-first · No AI APIs · No scraping
        </Text>
      </View>
    </ScrollView>
  );
}

function StatItem({ num, label, color }: { num: number; label: string; color: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={[styles.statNum, { color }]}>{num}</Text>
      <Text style={[styles.statLabel, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  pageTitle: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  statsCard: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  statsRow: { flexDirection: "row", paddingVertical: 16 },
  statItem: { flex: 1, alignItems: "center", gap: 2 },
  statNum: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", opacity: 0.7 },
  statDivider: { width: 1, marginVertical: 4 },
  privateNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  privateNoteText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginLeft: 4,
    marginBottom: 6,
    marginTop: 4,
  },
  menuGroup: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1, gap: 1 },
  menuLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  menuDesc: { fontSize: 12, fontFamily: "Inter_400Regular" },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  sep: { height: 1, marginLeft: 60 },
  versionCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 3,
    alignItems: "center",
  },
  versionName: { fontSize: 13, fontFamily: "Inter_700Bold" },
  versionInfo: { fontSize: 11, fontFamily: "Inter_400Regular" },
  versionTag: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
