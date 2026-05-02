import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

const MENU: Array<{ label: string; desc: string; icon: any; href: string }> = [
  { label: "Settings", desc: "Engine, strict mode, theme", icon: "settings", href: "/settings" },
  { label: "Demo", desc: "See the full product story", icon: "play-circle", href: "/demo" },
  { label: "Waitlist & Pricing", desc: "Join for early access", icon: "star", href: "/waitlist" },
  { label: "About & Manifesto", desc: "Why the human web matters", icon: "info", href: "/about" },
];

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 12, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: colors.foreground }]}>More</Text>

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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  pageTitle: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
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
