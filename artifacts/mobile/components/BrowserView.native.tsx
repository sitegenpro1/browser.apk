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
  onPullGesture?: (type: string, dy: number) => void;
  onPopupBlocked?: () => void;
  onDownloadRequest?: (url: string, filename: string) => void;
  onPermissionRequest?: (req: {
    origin: string;
    resources: string[];
    grant: () => void;
    deny: () => void;
  }) => void;
  popupBlockEnabled?: boolean;
  customUserAgent?: string;
  firewallCheck?: (url: string) => boolean;
  extraInjectedJS?: string;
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
        // Scan only Google's own navigation and feature containers. Search-result
        // headings are intentionally excluded so results about AI remain visible.
        var els = root.querySelectorAll(
          '.sATSHe,.oIk2Cb,.hdtb-mitem,a.nPDzT,a.LatpMc,[role="tab"]'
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


// ─── Scroll position tracking script ─────────────────────────────────────────
// Posts {type:'scrolltop',atTop:bool} when scroll crosses the top boundary.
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

// ─── Pull-to-refresh gesture detection script ─────────────────────────────────
// Detects deliberate downward pull at the top of the page.
// Sends {type:'pull',dy:N}, {type:'pull_end'}, {type:'pull_cancel'} messages.
// Only activates when scrollY <= 2 and touch is moving downward.
const PULL_DETECT_SCRIPT = `(function(){
  if(window.__hwb_pull_init)return;
  window.__hwb_pull_init=true;
  var startY=0,lastDy=-1,tracking=false;
  function send(type,dy){
    try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:type,dy:dy||0}));}catch(e){}
  }
  document.addEventListener('touchstart',function(e){
    if(window.scrollY<=2&&e.touches.length===1){
      startY=e.touches[0].clientY;lastDy=-1;tracking=true;
    }else{tracking=false;}
  },{passive:true});
  document.addEventListener('touchmove',function(e){
    if(!tracking||e.touches.length!==1)return;
    if(window.scrollY>2){tracking=false;send('pull_cancel',0);return;}
    var dy=e.touches[0].clientY-startY;
    if(dy<=0){tracking=false;send('pull_cancel',0);return;}
    if(Math.abs(dy-lastDy)>=3){lastDy=dy;send('pull',dy);}
  },{passive:true});
  document.addEventListener('touchend',function(){
    if(tracking){tracking=false;send('pull_end',0);}
  },{passive:true});
  document.addEventListener('touchcancel',function(){
    if(tracking){tracking=false;send('pull_cancel',0);}
  },{passive:true});
})();true;`;

// ─── Popup blocker script ─────────────────────────────────────────────────────
// Blocks window.open() popups — the primary source of popup ads.
const POPUP_BLOCK_SCRIPT = `(function(){
  if(window.__hwb_popup_init)return;
  window.__hwb_popup_init=true;
  window.open=function(){
    try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'popup_blocked'}));}catch(e){}
    return null;
  };
})();true;`;

// ─── Download link detection script ──────────────────────────────────────────
// Intercepts clicks on <a download> links and known file-type links.
const DOWNLOAD_DETECT_SCRIPT = `(function(){
  if(window.__hwb_dl_init)return;
  window.__hwb_dl_init=true;
  var exts=['.pdf','.zip','.apk','.ipa','.mp3','.mp4','.avi','.mov','.mkv','.doc','.docx','.xls','.xlsx','.ppt','.pptx','.csv','.rar','.7z','.tar','.gz','.epub','.wav','.ogg','.flac','.exe','.dmg','.deb'];
  document.addEventListener('click',function(e){
    var el=e.target;
    for(var i=0;i<8&&el;i++){
      if(el.tagName==='A'){
        var href=el.href||'';
        var dl=el.getAttribute('download')||'';
        if(!href)break;
        var lower=href.toLowerCase().split('?')[0];
        if(dl||exts.some(function(x){return lower.endsWith(x);})){
          e.preventDefault();
          e.stopPropagation();
          try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'download',url:href,filename:dl||''}));}catch(err){}
        }
        break;
      }
      el=el.parentElement;
    }
  },true);
})();true;`;

// ─── Download URL helpers ─────────────────────────────────────────────────────
const DOWNLOAD_EXTENSIONS = [
  "pdf","zip","apk","ipa","mp3","mp4","avi","mov","mkv",
  "doc","docx","xls","xlsx","ppt","pptx","csv",
  "rar","7z","tar","gz","bz2","epub","wav","ogg","flac",
  "exe","dmg","deb","rpm","msi",
];

function isDownloadUrl(url: string): boolean {
  try {
    const pathname = new URL(url).pathname.toLowerCase().split("?")[0];
    return DOWNLOAD_EXTENSIONS.some((ext) => pathname.endsWith("." + ext));
  } catch {
    return false;
  }
}

function getFilenameFromUrl(url: string): string {
  try {
    const pathname = decodeURIComponent(new URL(url).pathname);
    const parts = pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] || "download";
  } catch {
    return "download";
  }
}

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
    onPullGesture,
    onPopupBlocked,
    onDownloadRequest,
    onPermissionRequest,
    popupBlockEnabled,
    customUserAgent,
    firewallCheck,
    extraInjectedJS,
  } = props;

  const webViewRef = useRef<WebView>(null);
  const popupBlockEnabledRef = useRef(popupBlockEnabled);
  popupBlockEnabledRef.current = popupBlockEnabled;
  const firewallCheckRef = useRef(firewallCheck);
  firewallCheckRef.current = firewallCheck;
  const extraInjectedJSRef = useRef(extraInjectedJS);
  extraInjectedJSRef.current = extraInjectedJS;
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

    // Scroll position tracking
    webViewRef.current?.injectJavaScript(SCROLL_TRACK_SCRIPT);

    // Pull-to-refresh gesture detection
    webViewRef.current?.injectJavaScript(PULL_DETECT_SCRIPT);

    // Popup blocker
    if (popupBlockEnabledRef.current) {
      webViewRef.current?.injectJavaScript(POPUP_BLOCK_SCRIPT);
    }

    // Download link interception
    webViewRef.current?.injectJavaScript(DOWNLOAD_DETECT_SCRIPT);

    // Extension injected scripts (CSS/JS via ExtensionsContext)
    const extraJS = extraInjectedJSRef.current;
    if (extraJS) {
      webViewRef.current?.injectJavaScript(extraJS);
    }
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
      } else if (data.type === "pull" || data.type === "pull_end" || data.type === "pull_cancel") {
        onPullGesture?.(String(data.type), Number(data.dy || 0));
      } else if (data.type === "popup_blocked") {
        onPopupBlocked?.();
      } else if (data.type === "download") {
        const dlUrl = String(data.url ?? "");
        const dlFilename = String(data.filename ?? "");
        if (dlUrl) onDownloadRequest?.(dlUrl, dlFilename);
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

    // NexusShield firewall check
    if (firewallCheckRef.current?.(reqUrl)) return false;

    // Intercept download URLs — hand off to download manager
    if (isDownloadUrl(reqUrl)) {
      onDownloadRequest?.(reqUrl, getFilenameFromUrl(reqUrl));
      return false;
    }

    if (isGoogleSearch(reqUrl)) {
      // Block Google AI Mode (udm=50) — redirect straight back to Web Mode (udm=14)
      if (reqUrl.includes("udm=50")) {
        const corrected = reqUrl.replace(/udm=50/g, "udm=14");
        onNavigationRequest?.(corrected);
        return false;
      }
      // Enforce Web Mode on fresh Google searches that have no udm= and no tbm= already.
      // Skip pagination (start=) and in-page navigations to avoid breaking "More results".
      if (!reqUrl.includes("udm=") && !reqUrl.includes("tbm=") && !reqUrl.includes("start=")) {
        const sep = reqUrl.includes("?") ? "&" : "?";
        const corrected = reqUrl + sep + "udm=14";
        // Inject via JS redirect to avoid WebView error flash on navigation block
        setTimeout(() => {
          try {
            webViewRef.current?.injectJavaScript(
              `(function(){try{location.replace(${JSON.stringify(corrected)});}catch(e){}})();true;`
            );
          } catch {}
        }, 100);
        return true;
      }
    }

    return true;
  }

  function handleError(event: any) {
    const statusCode = event.nativeEvent?.statusCode;
    const err: BrowserError = {
      description:
        event.nativeEvent?.description ??
        (statusCode ? `The page returned HTTP ${statusCode}` : "Failed to load page"),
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
      injectedJavaScriptBeforeContentLoaded={
        isGoogleSearch(url) && !isSensitivePage(url) ? GOOGLE_AI_HIDE_SCRIPT : undefined
      }
      onNavigationStateChange={handleNavChange}
      onLoadStart={onLoadStart}
      onLoad={handleLoad}
      onLoadProgress={({ nativeEvent }) => onLoadProgress?.(nativeEvent.progress)}
      onError={handleError}
      onHttpError={(event) => {
        if (event.nativeEvent.statusCode >= 400) handleError(event);
      }}
      onShouldStartLoadWithRequest={handleShouldStartLoad}
      onMessage={handleMessage}
      // @ts-expect-error — onPermissionRequest exists on Android WebView but is absent from community types
      onPermissionRequest={(event: any) => {
        const ne = event.nativeEvent ?? {};
        onPermissionRequest?.({
          origin: ne.origin ?? "unknown",
          resources: ne.resources ?? [],
          grant: () => { try { ne.grant?.(ne.resources ?? []); } catch {} },
          deny: () => { try { ne.deny?.(); } catch {} },
        });
      }}
      style={styles.webview}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      cacheEnabled
      nestedScrollEnabled
      overScrollMode="never"
      directionalLockEnabled
      userAgent={customUserAgent ?? "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"}
      androidLayerType="hardware"
    />
  );
});

const styles = StyleSheet.create({
  webview: { flex: 1, backgroundColor: "#FFFFFF" },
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
