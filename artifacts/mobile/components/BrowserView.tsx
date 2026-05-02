import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

export type BrowserViewHandle = {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stopLoading: () => void;
};

type Props = {
  url: string;
  onUrlChange?: (url: string) => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onLoadProgress?: (progress: number) => void;
  onCanGoBack?: (can: boolean) => void;
  onCanGoForward?: (can: boolean) => void;
};

export const BrowserView = forwardRef<BrowserViewHandle, Props>((props, ref) => {
  const { url, onLoadStart, onLoadEnd } = props;
  const iframeRef = useRef<any>(null);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "blocked">("loading");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useImperativeHandle(ref, () => ({
    goBack: () => {
      try {
        iframeRef.current?.contentWindow?.history.go(-1);
      } catch {}
    },
    goForward: () => {
      try {
        iframeRef.current?.contentWindow?.history.go(1);
      } catch {}
    },
    reload: () => {
      try {
        if (iframeRef.current) {
          const src = iframeRef.current.src;
          iframeRef.current.src = "";
          setTimeout(() => {
            if (iframeRef.current) iframeRef.current.src = src;
          }, 50);
        }
      } catch {}
    },
    stopLoading: () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
  }));

  useEffect(() => {
    setLoadState("loading");
    onLoadStart?.();
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setLoadState("blocked");
      onLoadEnd?.();
    }, 4000);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [url]);

  return (
    <View style={styles.container}>
      {/* @ts-ignore */}
      <iframe
        ref={iframeRef}
        src={url}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          display: loadState === "blocked" ? "none" : "block",
        }}
        onLoad={() => {
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setLoadState("loaded");
          onLoadEnd?.();
        }}
        onError={() => {
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setLoadState("blocked");
          onLoadEnd?.();
        }}
        sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
      />
      {loadState === "blocked" && (
        <View style={styles.blocked}>
          <View style={styles.blockedIcon}>
            <Feather name="shield-off" size={32} color="#9aa0a6" />
          </View>
          <Text style={styles.blockedTitle}>Preview blocked</Text>
          <Text style={styles.blockedBody}>
            This site prevents embedding in web previews.{"\n"}
            On Android, the full WebView opens this site natively without restrictions.
          </Text>
          <View style={styles.urlTag}>
            <Feather name="globe" size={12} color="#8ab4f8" />
            <Text style={styles.urlText} numberOfLines={1}>
              {url}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a1c",
  },
  blocked: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 12,
  },
  blockedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#2c2c2e",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  blockedTitle: {
    color: "#e8eaed",
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  blockedBody: {
    color: "#9aa0a6",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  urlTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#2c2c2e",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 4,
    maxWidth: "100%",
  },
  urlText: {
    color: "#8ab4f8",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
});
