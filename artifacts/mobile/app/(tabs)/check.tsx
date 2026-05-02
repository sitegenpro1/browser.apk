import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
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

import { ReputationCard } from "@/components/ReputationCard";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { normalizeDomain } from "@/lib/normalizeDomain";
import { DomainReputation } from "@/lib/riskScore";

export default function CheckScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { getDomainReputation, blockedDomains, trustedDomains, addBlockedDomain, addTrustedDomain, removeBlockedDomain, removeTrustedDomain } = useApp();
  const params = useLocalSearchParams<{ domain?: string }>();

  const [input, setInput] = useState(params.domain ?? "");
  const [reputation, setReputation] = useState<DomainReputation | null>(null);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (params.domain) {
      const d = normalizeDomain(params.domain);
      if (d) {
        setInput(params.domain);
        checkDomain(params.domain);
      }
    }
  }, [params.domain]);

  function checkDomain(val?: string) {
    const target = (val ?? input).trim();
    if (!target) {
      setError("Please enter a domain or URL.");
      return;
    }
    const normalized = normalizeDomain(target);
    if (!normalized) {
      setError("Could not recognize that as a valid domain or URL.");
      return;
    }
    setError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const rep = getDomainReputation(normalized);
    setReputation(rep);
    setChecked(true);
  }

  const normalizedInput = reputation?.domain ?? "";
  const isBlocked = blockedDomains.includes(normalizedInput);
  const isTrusted = trustedDomains.includes(normalizedInput);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 16, paddingBottom: bottomPad + 100 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: colors.foreground }]}>Check Domain</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          See community-reported risk for any website.
        </Text>

        <View style={styles.inputRow}>
          <View
            style={[
              styles.inputWrap,
              { backgroundColor: colors.card, borderColor: error ? colors.blockStrict : colors.border },
              { flex: 1 },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              placeholder="example.com or https://..."
              placeholderTextColor={colors.mutedForeground}
              value={input}
              onChangeText={(t) => { setInput(t); setError(""); setChecked(false); setReputation(null); }}
              onSubmitEditing={() => checkDomain()}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              maxLength={300}
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.checkBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={() => checkDomain()}
          >
            <Text style={[styles.checkBtnText, { color: colors.primaryForeground }]}>Check</Text>
          </Pressable>
        </View>

        {!!error && (
          <Text style={[styles.errorText, { color: colors.blockStrict }]}>{error}</Text>
        )}

        {reputation && checked && (
          <View style={styles.resultsSection}>
            <ReputationCard
              reputation={reputation}
              isTrusted={isTrusted}
              isBlocked={isBlocked && !isTrusted}
            />

            <View style={styles.actions}>
              <ActionButton
                label="Report this domain"
                color={colors.warn}
                bg={colors.warn + "18"}
                border={colors.warn + "44"}
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/report",
                    params: { inputUrl: normalizedInput },
                  })
                }
              />
              {isBlocked ? (
                <ActionButton
                  label="Remove from blocklist"
                  color={colors.blockStrict}
                  bg={colors.blockStrict + "18"}
                  border={colors.blockStrict + "44"}
                  onPress={() => {
                    removeBlockedDomain(normalizedInput);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                />
              ) : (
                <ActionButton
                  label="Add to blocklist"
                  color={colors.blockStrict}
                  bg={colors.blockStrict + "18"}
                  border={colors.blockStrict + "44"}
                  onPress={() => {
                    addBlockedDomain(normalizedInput);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                />
              )}
              {isTrusted ? (
                <ActionButton
                  label="Remove from trustlist"
                  color={colors.clean}
                  bg={colors.clean + "18"}
                  border={colors.clean + "44"}
                  onPress={() => {
                    removeTrustedDomain(normalizedInput);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                />
              ) : (
                <ActionButton
                  label="Add to trustlist"
                  color={colors.clean}
                  bg={colors.clean + "18"}
                  border={colors.clean + "44"}
                  onPress={() => {
                    addTrustedDomain(normalizedInput);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                />
              )}
            </View>
          </View>
        )}

        {checked && reputation && reputation.totalReports === 0 && !reputation.tier && (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No reports found for this domain.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ActionButton({
  label,
  color,
  bg,
  border,
  onPress,
}: {
  label: string;
  color: string;
  bg: string;
  border: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        { backgroundColor: bg, borderColor: border, opacity: pressed ? 0.75 : 1 },
      ]}
      onPress={onPress}
    >
      <Text style={[styles.actionBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: -6,
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  inputWrap: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  input: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    height: 48,
  },
  checkBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -6,
  },
  resultsSection: {
    gap: 14,
  },
  actions: {
    gap: 8,
  },
  actionBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: "center",
  },
  actionBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
