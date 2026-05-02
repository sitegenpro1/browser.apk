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
  onScrollAtTop?: (atTop: boolean) => void;
};

const BLOCKED_SCHEMES = ["javascript:", "data:", "file:", "intent:", "vbscript:", "blob:"];

// ─── Google AI element selectors ─────────────────────────────────────────────
const GOOGLE_AI_SELECTORS = [
  // AI Overview result blocks
  ".SOVli", ".M8OgIe", ".zxU76d", ".YyVfkd", ".I6TXqe", ".ULSxyf",
  ".Wt6efb", ".sATSHe", ".kHMNrc", ".OJXvsb", ".TQc1id", ".c2xzTb",
  ".pGEuQe", ".LLtSOc",
  "[jsname='rymPhb']",
  "[data-feature-id='GENERATIVE_AI_OVERVIEW']",
  "[data-content-feature='1']",
  // AI Mode nav tab (links to udm=50)
  "a[href*='udm=50']",
  "[data-name='AI Mode']",
  ".LFM2Fb",
  "[jsname='kEVIq']",
  // "Try AI" / "AI Mode" promo chips
  "[data-async-type='ai_mode_entry']",
  ".XqA0Kb",
].join(",");

// ─── DuckDuckGo AI element selectors ─────────────────────────────────────────
const DDG_AI_SELECTORS = [
  // AI answer blocks in results
  ".dg-api-result",
  ".zci-wrapper",
  ".zci",
  "[data-testid='dg-result']",
  ".answer__title",
  ".answer",
  ".js-carousel",
  ".result--more--btn",
  ".ia-module",
  "[class*='AIAnswer']",
  "[class*='ai-result']",
  // AI Chat nav button in header
  "a[href='/chat']",
  "a[href*='duckduckgo.com/chat']",
  "[data-testid='duckbar-ai-chat']",
  ".nav-link--chat",
  ".nav--ai",
  ".header-nav--ai",
  // DuckAssist promo banners
  "[class*='duckassist']",
  "[class*='DuckAssist']",
].join(",");

// ─── Brave Search AI selectors ────────────────────────────────────────────────
const BRAVE_AI_SELECTORS = [
  // AI Summary block
  "#summarizer",
  ".answer-summary",
  ".snippet--faq",
  "[data-type='summarizer']",
  ".ai-answer",
  ".summarizer-answer",
  "[class*='Summarizer']",
  "[class*='summarizer']",
  ".infobox",
  // Leo AI chat button and sidebar
  "#show-leo-button",
  "#leo-sidebar",
  "#leo-panel",
  "#leo-main",
  ".show-leo-button",
  "[class*='LeoButton']",
  "[class*='leo-button']",
  "button[aria-label*='Leo']",
  "button[title*='Leo']",
  "[data-testid='leo-button']",
  // "Summarize with AI" action buttons
  "button[data-key='summarize']",
  "[class*='summarize-btn']",
].join(",");

