import React, { forwardRef, useImperativeHandle, useRef } from "react";
import WebView, { WebViewNavigation } from "react-native-webview";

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
  const {
    url,
    onUrlChange,
    onLoadStart,
    onLoadEnd,
    onLoadProgress,
    onCanGoBack,
    onCanGoForward,
  } = props;

  const webViewRef = useRef<WebView>(null);

  useImperativeHandle(ref, () => ({
    goBack: () => webViewRef.current?.goBack(),
    goForward: () => webViewRef.current?.goForward(),
    reload: () => webViewRef.current?.reload(),
    stopLoading: () => webViewRef.current?.stopLoading(),
  }));

  function handleNavChange(state: WebViewNavigation) {
    if (state.url) onUrlChange?.(state.url);
    onCanGoBack?.(state.canGoBack);
    onCanGoForward?.(state.canGoForward);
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
      onLoadEnd={onLoadEnd}
      onLoadProgress={({ nativeEvent }) => onLoadProgress?.(nativeEvent.progress)}
      style={{ flex: 1 }}
      userAgent="Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
    />
  );
});
