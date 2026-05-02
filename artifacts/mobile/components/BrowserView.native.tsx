import { Feather } from "@expo/vector-icons";
import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import WebView, { WebViewNavigation } from "react-native-webview";

export type BrowserViewHandle = {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stopLoading: () => void;
  injectScript: (script: string) => void;
};

export type BrowserError = {
  description: string;
  code: number;
  url: string;
};

type Props = {
  url: string;
  forceDarkMode?: boolean;
  onUrlChange?: (url: string) => void;
  onTitleChange?: (title: string) => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onLoadProgress?: (progress: number) => void;
  onCanGoBack?: (can: boolean) => void;
  onCanGoForward?: (can: boolean) => void;
  onNavigationRequest?: (url: string) => void;
  onError?: (err: BrowserError) => void;
  onAiHideResult?: (success: boolean) => void;
  onTextSelection?: (text: string) => void;
};

const BLOCKED_SCHEMES = ["javascript:", "data:", "file:", "intent:", "vbscript:", "blob:"];

// Maintainable list of Google AI element selectors — update this as Google changes its markup
const AI_CSS_SELECTORS = [
  ".SOVli",
  ".M8OgIe",
  ".zxU76d",
  ".YyVfkd",
  ".I6TXqe",
  ".ULSxyf",
  ".Wt6efb",
  ".sATSHe",
  ".kHMNrc",
  ".OJXvsb",
  ".TQc1id",
  ".c2xzTb",
  ".pGEuQe",
  ".LLtSOc",
  "[jsname='rymPhb']",
  "[data-feature-id='GENERATIVE_AI_OVERVIEW']",
  "[data-content-feature='1']",
].join(",");

const AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-ai-hide';
      s.textContent = ${JSON.stringify(AI_CSS_SELECTORS + "{ display:none!important;visibility:hidden!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    var kws = ['AI Overview', 'AI Mode', 'Generative AI', 'AI results', 'AI-powered', 'AI is experimental'];

    function hideByText(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        var els = root.querySelectorAll('h1,h2,h3,h4,[role="heading"],.HDFzf,.sATSHe,.oIk2Cb,.webanswers-PageHeader__header');
        for (var i = 0; i < els.length; i++) {
          var el = els[i];
          var t = (el.textContent || '').trim();
          for (var k = 0; k < kws.length; k++) {
            if (t.indexOf(kws[k]) !== -1) {
              var p = el;
              for (var j = 0; j < 8; j++) {
                if (!p.parentElement) break;
                p = p.parentElement;
                var cn = String(p.className || '');
                if (cn.indexOf('g ') !== -1 || cn.indexOf('kp-') !== -1 || cn.indexOf('SOV') !== -1 ||
                    cn.indexOf('M8O') !== -1 || p.tagName === 'SECTION' || (p.offsetHeight && p.offsetHeight > 60)) {
                  p.style.setProperty('display', 'none', 'important');
                  break;
                }
              }
              break;
            }
          }
        }
      } catch(e2) {}
    }

    hideByText(document.body);

    if (window.MutationObserver) {
      var t2;
      new MutationObserver(function(ms) {
        clearTimeout(t2);
        t2 = setTimeout(function() {
          ms.forEach(function(m) {
            m.addedNodes.forEach(function(n) { if (n.nodeType === 1) hideByText(n); });
          });
        }, 150);
      }).observe(document.body, { childList: true, subtree: true });
    }

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: true })
    );
  } catch(e) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: false, err: String(e) })
    );
  }
})();
true;
`;

const DARK_MODE_ENTER_SCRIPT = `(function(){try{
  if(document.getElementById('hwb-dark-filter'))return;
  var s=document.createElement('style');
  s.id='hwb-dark-filter';
  s.textContent='html{filter:invert(1) hue-rotate(180deg)!important;}img,video,canvas,picture,svg,iframe{filter:invert(1) hue-rotate(180deg)!important;}';
  (document.head||document.documentElement).appendChild(s);
}catch(e){}})();true;`;

const DARK_MODE_EXIT_SCRIPT = `(function(){try{var s=document.getElementById('hwb-dark-filter');if(s)s.remove();}catch(e){}})();true;`;

const TEXT_SELECTION_SCRIPT = `(function(){
  if(window.__hwb_sel_init)return;
  window.__hwb_sel_init=true;
  var t;
  document.addEventListener('selectionchange',function(){
    clearTimeout(t);
    t=setTimeout(function(){
      try{
        var sel=window.getSelection();
        var text=sel?sel.toString().trim():'';
        if(text.length>0&&text.length<2000){
          window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'selection',text:text}));
        } else if(!text||text.length===0){
          window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'selection',text:''}));
        }
      }catch(e){}
    },450);
  });
})();true;`;

function isGoogleSearch(url: string): boolean {
  return /^https?:\/\/(?:www\.)?google\.[a-z.]+\/search/i.test(url);
}

function isSensitivePage(url: string): boolean {
  return /accounts\.google\.|pay\.google\.|checkout\.|\/login|\/signin|\/password|\/auth/i.test(url);
}

export const BrowserView = forwardRef<BrowserViewHandle, Props>((props, ref) => {
  const {
    url,
    forceDarkMode,
    onUrlChange,
    onLoadStart,
    onLoadEnd,
    onLoadProgress,
    onCanGoBack,
    onCanGoForward,
    onNavigationRequest,
    onError,
    onAiHideResult,
    onTitleChange,
    onTextSelection,
  } = props;

  const webViewRef = useRef<WebView>(null);
  const [hasError, setHasError] = useState(false);
  const [errorInfo, setErrorInfo] = useState<BrowserError | null>(null);
  const currentUrlRef = useRef(url);
  const forceDarkModeRef = useRef(forceDarkMode);
  forceDarkModeRef.current = forceDarkMode;

  useImperativeHandle(ref, () => ({
    goBack: () => webViewRef.current?.goBack(),
    goForward: () => webViewRef.current?.goForward(),
    reload: () => {
      setHasError(false);
      setErrorInfo(null);
      webViewRef.current?.reload();
    },
    stopLoading: () => webViewRef.current?.stopLoading(),
    injectScript: (script: string) => {
      try { webViewRef.current?.injectJavaScript(script); } catch {}
    },
  }));

  function handleNavChange(state: WebViewNavigation) {
    currentUrlRef.current = state.url;
    if (state.url) onUrlChange?.(state.url);
    onCanGoBack?.(state.canGoBack);
    onCanGoForward?.(state.canGoForward);
  }

  function handleLoad() {
    setHasError(false);
    onLoadEnd?.();
    const curUrl = currentUrlRef.current;
    webViewRef.current?.injectJavaScript(
      `try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'title',title:document.title||''}))}catch(e){}; true;`
    );
    if (isGoogleSearch(curUrl) && !isSensitivePage(curUrl)) {
      webViewRef.current?.injectJavaScript(AI_HIDE_SCRIPT);
    }
    if (forceDarkModeRef.current) {
      webViewRef.current?.injectJavaScript(DARK_MODE_ENTER_SCRIPT);
    }
    webViewRef.current?.injectJavaScript(TEXT_SELECTION_SCRIPT);
  }

  function handleMessage(event: any) {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "ai_hide") {
        onAiHideResult?.(Boolean(data.ok));
      } else if (data.type === "title" && data.title) {
        onTitleChange?.(String(data.title));
      } else if (data.type === "selection") {
        onTextSelection?.(String(data.text ?? ""));
      }
    } catch {}
  }

  function handleShouldStartLoad(req: any): boolean {
    const reqUrl = req.url ?? "";
    const lower = reqUrl.toLowerCase();

    for (const scheme of BLOCKED_SCHEMES) {
      if (lower.startsWith(scheme)) return false;
    }

    if (isGoogleSearch(reqUrl) && !reqUrl.includes("udm=14")) {
      const sep = reqUrl.includes("?") ? "&" : "?";
      const corrected = reqUrl + sep + "udm=14";
      onNavigationRequest?.(corrected);
      return false;
    }

    return true;
  }

  function handleError(event: any) {
    const err: BrowserError = {
      description: event.nativeEvent?.description ?? "Failed to load page",
      code: event.nativeEvent?.code ?? -1,
      url: event.nativeEvent?.url ?? url,
    };
    setHasError(true);
    setErrorInfo(err);
    onLoadEnd?.();
    onError?.(err);
  }

  if (hasError && errorInfo) {
    return (
      <View style={styles.error}>
        <View style={styles.errorIcon}>
          <Feather name="wifi-off" size={36} color="#9aa0a6" />
        </View>
        <Text style={styles.errorTitle}>Can't reach this page</Text>
        <Text style={styles.errorMsg} numberOfLines={4}>{errorInfo.description}</Text>
        <Text style={styles.errorUrl} numberOfLines={2}>{errorInfo.url}</Text>
        <Pressable
          style={({ pressed }) => [styles.retryBtn, { opacity: pressed ? 0.7 : 1 }]}
          onPress={() => {
            setHasError(false);
            setErrorInfo(null);
            webViewRef.current?.reload();
          }}
        >
          <Feather name="refresh-cw" size={13} color="#8ab4f8" />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <WebView
      ref={webViewRef}
      source={{ uri: url }}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      onNavigationStateChange={handleNavChange}
      onLoadStart={onLoadStart}
      onLoad={handleLoad}
      onLoadProgress={({ nativeEvent }) => onLoadProgress?.(nativeEvent.progress)}
      onError={handleError}
      onHttpError={(event) => {
        if (event.nativeEvent.statusCode >= 500) handleError(event);
      }}
      onShouldStartLoadWithRequest={handleShouldStartLoad}
      onMessage={handleMessage}
      style={styles.webview}
      userAgent="Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
      startInLoadingState
      renderLoading={() => <View style={styles.loadingPlaceholder} />}
    />
  );
});

const styles = StyleSheet.create({
  webview: { flex: 1 },
  loadingPlaceholder: { flex: 1, backgroundColor: "#1a1a1c" },
  error: {
    flex: 1,
    backgroundColor: "#1a1a1c",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 10,
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#2c2c2e",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  errorTitle: { color: "#e8eaed", fontSize: 17, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  errorMsg: { color: "#9aa0a6", fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 19 },
  errorUrl: { color: "#8ab4f8", fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#2c2c2e",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 8,
  },
  retryText: { color: "#8ab4f8", fontSize: 13, fontFamily: "Inter_500Medium" },
});