// ─── Google AI hide script ────────────────────────────────────────────────────
const GOOGLE_AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-ai-hide';
      s.textContent = ${JSON.stringify(GOOGLE_AI_SELECTORS + "{ display:none!important;visibility:hidden!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    var kws = ['AI Overview', 'AI Mode', 'Generative AI', 'AI results', 'AI-powered', 'AI is experimental'];

    function hideByText(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        // Scan headings, nav tab links, and known Google tab/chip containers
        var els = root.querySelectorAll(
          'h1,h2,h3,h4,[role="heading"],.HDFzf,.sATSHe,.oIk2Cb,.hdtb-mitem,a.nPDzT,a.LatpMc,[role="tab"]'
        );
        for (var i = 0; i < els.length; i++) {
          var el = els[i];
          var txt = (el.textContent || '').trim();
          for (var k = 0; k < kws.length; k++) {
            if (txt.indexOf(kws[k]) !== -1) {
              // Hide the element and walk up to find a suitable container to nuke
              var p = el;
              for (var j = 0; j < 6; j++) {
                if (!p.parentElement) break;
                p = p.parentElement;
                var cn = String(p.className || '');
                if (cn.indexOf('g ') !== -1 || cn.indexOf('kp-') !== -1 ||
                    cn.indexOf('SOV') !== -1 || cn.indexOf('M8O') !== -1 ||
                    cn.indexOf('hdtb') !== -1 || cn.indexOf('oIk2') !== -1 ||
                    p.tagName === 'SECTION' || p.tagName === 'LI' ||
                    (p.offsetHeight && p.offsetHeight > 40 && p.offsetHeight < 80)) {
                  p.style.setProperty('display', 'none', 'important');
                  break;
                }
              }
              el.style.setProperty('display', 'none', 'important');
              break;
            }
          }
        }
        // Also directly nuke any link that goes to udm=50 (AI Mode) and its parent tab item
        var aiLinks = root.querySelectorAll ? root.querySelectorAll('a[href*="udm=50"]') : [];
        for (var ii = 0; ii < aiLinks.length; ii++) {
          var lnk = aiLinks[ii];
          lnk.style.setProperty('display', 'none', 'important');
          if (lnk.parentElement) lnk.parentElement.style.setProperty('display', 'none', 'important');
          if (lnk.parentElement && lnk.parentElement.parentElement) {
            lnk.parentElement.parentElement.style.setProperty('display', 'none', 'important');
          }
        }
      } catch(e2) {}
    }

    hideByText(document.body);

    if (window.MutationObserver && !window.__hwb_g_obs) {
      window.__hwb_g_obs = true;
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

    // Delayed second pass — catches AI elements injected 1-2s after initial render
    if (!window.__hwb_g_delayed) {
      window.__hwb_g_delayed = true;
      setTimeout(function() { try { hideByText(document.body); } catch(e) {} }, 1500);
      setTimeout(function() { try { hideByText(document.body); } catch(e) {} }, 3000);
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

// ─── DuckDuckGo AI hide script ────────────────────────────────────────────────
const DDG_AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-ddg-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-ddg-ai-hide';
      s.textContent = ${JSON.stringify(DDG_AI_SELECTORS + "{ display:none!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    function hideDDGAi(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        // AI answer blocks
        var els = root.querySelectorAll('.dg-api-result,.zci,.zci-wrapper,.answer,.ia-module');
        for (var i = 0; i < els.length; i++) {
          els[i].style.setProperty('display', 'none', 'important');
        }
        // AI Chat nav button — find links pointing to /chat and hide them + parent nav item
        var chatLinks = root.querySelectorAll('a[href="/chat"],a[href*="duckduckgo.com/chat"],[data-testid="duckbar-ai-chat"]');
        for (var j = 0; j < chatLinks.length; j++) {
          var lnk = chatLinks[j];
          lnk.style.setProperty('display', 'none', 'important');
          if (lnk.parentElement) lnk.parentElement.style.setProperty('display', 'none', 'important');
        }
      } catch(e) {}
    }

    hideDDGAi(document.body);

    if (window.MutationObserver && !window.__hwb_ddg_obs) {
      window.__hwb_ddg_obs = true;
      var t;
      new MutationObserver(function(ms) {
        clearTimeout(t);
        t = setTimeout(function() {
          ms.forEach(function(m) {
            m.addedNodes.forEach(function(n) { if (n.nodeType === 1) hideDDGAi(n); });
          });
        }, 200);
      }).observe(document.body, { childList: true, subtree: true });
    }

    // Delayed second pass for late-rendered AI elements
    if (!window.__hwb_ddg_delayed) {
      window.__hwb_ddg_delayed = true;
      setTimeout(function() { try { hideDDGAi(document.body); } catch(e) {} }, 1500);
    }

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: true })
    );
  } catch(e) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: false })
    );
  }
})();
true;
`;

// ─── Brave Search AI hide script ─────────────────────────────────────────────
const BRAVE_AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-brave-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-brave-ai-hide';
      s.textContent = ${JSON.stringify(BRAVE_AI_SELECTORS + "{ display:none!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    function hideBraveAi(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        // AI Summary blocks
        var els = root.querySelectorAll('#summarizer,.answer-summary,[data-type="summarizer"],.ai-answer,.summarizer-answer');
        for (var i = 0; i < els.length; i++) {
          els[i].style.setProperty('display', 'none', 'important');
        }
        // Leo AI button and sidebar — hide by ID, class, and aria-label
        var leoEls = root.querySelectorAll(
          '#show-leo-button,#leo-sidebar,#leo-panel,#leo-main,.show-leo-button,' +
          'button[aria-label*="Leo"],button[title*="Leo"],[data-testid="leo-button"]'
        );
        for (var j = 0; j < leoEls.length; j++) {
          leoEls[j].style.setProperty('display', 'none', 'important');
        }
      } catch(e) {}
    }

    hideBraveAi(document.body);

    if (window.MutationObserver && !window.__hwb_brave_obs) {
      window.__hwb_brave_obs = true;
      var t;
      new MutationObserver(function(ms) {
        clearTimeout(t);
        t = setTimeout(function() {
          ms.forEach(function(m) {
            m.addedNodes.forEach(function(n) { if (n.nodeType === 1) hideBraveAi(n); });
          });
        }, 200);
      }).observe(document.body, { childList: true, subtree: true });
    }

    // Delayed second pass for late-rendered Leo/Summary elements
    if (!window.__hwb_brave_delayed) {
      window.__hwb_brave_delayed = true;
      setTimeout(function() { try { hideBraveAi(document.body); } catch(e) {} }, 1500);
    }

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: true })
    );
  } catch(e) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'ai_hide', ok: false })
    );
  }
})();
true;
`;

