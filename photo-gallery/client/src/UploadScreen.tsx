import { useCallback, useEffect, useState } from "react";
import { AuthDialog, type GalleryUser } from "./AuthDialog.js";
import { CatLoader } from "./CatLoader.js";
import { UploadPage } from "./UploadPage.js";

export function UploadScreen() {
  const [authUser, setAuthUser] = useState<GalleryUser | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register" | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("gallery-theme") ?? "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("gallery-theme", theme);
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Your sign-in status could not be checked.");
      return response.json() as Promise<{ user: GalleryUser | null; csrfToken?: string }>;
    }).then((result) => {
      if (controller.signal.aborted) return;
      setAuthUser(result.user);
      setCsrfToken(result.csrfToken ?? "");
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      setAuthError(reason instanceof Error ? reason.message : "Your sign-in status could not be checked.");
    }).finally(() => { if (!controller.signal.aborted) setAuthLoading(false); });
    return () => controller.abort();
  }, []);

  const closeAuthDialog = useCallback(() => setAuthMode(null), []);
  const onAuthenticated = useCallback((user: GalleryUser, token: string) => {
    setAuthUser(user);
    setCsrfToken(token);
    setAuthMode(null);
  }, []);

  return <div className="upload-screen">
    <a className="skip-link" href="#upload-main">Skip to content</a>
    <header className="upload-screen-header">
      <a className="brand-lockup" href="/" aria-label="Field Notes wildlife photography gallery">
        <span className="brand-mark"><svg viewBox="0 0 32 32" width="25" height="25" fill="currentColor" aria-hidden="true"><ellipse cx="6.5" cy="12.5" rx="3" ry="4" transform="rotate(-25 6.5 12.5)"/><ellipse cx="12.5" cy="7.5" rx="3" ry="4"/><ellipse cx="19.5" cy="7.5" rx="3" ry="4"/><ellipse cx="25.5" cy="12.5" rx="3" ry="4" transform="rotate(25 25.5 12.5)"/><path d="M16 14c-3 0-4.5 3-7 5.5-2.5 2.6-2 6.5 1.5 6.5 2 0 3.6-1.2 5.5-1.2s3.5 1.2 5.5 1.2c3.5 0 4-3.9 1.5-6.5C20.5 17 19 14 16 14Z"/></svg></span>
        <span><strong>FIELD NOTES</strong><small>Wildlife Photography</small></span>
      </a>
      <div className="upload-header-actions">
        {authUser && <a className="account-link" href={`/u/${encodeURIComponent(authUser.username)}`}>@{authUser.username}</a>}
        <button className="theme-toggle" title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "☼" : "◐"}</button>
        <a className="outline-button" href="/">← Gallery</a>
      </div>
    </header>
    <main className="upload-screen-main" id="upload-main">
      <section className="upload-screen-intro"><p className="eyebrow">Contribute to Field Notes</p><h1>Bring a moment<br /><em>into focus.</em></h1><p>Choose your photographs, preview each one, and add the details visitors will see in the gallery.</p></section>
      {authError && <p className="upload-auth-error" role="status">{authError} You can still try signing in below.</p>}
      {authLoading ? <CatLoader label="Checking your account" /> : <UploadPage authenticated={Boolean(authUser)} csrfToken={csrfToken} onSignIn={() => setAuthMode("login")} />}
    </main>
    <footer className="site-footer"><div className="footer-bottom"><span>© 2026 FIELD NOTES</span><a href="/">Back to the gallery ↑</a></div></footer>
    {authMode && <AuthDialog initialMode={authMode} onClose={closeAuthDialog} onAuthenticated={onAuthenticated} />}
  </div>;
}
