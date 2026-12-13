import { useState, useEffect, useCallback, Component } from "react";
import HomeTab     from "./components/HomeTab";
import ReadTab     from "./components/ReadTab";
import { loadPlayback, savePlayback } from "./lib/playback";
import ReflectTab  from "./components/ReflectTab";
import JournalTab  from "./components/JournalTab";
import InsightsTab from "./components/InsightsTab";
import SettingsTab from "./components/SettingsTab";
import BottomNav   from "./components/BottomNav";
import Toast       from "./components/Toast";
import { FONT_LAYERS, loadFontScales } from "./lib/fonts";
import { PrivacyPage, DataPage } from "./components/LegalPages";
import { useBackClose } from "./lib/useBackClose";
import ReflectSheet from "./components/ReflectSheet";
import Onboarding from "./components/Onboarding";

// Standalone pages with real URLs, so the Play listing can link to them and
// Android's back button walks the history as expected.
const PAGE_PATHS = { "/privacy": "privacy", "/data": "data" };
const pageFromLocation = () =>
  PAGE_PATHS[window.location.pathname.replace(/\/+$/, "") || "/"] ?? null;

// ── Error Boundary ────────────────────────────────────────────────────────────
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "60px 24px", maxWidth: 480, margin: "0 auto", textAlign: "center" }}>
          <h2 className="v2-h2" style={{ marginBottom: 10 }}>Something went wrong</h2>
          <p className="v2-muted" style={{ marginBottom: 24 }}>
            {this.state.error?.message ?? "An unexpected error occurred."}
          </p>
          <button className="v2-btn" onClick={() => this.setState({ hasError: false, error: null })}>Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Main tabs live in the bottom bar. Screens (Settings, Reflect) open on top of
// the current tab and close back to it — with the UI or Android Back.
const MAIN_TABS = ["home", "read", "journal"];