// ─── Dark mode scripts ────────────────────────────────────────────────────────
// Uses CSS invert+hue-rotate, re-inverts images/video so they look normal.
// The style tag persists but SPAs may wipe head; the script checks and re-injects.
const DARK_MODE_ENTER_SCRIPT = `(function(){
  try {
    if (!document.getElementById('hwb-dark-filter')) {
      var s = document.createElement('style');
      s.id = 'hwb-dark-filter';
      s.textContent = 'html{filter:invert(1) hue-rotate(180deg)!important;background:#000!important;}' +
        'img,video,canvas,picture,svg,iframe,embed{filter:invert(1) hue-rotate(180deg)!important;}' +
        '[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important;}';
      (document.head || document.documentElement).appendChild(s);
    }
  } catch(e) {}
})();true;`;

const DARK_MODE_EXIT_SCRIPT = `(function(){try{var s=document.getElementById('hwb-dark-filter');if(s)s.remove();}catch(e){}})();true;`;

// Re-inject dark mode after SPA navigation (check if style tag got removed)
const DARK_MODE_RECHECK_SCRIPT = `(function(){
  try {
    if (!document.getElementById('hwb-dark-filter')) {
      var s = document.createElement('style');
      s.id = 'hwb-dark-filter';
      s.textContent = 'html{filter:invert(1) hue-rotate(180deg)!important;background:#000!important;}' +
        'img,video,canvas,picture,svg,iframe,embed{filter:invert(1) hue-rotate(180deg)!important;}' +
        '[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important;}';
      (document.head || document.documentElement).appendChild(s);
    }
  } catch(e) {}
})();true;`;

// ─── Text selection script ────────────────────────────────────────────────────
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

// ─── YouTube AI element selectors ────────────────────────────────────────────
const YOUTUBE_AI_SELECTORS = [
  "#clarify-box",
  "ytd-rich-section-renderer",
  "[target-id='engagement-panel-summarizer']",
  "#engagement-panel-summarizer",
  "ytd-rich-metadata-renderer",
  "[class*='ai-chip']",
  "[aria-label*='AI']",
].join(",");

// ─── Bing AI (Copilot) element selectors ─────────────────────────────────────
const BING_AI_SELECTORS = [
  // AI Overview / Intelligent answers at top of results
  "#b_pole",
  "#b_pole .b_ans",
  ".b_ans.b_top",
  "[data-tag='LocalAnswerModule']",
  "[data-bm]",
  // Bing AI inline answer blocks (the blue summary box)
  ".b_no_tap_hl",
  ".lasso_cont",
  "[id*='ai-']",
  "[class*='ai-answer']",
  "[class*='b_ai']",
  ".b_ai",
  "#ai_answer",
  // Copilot chat sidebar
  "#b_sydConvCont",
  "#cib-serp-main",
  "#cib-action-bar-main",
  "[id*='cib-']",
  "[id*='sydney']",
  "[class*='copilot']",
  "[class*='Copilot']",
  "[data-tag='Copilot']",
  "#b_context",
  "#tgt_cont",
].join(",");

