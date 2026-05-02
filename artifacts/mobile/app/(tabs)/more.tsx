import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

type MenuItem = {
  label: string;
  description: string;
  icon: keyof typeof Feather.glyphMap;
  href: string;
};

const MENU_ITEMS: MenuItem[] = [
  { label: "Settings", description: "Search engine, strict mode, theme", icon: "settings", href: "/settings" },
  { label: "Demo", description: "See the full product story", icon: "play-circle", href: "/demo" },
  { label: "Waitlist & Pricing", description: "Join for early access", icon: "star", href: "/waitlist" },
  { label: "About & Manifesto", description: "Why the human web matters", icon: "info", href: "/about" },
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
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>More</Text>

      <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {MENU_ITEMS.map((item, i) => (
          <React.Fragment key={item.href}>
            <Pressable
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.7 : 1 }]}
              onPress={() => router.push(item.href as any)}
            >
              <View style={[styles.iconWrap, { backgroundColor: colors.primary + "20" }]}>
                <Feather name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
                <Text style={[styles.menuDesc, { color: colors.mutedForeground }]}>{item.description}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </Pressable>
            {i < MENU_ITEMS.length - 1 && (
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            )}
          </React.Fragment>
        ))}
      </View>

      <View style={[styles.versionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.versionTitle, { color: colors.foreground }]}>Human Web Browser</Text>
        <Text style={[styles.versionText, { color: colors.mutedForeground }]}>
          MVP v1.0 — Replit Buildathon 2026
        </Text>
        <Text style={[styles.versionText, { color: colors.mutedForeground }]}>
          Local-first. No AI APIs. No scraping.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  menuCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1, gap: 1 },
  menuLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  menuDesc: { fontSize: 12, fontFamily: "Inter_400Regular" },
  divider: { height: 1, marginHorizontal: 16 },
  versionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 4,
    alignItems: "center",
  },
  versionTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  versionText: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
