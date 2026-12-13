import { useState, useEffect, useCallback, Component } from "react";
import HomeTab     from "./components/HomeTab";
import ReadTab     from "./components/ReadTab";
import { loadPlayback, savePlayback } from "./lib/playback";
import ReflectTab  from "./components/ReflectTab";
import JournalTab  from "./components/JournalTab";
import SettingsTab from "./components/SettingsTab";
import BottomNav   from "./components/BottomNav";
import Toast       from "./components/Toast";
import { FONT_LAYERS, loadFontScales } from "./lib/fonts";
import { PrivacyPage, DataPage } from "./components/LegalPages";
import { useBackClose } from "./lib/useBackClose";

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
  const [screen, setScreen]         = useState(null); // null | "settings" | "reflect"
  const [playback, setPlayback]     = useState(loadPlayback);
  useEffect(() => { savePlayback(playback); }, [playback]);
  const [toast, setToast]           = useState(null);
  const [journalKey, setJournalKey] = useState(0);
  const [firstVisit, setFirstVisit] = useState(false);
  const [theme, setTheme]           = useState(() => localStorage.getItem("qr_theme") || "system");
  const [colorScheme, setColorScheme] = useState(() => localStorage.getItem("qr_color_scheme") || "default");
  const [translation, setTranslation] = useState(() => localStorage.getItem("qr_translation") || "en.sahih");
  const [reciter, setReciter] = useState(() => localStorage.getItem("qr_reciter") || "ar.alafasy");

  // Per-layer reader font scales (multipliers on the responsive base sizes)
  const [fontScales, setFontScales] = useState(loadFontScales);
  const [readHandoff, setReadHandoff] = useState(null);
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
    if (next === "settings" || next === "reflect") { setScreen(next); return; }
    if (MAIN_TABS.includes(next)) { setScreen(null); setTabState(next); }
  };

  const handleReflect = (handoff) => {
    setReadHandoff(handoff);
    setScreen("reflect");
  };

  // Every screen opens at the top (D10)
  useEffect(() => { try { window.history.scrollRestoration = "manual"; } catch { /* old browsers */ } }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, screen]);

  useEffect(() => {
    const seen = localStorage.getItem("qr_seen");
    if (!seen) { setFirstVisit(true); localStorage.setItem("qr_seen", "1"); }
  }, []);

  useEffect(() => {
    if (!firstVisit) return undefined;
    const t = setTimeout(() => setFirstVisit(false), 4500);
    return () => clearTimeout(t);
  }, [firstVisit]);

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
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-color-scheme");
    if (theme === "dark")  root.setAttribute("data-theme", "dark");
    if (theme === "light") root.setAttribute("data-theme", "light");
    if (colorScheme !== "default") root.setAttribute("data-color-scheme", colorScheme);
  }, [theme, colorScheme, translation, reciter]);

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
            {view === "home"     && <HomeTab setTab={switchTab} onSettings={openSettings} translation={translation} onReflect={handleReflect} />}
            {view === "read"     && <ReadTab translation={translation} reciter={reciter} onReflect={handleReflect} showToast={showToast} playback={playback} setPlayback={setPlayback} setFontScales={setFontScales} onSettings={openSettings} />}
            {view === "reflect"  && <ReflectTab translation={translation} reciter={reciter} onSaved={() => { setJournalKey((k) => k + 1); closeScreen(); }} showToast={showToast} readHandoff={readHandoff} clearHandoff={() => setReadHandoff(null)} onSettings={openSettings} />}
            {view === "journal"  && <JournalTab refreshKey={journalKey} showToast={showToast} onSettings={openSettings} setTab={switchTab} />}
            {view === "settings" && <SettingsTab onOpenPage={openPage} translation={translation} setTranslation={setTranslation} reciter={reciter} setReciter={setReciter} fontScales={fontScales} setFontScales={setFontScales} showToast={showToast} theme={theme} setTheme={setTheme} colorScheme={colorScheme} setColorScheme={setColorScheme} playback={playback} setPlayback={setPlayback} onBack={closeScreen} />}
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

      {firstVisit && (
        <div className="v2-banner pill" role="status">
          Welcome. Your reflections are saved only on this device.
        </div>
      )}

      {toast && (
        <Toast key={toast.key} message={toast.msg} type={toast.type} onDone={clearToast} />
      )}
    </>
  );
}