// ─── YouTube AI hide script ───────────────────────────────────────────────────
const YOUTUBE_AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-yt-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-yt-ai-hide';
      s.textContent = ${JSON.stringify(YOUTUBE_AI_SELECTORS + "{ display:none!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    function hideYtAi(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        var els = root.querySelectorAll('#clarify-box,[target-id="engagement-panel-summarizer"],ytd-rich-section-renderer');
        for (var i = 0; i < els.length; i++) {
          els[i].style.setProperty('display', 'none', 'important');
        }
      } catch(e) {}
    }

    hideYtAi(document.body);

    if (window.MutationObserver && !window.__hwb_yt_obs) {
      window.__hwb_yt_obs = true;
      var t;
      new MutationObserver(function(ms) {
        clearTimeout(t);
        t = setTimeout(function() {
          ms.forEach(function(m) {
            m.addedNodes.forEach(function(n) { if (n.nodeType === 1) hideYtAi(n); });
          });
        }, 300);
      }).observe(document.body, { childList: true, subtree: true });
    }

    if (!window.__hwb_yt_delayed) {
      window.__hwb_yt_delayed = true;
      setTimeout(function() { try { hideYtAi(document.body); } catch(e) {} }, 2000);
    }
  } catch(e) {}
})();
true;
`;

// ─── Bing AI (Copilot) hide script ───────────────────────────────────────────
const BING_AI_HIDE_SCRIPT = `
(function() {
  'use strict';
  try {
    if (!document.getElementById('hwb-bing-ai-hide')) {
      var s = document.createElement('style');
      s.id = 'hwb-bing-ai-hide';
      s.textContent = ${JSON.stringify(BING_AI_SELECTORS + "{ display:none!important; }")};
      (document.head || document.documentElement).appendChild(s);
    }

    function hideBingAi(root) {
      if (!root || !root.querySelectorAll) return;
      try {
        var els = root.querySelectorAll(
          '#b_pole,#b_sydConvCont,#cib-serp-main,[id*="cib-"],.b_ai,' +
          '.b_ans.b_top,.b_no_tap_hl,.lasso_cont,#ai_answer,' +
          '[id*="sydney"],[class*="copilot"],[class*="Copilot"]'
        );
        for (var i = 0; i < els.length; i++) {
          els[i].style.setProperty('display', 'none', 'important');
        }
      } catch(e) {}
    }

    hideBingAi(document.body);

    if (window.MutationObserver && !window.__hwb_bing_obs) {
      window.__hwb_bing_obs = true;
      var t;
      new MutationObserver(function(ms) {
        clearTimeout(t);
        t = setTimeout(function() {
          ms.forEach(function(m) {
            m.addedNodes.forEach(function(n) { if (n.nodeType === 1) hideBingAi(n); });
          });
        }, 200);
      }).observe(document.body, { childList: true, subtree: true });
    }

    if (!window.__hwb_bing_delayed) {
      window.__hwb_bing_delayed = true;
      setTimeout(function() { try { hideBingAi(document.body); } catch(e) {} }, 1500);
    }
  } catch(e) {}
})();
true;
`;

// ─── Scroll position tracking script ─────────────────────────────────────────
// Posts {type:'scrolltop',atTop:bool} when scroll crosses the top boundary.
// Used by the parent to enable/disable pull-to-refresh.
const SCROLL_TRACK_SCRIPT = `(function(){
  if(window.__hwb_scroll_track)return;
  window.__hwb_scroll_track=true;
  function report(atTop){
    try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'scrolltop',atTop:atTop}));}catch(e){}
  }
  var lastAtTop=window.scrollY<=8;
  report(lastAtTop);
  window.addEventListener('scroll',function(){
    var now=window.scrollY<=8;
    if(now!==lastAtTop){lastAtTop=now;report(now);}
  },{passive:true});
})();true;`;

// ─── URL classifiers ──────────────────────────────────────────────────────────
function isGoogleSearch(url: string): boolean {
  return /^https?:\/\/(?:www\.)?google\.[a-z.]+\/search/i.test(url);
}

function isDDGSearch(url: string): boolean {
  return /^https?:\/\/(?:noai\.|www\.)?duckduckgo\.com\/\?/i.test(url);
}

function isBraveSearch(url: string): boolean {
  return /^https?:\/\/search\.brave\.com\/search/i.test(url);
}

function isBingSearch(url: string): boolean {
  return /^https?:\/\/(?:www\.)?bing\.com\/search/i.test(url);
}

function isYouTube(url: string): boolean {
  return /^https?:\/\/(?:www\.)?youtube\.com/i.test(url);
}

function isSensitivePage(url: string): boolean {
  return /accounts\.google\.|pay\.google\.|checkout\.|\/login|\/signin|\/password|\/auth/i.test(url);
}

// ─── BrowserView component ────────────────────────────────────────────────────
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
    onScrollAtTop,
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

  function injectPageScripts(curUrl: string) {
    // Title
    webViewRef.current?.injectJavaScript(
      `try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'title',title:document.title||''}))}catch(e){}; true;`
    );

    // AI hiding — run for the right engine / site
    if (!isSensitivePage(curUrl)) {
      if (isGoogleSearch(curUrl)) {
        webViewRef.current?.injectJavaScript(GOOGLE_AI_HIDE_SCRIPT);
      } else if (isDDGSearch(curUrl)) {
        webViewRef.current?.injectJavaScript(DDG_AI_HIDE_SCRIPT);
      } else if (isBraveSearch(curUrl)) {
        webViewRef.current?.injectJavaScript(BRAVE_AI_HIDE_SCRIPT);
      } else if (isBingSearch(curUrl)) {
        webViewRef.current?.injectJavaScript(BING_AI_HIDE_SCRIPT);
      } else if (isYouTube(curUrl)) {
        webViewRef.current?.injectJavaScript(YOUTUBE_AI_HIDE_SCRIPT);
      }
    }

    // Dark mode — inject or recheck
    if (forceDarkModeRef.current) {
      webViewRef.current?.injectJavaScript(DARK_MODE_RECHECK_SCRIPT);
    }

    // Text selection listener
    webViewRef.current?.injectJavaScript(TEXT_SELECTION_SCRIPT);

    // Scroll position tracking (for pull-to-refresh)
    webViewRef.current?.injectJavaScript(SCROLL_TRACK_SCRIPT);
  }

  function handleNavChange(state: WebViewNavigation) {
    currentUrlRef.current = state.url;
    if (state.url) onUrlChange?.(state.url);
    onCanGoBack?.(state.canGoBack);
    onCanGoForward?.(state.canGoForward);

    // Re-inject dark mode immediately on SPA navigation (before full load fires)
    // This keeps dark mode alive when Google/DDG navigate internally
    if (forceDarkModeRef.current && state.url) {
      webViewRef.current?.injectJavaScript(DARK_MODE_RECHECK_SCRIPT);
    }
  }

  function handleLoad() {
    setHasError(false);
    onLoadEnd?.();
    injectPageScripts(currentUrlRef.current);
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
      } else if (data.type === "scrolltop") {
        onScrollAtTop?.(Boolean(data.atTop));
      }
    } catch {}
  }

  function handleShouldStartLoad(req: any): boolean {
    const reqUrl = req.url ?? "";
    const lower = reqUrl.toLowerCase();

    // Block dangerous schemes
    for (const scheme of BLOCKED_SCHEMES) {
      if (lower.startsWith(scheme)) return false;
    }

    if (isGoogleSearch(reqUrl)) {
      // Block Google AI Mode (udm=50) — redirect straight back to Web Mode (udm=14)
      if (reqUrl.includes("udm=50")) {
        const corrected = reqUrl.replace(/udm=50/g, "udm=14");
        onNavigationRequest?.(corrected);
        return false;
      }
      // Enforce Web Mode on fresh Google searches that have no udm= and no tbm= already.
      // This preserves free navigation to Images (udm=2), Videos (udm=7), News, Forums, etc.
      if (!reqUrl.includes("udm=") && !reqUrl.includes("tbm=")) {
        const sep = reqUrl.includes("?") ? "&" : "?";
        const corrected = reqUrl + sep + "udm=14";
        onNavigationRequest?.(corrected);
        return false;
      }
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
          <Feather name="wifi-off" size={36} color="#6B6B80" />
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
          <Feather name="refresh-cw" size={13} color="#7B5CFF" />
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
  loadingPlaceholder: { flex: 1, backgroundColor: "#0A0A0F" },
  error: {
    flex: 1,
    backgroundColor: "#0A0A0F",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 10,
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#14141F",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  errorTitle: { color: "#EEEEFF", fontSize: 17, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  errorMsg: { color: "#5A5A78", fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 19 },
  errorUrl: { color: "#7B5CFF", fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#14141F",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 8,
  },
  retryText: { color: "#7B5CFF", fontSize: 13, fontFamily: "Inter_500Medium" },
});
