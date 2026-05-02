import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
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

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { CATEGORY_LABELS, ReportCategory } from "@/lib/riskScore";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ReportCategory[];

export default function ReportScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addReport } = useApp();
  const params = useLocalSearchParams<{ inputUrl?: string }>();

  const [inputUrl, setInputUrl] = useState(params.inputUrl ?? "");
  const [category, setCategory] = useState<ReportCategory>("ai_slop");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : 0;

  async function handleSubmit() {
    const trimmed = inputUrl.trim();
    if (!trimmed) {
      setError("Please enter a URL or domain.");
      return;
    }
    setError("");
    setIsSubmitting(true);

    const result = await addReport({
      inputUrl: trimmed,
      category,
      note: note.trim() || undefined,
    });

    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error ?? "Could not submit report.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSuccess(true);
    setInputUrl("");
    setNote("");
    setCategory("ai_slop");
  }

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
        <Text style={[styles.title, { color: colors.foreground }]}>Report Domain</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Help the community identify low-quality or suspicious websites.
        </Text>

        {success && (
          <View style={[styles.successBanner, { backgroundColor: colors.clean + "22", borderColor: colors.clean + "44" }]}>
            <Text style={[styles.successText, { color: colors.clean }]}>
              Report submitted. Thank you for contributing to the human web.
            </Text>
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>URL or domain</Text>
          <View
            style={[
              styles.inputWrap,
              { backgroundColor: colors.card, borderColor: error && !inputUrl.trim() ? colors.blockStrict : colors.border },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              placeholder="https://example.com or example.com"
              placeholderTextColor={colors.mutedForeground}
              value={inputUrl}
              onChangeText={(t) => { setInputUrl(t); setError(""); setSuccess(false); }}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={300}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Category</Text>
          <View style={styles.categories}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={({ pressed }) => [
                  styles.catChip,
                  {
                    backgroundColor: category === cat ? colors.primary : colors.card,
                    borderColor: category === cat ? colors.primary : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                onPress={() => { setCategory(cat); Haptics.selectionAsync(); }}
              >
                <Text
                  style={[
                    styles.catChipText,
                    { color: category === cat ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {CATEGORY_LABELS[cat]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Note (optional)</Text>
          <View
            style={[
              styles.inputWrap,
              styles.textareaWrap,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TextInput
              style={[styles.input, styles.textarea, { color: colors.foreground }]}
              placeholder="What made this site suspicious? (optional)"
              placeholderTextColor={colors.mutedForeground}
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
          </View>
        </View>

        {!!error && (
          <Text style={[styles.errorText, { color: colors.blockStrict }]}>{error}</Text>
        )}

        <View style={[styles.disclaimer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.disclaimerText, { color: colors.mutedForeground }]}>
            Reports are community-sourced signals, not confirmed accusations. We use terms like "AI-like" and "community-reported" — not "confirmed AI."
          </Text>
        </View>

        <View style={styles.limits}>
          <Text style={[styles.limitsText, { color: colors.mutedForeground }]}>
            Limits: max 3 reports per domain per day, 25 total per day.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.submitBtn,
            { backgroundColor: colors.primary, opacity: pressed || isSubmitting ? 0.75 : 1 },
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={[styles.submitBtnText, { color: colors.primaryForeground }]}>
            {isSubmitting ? "Submitting..." : "Submit Report"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    gap: 18,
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
  successBanner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  successText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    lineHeight: 20,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  inputWrap: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  textareaWrap: {
    paddingVertical: 10,
  },
  input: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    height: 48,
  },
  textarea: {
    height: 90,
  },
  categories: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -8,
  },
  disclaimer: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  disclaimerText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  limits: {},
  limitsText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  submitBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