export default function App() {
  const [tab, setTabState]          = useState("home");
  const [screen, setScreen]         = useState(null); // null | "settings" | "reflect" | "insights"
  const [playback, setPlayback]     = useState(loadPlayback);
  useEffect(() => { savePlayback(playback); }, [playback]);
  const [toast, setToast]           = useState(null);
  // Bumped after any save/delete so every screen reloads its data
  const [dataVersion, setDataVersion] = useState(0);
  const bumpData = useCallback(() => setDataVersion((v) => v + 1), []);
  const [reflectSpec, setReflectSpec] = useState(null); // open Reflect sheet
  // New readers get three onboarding steps; people who used v1 skip them
  const [onboarding, setOnboarding] = useState(() => {
    try {
      if (localStorage.getItem("qr_onboarded")) return false;
      if (localStorage.getItem("qr_seen")) { localStorage.setItem("qr_onboarded", "1"); return false; }
      return !pageFromLocation();
    } catch { return false; }
  });
  const finishOnboarding = () => {
    try { localStorage.setItem("qr_onboarded", "1"); localStorage.setItem("qr_seen", "1"); } catch { /* blocked */ }
    setOnboarding(false);
    setScreen(null);
    setTabState("read");
    setReadNonce((n) => n + 1);
  };
  const [theme, setTheme]           = useState(() => localStorage.getItem("qr_theme") || "system");
  const [colorScheme, setColorScheme] = useState(() => localStorage.getItem("qr_color_scheme") || "default");
  const [translation, setTranslation] = useState(() => localStorage.getItem("qr_translation") || "en.sahih");
  const [translation2, setTranslation2] = useState(() => localStorage.getItem("qr_translation2") || "");
  const [reciter, setReciter] = useState(() => localStorage.getItem("qr_reciter") || "ar.alafasy");

  // Per-layer reader font scales (multipliers on the responsive base sizes)
  const [fontScales, setFontScales] = useState(loadFontScales);
  const [page, setPage] = useState(pageFromLocation);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);

  const closeScreen = useCallback(() => setScreen(null), []);
  const goHome = useCallback(() => setTabState("home"), []);

  // Android Back: a screen closes first, then a non-Home tab returns to Home,
  // then the app may close.
  useBackClose(tab !== "home", goHome, { escape: false });
  useBackClose(!!screen, closeScreen, { escape: false });

  const switchTab = (next) => {
    if (next === "settings" || next === "reflect" || next === "insights") { setScreen(next); return; }
    if (MAIN_TABS.includes(next)) { setScreen(null); setTabState(next); }
  };

  const [readNonce, setReadNonce] = useState(0);
  useEffect(() => { if (translation2 && translation2 === translation) setTranslation2(""); }, [translation, translation2]);

  // Reflect opens as a sheet over whatever you're reading
  const openReflect = useCallback((spec) => setReflectSpec(spec), []);
  const openNewReflection = () => setScreen("reflect");
  const openInRead = useCallback((s, a) => {
    try { localStorage.setItem("qr_bookmark_ayah", `${s}:${a}`); } catch { /* storage blocked */ }
    setScreen(null);
    setTabState("read");
    setReadNonce((n) => n + 1);
  }, []);

  // Every screen opens at the top (D10)
  useEffect(() => { try { window.history.scrollRestoration = "manual"; } catch { /* old browsers */ } }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, screen]);

  useEffect(() => {
    const onPop = () => setPage(pageFromLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openPage = (key) => {
    const path = Object.keys(PAGE_PATHS).find((p) => PAGE_PATHS[p] === key);
    window.history.pushState({ ...(window.history.state || {}), fromApp: true }, "", path);
    setPage(key);
  };

  // Came from inside the app: step back. Landed on the URL directly (e.g. from
  // the Play listing): there is nothing to go back to, so open the app.
  const closePage = () => {
    if (window.history.state?.fromApp) window.history.back();
    else {
      window.history.replaceState(null, "", "/");
      setPage(null);
    }
  };

  useEffect(() => {
    localStorage.setItem("qr_theme", theme);
    localStorage.setItem("qr_color_scheme", colorScheme);
    localStorage.setItem("qr_translation", translation);
    localStorage.setItem("qr_reciter", reciter);
    localStorage.setItem("qr_translation2", translation2);
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-color-scheme");
    if (theme === "dark")  root.setAttribute("data-theme", "dark");
    if (theme === "light") root.setAttribute("data-theme", "light");
    if (colorScheme !== "default") root.setAttribute("data-color-scheme", colorScheme);
  }, [theme, colorScheme, translation, translation2, reciter]);

  // Push the font scales onto the root element so every var(--*-size) picks
  // them up, and persist each one.
  useEffect(() => {
    const root = document.documentElement;
    for (const [layer, [storageKey, cssVar]] of Object.entries(FONT_LAYERS)) {
      root.style.setProperty(cssVar, String(fontScales[layer]));
      localStorage.setItem(storageKey, String(fontScales[layer]));
    }
  }, [fontScales]);

  // Listen for PWA install prompt event
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      if (localStorage.getItem("qr_install_dismissed") !== "1") {
        setDeferredPrompt(e);
        setShowInstallPrompt(true);
      }
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const handleDismissInstall = () => {
    localStorage.setItem("qr_install_dismissed", "1");
    setShowInstallPrompt(false);
  };

  const showToast = useCallback((msg, type = "success") => setToast({ msg, type, key: Date.now() }), []);
  const clearToast = useCallback(() => setToast(null), []);
  const openSettings = () => setScreen("settings");

  const view = screen ?? tab;

  return (
    <>
      {page && (
        <div className="app-shell" style={{ minHeight: "100dvh", background: "var(--surface-low)", maxWidth: "var(--content-max)", margin: "0 auto" }}>
          {page === "privacy" && <PrivacyPage onBack={closePage} onOpenData={() => openPage("data")} />}
          {page === "data" && (
            <DataPage
              onBack={closePage}
              onOpenPrivacy={() => openPage("privacy")}
              onOpenSettings={() => { closePage(); setScreen("settings"); }}
            />
          )}
        </div>
      )}

      {/* Kept mounted under the legal pages so open layers keep their history entries */}
      <div className="app-shell" hidden={!!page} style={{ minHeight: "100dvh", background: "var(--surface-low)", maxWidth: "var(--content-max)", margin: "0 auto", position: "relative" }}>
        <div key={view} style={{ animation: "pageFade 0.28s ease" }}>
          <ErrorBoundary key={`eb-${view}`}>
            {view === "home"     && <HomeTab setTab={switchTab} onSettings={openSettings} translation={translation} openReflect={openReflect} openInRead={openInRead} onInsights={() => setScreen("insights")} dataVersion={dataVersion} />}
            {view === "read"     && <ReadTab key={readNonce} translation={translation} translation2={translation2} reciter={reciter} openReflect={openReflect} showToast={showToast} playback={playback} setPlayback={setPlayback} setFontScales={setFontScales} onSettings={openSettings} dataVersion={dataVersion} />}
            {view === "reflect"  && <ReflectTab translation={translation} onSaved={() => { bumpData(); closeScreen(); }} onBack={closeScreen} showToast={showToast} />}
            {view === "insights" && <InsightsTab onBack={closeScreen} openInRead={openInRead} dataVersion={dataVersion} />}
            {view === "journal"  && <JournalTab dataVersion={dataVersion} showToast={showToast} onSettings={openSettings} onNew={openNewReflection} openReflect={openReflect} openInRead={openInRead} />}
            {view === "settings" && <SettingsTab onOpenPage={openPage} translation={translation} setTranslation={setTranslation} translation2={translation2} setTranslation2={setTranslation2} reciter={reciter} setReciter={setReciter} onDataChanged={bumpData} onShowWelcome={() => setOnboarding(true)} fontScales={fontScales} setFontScales={setFontScales} showToast={showToast} theme={theme} setTheme={setTheme} colorScheme={colorScheme} setColorScheme={setColorScheme} playback={playback} setPlayback={setPlayback} onBack={closeScreen} />}
          </ErrorBoundary>
        </div>
        <BottomNav tab={tab} setTab={switchTab} />
      </div>

      {showInstallPrompt && !page && (
        <div className="v2-banner" role="dialog" aria-label="Install Quran Reflections">
          <div>
            <div style={{ fontWeight: 600, marginBottom: 2 }}>Install Quran Reflections</div>
            <div className="v2-muted" style={{ fontSize: 12 }}>Add to home screen for offline access</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="v2-btn ghost" style={{ padding: "8px 12px", fontSize: 13 }} onClick={handleDismissInstall}>Not now</button>
            <button className="v2-btn" style={{ padding: "8px 14px", fontSize: 13 }} onClick={handleInstallClick}>Install</button>
          </div>
        </div>
      )}

      {onboarding && !page && (
        <Onboarding translation={translation} setTranslation={setTranslation} reciter={reciter} setReciter={setReciter} onDone={finishOnboarding} />
      )}

      {reflectSpec && (
        <ReflectSheet
          key={JSON.stringify([reflectSpec.surahNum, reflectSpec.start, reflectSpec.entry?.id, reflectSpec.parent?.id])}
          spec={reflectSpec}
          translation={translation}
          showToast={showToast}
          onSaved={bumpData}
          onClose={() => { setReflectSpec(null); bumpData(); }}
        />
      )}

      {toast && (
        <Toast key={toast.key} message={toast.msg} type={toast.type} onDone={clearToast} />
      )}
    </>
  );
}
