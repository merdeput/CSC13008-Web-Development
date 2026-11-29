// Editorial browsing experience for the public wildlife collection.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AuthDialog, type GalleryUser } from "./AuthDialog.js";
import { CatGrabCursor } from "./CatGrabCursor.js";
import { ResponsiveImage } from "./ResponsiveImage.js";
import { ScrollStorySection } from "./ScrollStorySection.js";

type GalleryPhoto = { id: string; title: string; caption: string | null; altText: string | null; category: string | null; photographerCredit: string | null; locationName: string | null; locationContinent: string | null; locationRegion: string | null; locationCountry: string | null; competition: string | null; award: string | null; photoYear: number | null; speciesCommon: string | null; speciesLatin: string | null; story: string | null; createdAt: string; width: number; height: number; owner: { id: string; username: string; displayName: string | null; isSystem: boolean } | null; tags: Array<{ name: string; slug: string }>; variants: Array<{ width: number; height: number; url: string }> };
type Facets = { categories: string[]; tags: Array<{ name: string; slug: string; count: number }>; photographers: string[]; locations: Array<{ continent: string; region: string | null; country: string }>; years: number[]; competitions: string[]; awards: string[]; species: Array<{ common: string; latin: string | null }> };
const emptyFacets: Facets = { categories: [], tags: [], photographers: [], locations: [], years: [], competitions: [], awards: [], species: [] };
function formatRelativeAge(value: string, fallbackYear: number | null) {
  const elapsed = Date.now() - Date.parse(value);
  if (!Number.isFinite(elapsed)) return fallbackYear ? String(fallbackYear) : "";
  if (elapsed < 60_000) return "just now";

  const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 30) return relative.format(-days, "day");
  const months = Math.floor(days / 30);
  if (months < 12) return relative.format(-months, "month");
  return relative.format(-Math.floor(days / 365), "year");
}
const readParams = () => {
  const params = new URLSearchParams(window.location.search);
  if (params.has("photos")) {
    params.delete("photos");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }
  return params;
};

export function GalleryPage() {
  const [params, setParams] = useState(readParams);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [facets, setFacets] = useState<Facets>(emptyFacets);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loadedPage, setLoadedPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [pageTurn, setPageTurn] = useState<{ fromId: string; toId: string; direction: "next" | "previous" } | null>(null);
  const [lightboxOrigin, setLightboxOrigin] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("gallery-theme") ?? "dark");
  const [cookieVisible, setCookieVisible] = useState(() => !localStorage.getItem("gallery-cookie-choice"));
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const [authUser, setAuthUser] = useState<GalleryUser | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [authDialog, setAuthDialog] = useState<"login" | "register" | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deleteError, setDeleteError] = useState("");
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [facetSearch, setFacetSearch] = useState("");

  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const closeDrawerRef = useRef<HTMLButtonElement>(null);
  const gridSectionRef = useRef<HTMLElement>(null);
  const heroImageRef = useRef<HTMLDivElement>(null);
  const previousCardRectsRef = useRef<Map<string, DOMRect> | null>(null);
  const lightboxDialogRef = useRef<HTMLElement>(null);
  const lightboxFrameRef = useRef<number | null>(null);
  const lightboxHasEnteredRef = useRef(false);
  const moreRequestRef = useRef<AbortController | null>(null);
  const updateParams = useCallback((update: (draft: URLSearchParams) => void, replace = false) => {
    const next = new URLSearchParams(window.location.search);
    update(next);
    const query = next.toString();
    window.history[replace ? "replaceState" : "pushState"]({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    setParams(new URLSearchParams(next));
  }, []);
  useEffect(() => { const onPop = () => { setParams(readParams()); setSearch(readParams().get("q") ?? ""); }; window.addEventListener("popstate", onPop); return () => window.removeEventListener("popstate", onPop); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("gallery-theme", theme); }, [theme]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal }).then((response) => response.json() as Promise<{ user: GalleryUser | null; csrfToken?: string }>).then((result) => { setAuthUser(result.user); setCsrfToken(result.csrfToken ?? ""); }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  useEffect(() => { const controller = new AbortController(); fetch("/api/filters", { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<Facets> : Promise.reject()).then(setFacets).catch(() => undefined); return () => controller.abort(); }, []);
  const queryString = params.toString();
  useEffect(() => {
    const hero = heroImageRef.current;
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const offset = Math.max(-16, Math.min(16, (window.innerHeight - rect.top) * 0.025 - 12));
        hero.style.transform = `translate3d(0, ${offset}px, 0) scale(1.04)`;
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  useLayoutEffect(() => {
    const cards = gridSectionRef.current?.querySelectorAll<HTMLElement>(".photo-card[data-photo-id]");
    previousCardRectsRef.current = cards?.length
      ? new Map([...cards].map((card) => [card.dataset.photoId!, card.getBoundingClientRect()]))
      : null;
  }, [queryString]);
  useLayoutEffect(() => {
    const previous = previousCardRectsRef.current;
    if (loading || !previous || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = gridSectionRef.current?.querySelectorAll<HTMLElement>(".photo-card[data-photo-id]");
    cards?.forEach((card) => {
      const oldRect = previous.get(card.dataset.photoId ?? "");
      if (!oldRect) return;
      const nextRect = card.getBoundingClientRect();
      const dx = oldRect.left - nextRect.left;
      const dy = oldRect.top - nextRect.top;
      if (!dx && !dy) return;
      card.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.985)` },
        { transform: "translate(0, 0) scale(1)" },
      ], { duration: 360, easing: "ease-out" });
    });
    previousCardRectsRef.current = null;
  }, [photos, loading]);
  useLayoutEffect(() => {
    if (!lightbox) { lightboxHasEnteredRef.current = false; return; }
    if (lightboxHasEnteredRef.current) return;
    const dialog = lightboxDialogRef.current;
    if (!dialog) return;
    lightboxHasEnteredRef.current = true;
    dialog.classList.remove("lightbox-entered");
    lightboxFrameRef.current = requestAnimationFrame(() => dialog.classList.add("lightbox-entered"));
    return () => { if (lightboxFrameRef.current !== null) cancelAnimationFrame(lightboxFrameRef.current); };
  }, [lightbox]);
  useEffect(() => {
    if (!lightboxOrigin) return;
    const timer = window.setTimeout(() => setLightboxOrigin(null), 450);
    return () => window.clearTimeout(timer);
  }, [lightboxOrigin]);
  useEffect(() => {
    const controller = new AbortController(); moreRequestRef.current?.abort(); setLoading(true); setLoadingMore(false); setLoadMoreError(""); setError("");
    fetch(`/api/photos${queryString ? `?${queryString}` : ""}`, { signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error("The gallery could not be loaded. Please try again."); return response.json() as Promise<{ photos: GalleryPhoto[]; total: number; pages: number; page: number }>; }).then((result) => { setPhotos(result.photos); setTotal(result.total); setPages(Math.max(1, result.pages)); setLoadedPage(result.page); }).catch((reason: unknown) => { if (!(reason instanceof DOMException && reason.name === "AbortError")) setError(reason instanceof Error ? reason.message : "The gallery could not be loaded."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); moreRequestRef.current?.abort(); };
  }, [queryString, refreshKey]);
  useEffect(() => {
    const photoId = params.get("photo");
    if (photoId && photos.some((photo) => photo.id === photoId)) setLightbox(photoId);
  }, [params, photos]);
  const activeCount = [...params.keys()].filter((key) => key !== "page" && key !== "sort").length;
  const currentIndex = photos.findIndex((photo) => photo.id === lightbox);
  const current = currentIndex >= 0 ? photos[currentIndex] : null;
  const turningFrom = pageTurn ? photos.find((photo) => photo.id === pageTurn.fromId) ?? null : null;
  const turningTo = pageTurn ? photos.find((photo) => photo.id === pageTurn.toId) ?? null : null;
  function turnPhoto(direction: "next" | "previous") {
    if (!current || pageTurn) return;
    const target = photos[currentIndex + (direction === "next" ? 1 : -1)];
    if (target) setPageTurn({ fromId: current.id, toId: target.id, direction });
  }
  function finishPageTurn() {
    if (!pageTurn) return;
    setLightbox(pageTurn.toId);
    setPageTurn(null);
  }
  function closeLightbox() {
    setPageTurn(null);
    setLightbox(null);
  }
  function openLightbox(photoId: string, rect: DOMRect) {
    setPageTurn(null);
    setLightboxOrigin({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    setLightbox(photoId);
  }
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft" && currentIndex > 0) turnPhoto("previous");
      if (event.key === "ArrowRight" && currentIndex < photos.length - 1) turnPhoto("next");
      if (event.key === "Tab") { const items = [...document.querySelectorAll<HTMLElement>(".lightbox-dialog button:not(:disabled), .lightbox-dialog a")].filter((item) => !item.closest<HTMLElement>(".lightbox-spread")?.inert); const first = items[0]; const last = items[items.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }
    };
    document.addEventListener("keydown", onKey); document.body.classList.add("dialog-open"); lightboxCloseRef.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("dialog-open"); };
  }, [lightbox, currentIndex, photos, pageTurn]);
  useEffect(() => { if (!drawerOpen) return; const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setDrawerOpen(false); }; document.addEventListener("keydown", onKey); document.body.classList.add("dialog-open"); closeDrawerRef.current?.focus(); return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("dialog-open"); }; }, [drawerOpen]);
  function toggleParam(key: string, value: string) { updateParams((draft) => { const old = draft.getAll(key); draft.delete(key); if (!old.includes(value)) [...old, value].forEach((item) => draft.append(key, item)); draft.delete("page"); }); }
  function clearFilters() { setSearch(""); updateParams((draft) => { for (const key of [...draft.keys()]) draft.delete(key); }); }
  function setSearchQuery(value: string) { setSearch(value); updateParams((draft) => { draft.delete("q"); if (value.trim()) draft.set("q", value.trim()); draft.delete("page"); }, true); }
  async function loadMorePhotos() {
    if (loadingMore || loadedPage >= pages) return;
    const controller = new AbortController();
    moreRequestRef.current = controller;
    setLoadingMore(true); setLoadMoreError("");
    const nextParams = new URLSearchParams(queryString);
    nextParams.set("page", String(loadedPage + 1));
    try {
      const response = await fetch(`/api/photos?${nextParams}`, { signal: controller.signal });
      if (!response.ok) throw new Error("More photographs could not be loaded. Please try again.");
      const result = await response.json() as { photos: GalleryPhoto[]; page: number };
      setPhotos((existing) => [...existing, ...result.photos.filter((photo) => !existing.some((item) => item.id === photo.id))]);
      setLoadedPage(result.page);
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) setLoadMoreError(reason instanceof Error ? reason.message : "More photographs could not be loaded.");
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  }
  async function copyLink(link = window.location.href) { try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } }
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST", headers: { "x-csrf-token": csrfToken } });
    setAuthUser(null); setCsrfToken("");
  }
  async function deletePhoto() {
    if (!current || !window.confirm(`Delete “${current.title}” from the shared board?`)) return;
    setDeleteError("");
    try {
      const response = await fetch(`/api/photos/${current.id}`, { method: "DELETE", headers: { "x-csrf-token": csrfToken } });
      if (!response.ok) throw new Error("The photo could not be deleted. Refresh your session and try again.");
      setLightbox(null); setRefreshKey((key) => key + 1);
    } catch (reason) { setDeleteError(reason instanceof Error ? reason.message : "The photo could not be deleted."); }
  }

  function renderLightboxImage(photo: GalleryPhoto, index: number, extraClass = "") {
    return <div className={`lightbox-image${extraClass ? ` ${extraClass}` : ""}`} aria-hidden={Boolean(extraClass) || undefined} inert={Boolean(extraClass)} onTouchStart={(event) => { event.currentTarget.dataset.touchStartX = String(event.touches[0].clientX); }} onTouchEnd={(event) => { const delta = event.changedTouches[0].clientX - Number(event.currentTarget.dataset.touchStartX); if (Math.abs(delta) > 70) turnPhoto(delta < 0 ? "next" : "previous"); }}>
      <svg className="lightbox-left-doodle" viewBox="0 0 600 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M48 248C65 216 91 194 123 185C118 214 97 239 59 257M54 246C77 243 98 252 113 268M65 237C77 218 91 203 109 194M83 250C94 232 108 219 123 211" strokeWidth="3.2"/>
          <path d="M405 128L432 84L457 123L482 99L514 132M402 135C440 139 480 138 520 134M432 86C438 101 446 114 457 123M482 101C490 114 500 124 514 132" strokeWidth="3"/>
          <path className="lightbox-left-water" d="M309 790C348 776 382 781 416 798C449 815 483 814 520 797M314 817C352 803 386 809 418 824C451 840 483 839 516 823" strokeWidth="3.4"/>
          <path d="M74 641C89 622 98 600 99 576M96 602C82 596 74 585 74 572M98 591C112 583 119 572 118 559M82 626C69 620 63 610 63 599" strokeWidth="2.8"/>
        </g>
      </svg>
      <ResponsiveImage className="lightbox-photo-mount" variants={photo.variants} alt={photo.altText ?? photo.title} sizes="(max-width: 760px) 100vw, 50vw" loading="eager" />
      <time className="lightbox-page-date" dateTime={photo.createdAt}>{formatRelativeAge(photo.createdAt, photo.photoYear)}</time>
      <span className="lightbox-page-number">{String(index + 1).padStart(2, "0")}</span>
      <span className="lightbox-image-attribution"><span>image by</span><svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><ellipse cx="6.5" cy="12.5" rx="3" ry="4" transform="rotate(-25 6.5 12.5)"/><ellipse cx="12.5" cy="7.5" rx="3" ry="4"/><ellipse cx="19.5" cy="7.5" rx="3" ry="4"/><ellipse cx="25.5" cy="12.5" rx="3" ry="4" transform="rotate(25 25.5 12.5)"/><path d="M16 14c-3 0-4.5 3-7 5.5-2.5 2.6-2 6.5 1.5 6.5 2 0 3.6-1.2 5.5-1.2s3.5 1.2 5.5 1.2c3.5 0 4-3.9 1.5-6.5C20.5 17 19 14 16 14Z"/></svg><span>field notes</span></span>
    </div>;
  }

  function renderLightboxInfo(photo: GalleryPhoto, index: number, extraClass = "") {
    return <aside className={`lightbox-info${extraClass ? ` ${extraClass}` : ""}`} aria-hidden={Boolean(extraClass) || undefined} inert={Boolean(extraClass)}>
        <div className="lightbox-copy">
          <p className="eyebrow">{photo.category ?? "Wildlife"} · {photo.photoYear ?? new Date(photo.createdAt).getUTCFullYear()}</p>
          {photo.award && <span className="award-badge">{photo.award}</span>}
          <h2>{photo.title}</h2>
          <p className="lightbox-byline">{photo.photographerCredit ?? "Photographer uncredited"}{photo.owner && !photo.owner.isSystem && <> · <a href={`/u/${encodeURIComponent(photo.owner.username)}`}>@{photo.owner.username}</a></>}{photo.locationName && ` · ${photo.locationName}`}{photo.locationCountry && `, ${photo.locationCountry}`}</p>
          {(photo.speciesCommon || photo.speciesLatin) && <p className="species-line">{photo.speciesCommon}{photo.speciesLatin && <> <i>{photo.speciesLatin}</i></>}</p>}
          <p>{photo.caption ?? "A moment in the wild, preserved in light."}</p>
          {photo.story && <p className="story-copy">{photo.story}</p>}
          <div className="lightbox-tags">{photo.tags.map((tag) => <span key={tag.slug}>{tag.name}</span>)}</div>
          <div className="lightbox-actions"><button className="outline-button" onClick={() => void copyLink(`${window.location.origin}${window.location.pathname}?photo=${photo.id}`)}>{copied ? "Copied!" : "Copy link ↗"}</button>{authUser?.id === photo.owner?.id && <a className="outline-button" href={`/photos/${photo.id}/edit`}>Edit image</a>}{authUser?.id === photo.owner?.id && <button className="outline-button delete-photo-button" onClick={() => void deletePhoto()}>Delete photo</button>}<span>{index + 1} / {total}</span></div>
          {deleteError && photo.id === current?.id && <p className="auth-error" role="alert">{deleteError}</p>}
        </div>
        <svg className="lightbox-page-doodle lightbox-page-doodle-bottom" viewBox="0 0 90 52" fill="none" aria-hidden="true"><path d="M5 43c12-3 20-10 22-21 2-8-7-13-12-7-4 5 1 11 6 8M28 41c9-4 17-5 25-4M32 48c9 1 17 1 25-1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="68" cy="30" rx="4" ry="5" transform="rotate(-22 68 30)" fill="currentColor"/><ellipse cx="78" cy="25" rx="4" ry="5" fill="currentColor"/><ellipse cx="86" cy="31" rx="4" ry="5" transform="rotate(22 86 31)" fill="currentColor"/><path d="M78 33c-4 0-8 5-8 9 0 3 3 4 8 2 4 2 8 1 8-2 0-4-4-9-8-9Z" fill="currentColor"/></svg>
      </aside>;
  }

  function renderLightboxSpread(photo: GalleryPhoto, index: number, isUnder = false) {
    return <div className={`lightbox-spread${isUnder ? " lightbox-spread-under" : ""}`} aria-hidden={isUnder || undefined} inert={isUnder}>
      {renderLightboxImage(photo, index)}
      {renderLightboxInfo(photo, index)}
    </div>;
  }

  return <div className="gallery-app" id="top">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <CatGrabCursor />
    <header className="site-header"><div className="institution-bar"><a href="#top" className="brand-lockup"><span className="brand-mark"><svg viewBox="0 0 32 32" width="25" height="25" fill="currentColor" aria-hidden="true"><ellipse cx="6.5" cy="12.5" rx="3" ry="4" transform="rotate(-25 6.5 12.5)"/><ellipse cx="12.5" cy="7.5" rx="3" ry="4"/><ellipse cx="19.5" cy="7.5" rx="3" ry="4"/><ellipse cx="25.5" cy="12.5" rx="3" ry="4" transform="rotate(25 25.5 12.5)"/><path d="M16 14c-3 0-4.5 3-7 5.5-2.5 2.6-2 6.5 1.5 6.5 2 0 3.6-1.2 5.5-1.2s3.5 1.2 5.5 1.2c3.5 0 4-3.9 1.5-6.5C20.5 17 19 14 16 14Z"/></svg></span><span><strong>FIELD NOTES</strong><small>Wildlife Photography</small></span></a><div className="utility-links"><button className="theme-toggle" title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? "☼" : "◐"}</button></div></div><div className="main-nav-wrap"><button className="menu-toggle" aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen(!menuOpen)}><span></span><span></span><span></span><span className="sr-only">Menu</span></button><nav id="main-nav" className={menuOpen ? "main-nav is-open" : "main-nav"} aria-label="Main navigation"><a className="is-active" href="#main-content" aria-current="page">Explore the gallery</a><a href="/upload">Contribute</a></nav><div className="nav-account">{authUser ? <><a href={`/u/${encodeURIComponent(authUser.username)}`} className="account-link">@{authUser.username}</a><button className="text-button" onClick={() => void signOut()}>Sign out</button></> : <><button className="text-button" onClick={() => setAuthDialog("login")}>Sign in</button><button className="solid-button" onClick={() => setAuthDialog("register")}>Join</button></>}</div></div></header>
    <main id="main-content">
      <section className="gallery-intro" id="exhibition"><div ref={heroImageRef} className="cat-hero-image" role="img" aria-label="Black-footed cat resting in its habitat" /><div className="cat-hero-copy"><svg className="whiskers" viewBox="0 0 160 36" fill="none" aria-hidden="true"><path d="M2 3L68 15M2 18H66M2 33L68 21M158 3L92 15M158 18H94M158 33L92 21" stroke="currentColor" strokeWidth="1.5"/><path d="M75 16Q80 23 85 16" stroke="currentColor" strokeWidth="2"/></svg><h1>Explore the<br /><em>gallery</em></h1><p className="intro-copy">A celebration of the wild, seen differently. Every image is judged for its artistic composition, technical innovation and truthful interpretation of nature.</p></div><a className="hero-credit" href="https://commons.wikimedia.org/wiki/File:Blackfooted1.jpg">Black-footed cat / Zbyszko / CC BY-SA 3.0</a></section>
      {!loading && !error && activeCount === 0 && photos.length >= 10 && <ScrollStorySection photos={photos.slice(0, 10)} onPhotoOpen={openLightbox} />}
      <section className="gallery-controls" aria-label="Gallery controls"><button className="outline-button filter-trigger" onClick={() => setDrawerOpen(true)}>☷ &nbsp;Filters {activeCount > 0 && <b className="count-badge">{activeCount}</b>}</button><p className="result-count" aria-live="polite">{loading ? "Finding photographs…" : <><strong>{total.toLocaleString()}</strong> photographs</>}</p></section>
      <div className="quick-search"><span aria-hidden="true">⌕</span><label className="sr-only" htmlFor="gallery-search">Search photos</label><input id="gallery-search" value={search} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search species, place, photographer…" /></div>
      {activeCount > 0 && <div className="active-chips" aria-label="Active filters">{[...params.entries()].map(([key, value], index) => <button className="filter-chip" style={{ "--chip-index": index } as React.CSSProperties} key={`${key}-${value}-${index}`} onClick={() => toggleParam(key, value)}>{key === "tags" ? facets.tags.find((tag) => tag.slug === value)?.name ?? value : value}<span aria-hidden="true">×</span></button>)}<button className="clear-link" onClick={clearFilters}>Clear all</button></div>}
      <section ref={gridSectionRef} className="photo-grid-section" aria-label="Wildlife photographs">
        {error && <div className="gallery-error" role="alert"><p>{error}</p><button className="outline-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>}
        {!loading && !error && photos.length === 0 && <div className="empty-state"><span className="empty-orbit" aria-hidden="true">✳</span><p className="eyebrow">A quiet moment</p><h2>No photographs<br />match these filters.</h2><p>Try broadening your search, or clear your filters to explore the collection.</p><button className="solid-button" onClick={clearFilters}>Clear filters</button><a className="empty-upload-link" href="/upload">Add the first photograph →</a></div>}
        {!loading && !error && photos.length > 0 && <div className="photo-grid">{photos.map((photo, index) => <article data-photo-id={photo.id} className="photo-card" key={photo.id} ><button className="photo-open" data-cat-grab onClick={(event) => openLightbox(photo.id, event.currentTarget.getBoundingClientRect())} aria-label={`View details for ${photo.title}`}><ResponsiveImage variants={photo.variants} alt={photo.altText ?? photo.title} sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" loading={index < 4 ? "eager" : "lazy"} /> <span className="photo-hover"><span className="hover-plus">↗</span><span><strong>{photo.title}</strong><small>{photo.photographerCredit ?? "Photographer uncredited"}</small></span>{photo.award && <span className="photo-award">{photo.award}</span>}<span className="photo-category">{photo.category ?? "WILDLIFE"}</span></span></button><div className="card-caption"><span>{photo.category ?? "Wildlife"}</span>{photo.owner && !photo.owner.isSystem ? <a href={`/u/${encodeURIComponent(photo.owner.username)}`}>@{photo.owner.username}</a> : <span>Archive</span>}<span>{photo.photoYear ?? new Date(photo.createdAt).getUTCFullYear()}</span></div></article>)}</div>}
        {!loading && !error && photos.length > 0 && <div className="pagination"><span>Showing {photos.length} of {total} photographs</span>{loadMoreError && <span role="alert">{loadMoreError}</span>}{loadedPage < pages && <button className="outline-button" disabled={loadingMore} onClick={() => void loadMorePhotos()}>{loadingMore ? "Loading photographs…" : "Load more photographs"}</button>}</div>}
      </section>

    </main>
    <footer className="site-footer" id="footer"><div className="footer-top"><a href="#top" className="brand-lockup"><span className="brand-mark"><svg viewBox="0 0 32 32" width="25" height="25" fill="currentColor" aria-hidden="true"><ellipse cx="6.5" cy="12.5" rx="3" ry="4" transform="rotate(-25 6.5 12.5)"/><ellipse cx="12.5" cy="7.5" rx="3" ry="4"/><ellipse cx="19.5" cy="7.5" rx="3" ry="4"/><ellipse cx="25.5" cy="12.5" rx="3" ry="4" transform="rotate(25 25.5 12.5)"/><path d="M16 14c-3 0-4.5 3-7 5.5-2.5 2.6-2 6.5 1.5 6.5 2 0 3.6-1.2 5.5-1.2s3.5 1.2 5.5 1.2c3.5 0 4-3.9 1.5-6.5C20.5 17 19 14 16 14Z"/></svg></span><span><strong>FIELD NOTES</strong><small>Wildlife Photography</small></span></a><p>Made for the love of the living world.</p></div><div className="footer-bottom"><span>© 2026 FIELD NOTES · ALL RIGHTS RESERVED</span><span><button onClick={() => { setCookieVisible(true); setCookieSettingsOpen(true); }}>Cookie preferences</button></span><a href="#top">Back to top ↑</a></div></footer>
    {cookieVisible && <aside className="cookie-banner" aria-label="Cookie preferences"><span><strong>A note about cookies.</strong> We use essential cookies to make this gallery work.</span><button className="text-button" onClick={() => setCookieSettingsOpen(true)}>Manage my preferences</button><button className="solid-button" onClick={() => { localStorage.setItem("gallery-cookie-choice", "accepted"); setCookieVisible(false); }}>Yes, accept all</button></aside>}
    {cookieSettingsOpen && <div className="share-backdrop"><section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="cookie-heading"><button className="icon-button" aria-label="Close preferences" onClick={() => setCookieSettingsOpen(false)}>×</button><p className="eyebrow">Your privacy</p><h2 id="cookie-heading">Cookie preferences</h2><label className="cookie-option"><span><strong>Essential</strong><small>Needed for the gallery and saved preferences.</small></span><input type="checkbox" checked disabled aria-label="Essential cookies always active" /></label><label className="cookie-option"><span><strong>Analytics</strong><small>Help us understand which collections visitors enjoy.</small></span><input type="checkbox" checked={analyticsAllowed} onChange={(event) => setAnalyticsAllowed(event.target.checked)} /></label><button className="solid-button" onClick={() => { localStorage.setItem("gallery-cookie-choice", analyticsAllowed ? "analytics" : "essential"); setCookieVisible(false); setCookieSettingsOpen(false); }}>Save my preferences</button></section></div>}
    {drawerOpen && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDrawerOpen(false); }}><aside className="filter-drawer" role="dialog" aria-modal="true" aria-labelledby="filter-heading"><header><div><p className="eyebrow">Refine the collection</p><h2 id="filter-heading">Filters</h2></div><button ref={closeDrawerRef} className="icon-button" aria-label="Close filters" onClick={() => setDrawerOpen(false)}>×</button></header><div className="drawer-content">
      <details open><summary>Dates <span>{facets.years.length || 1}</span></summary><div className="filter-options">{(facets.years.length ? facets.years : [new Date().getFullYear()]).map((year, index) => <label key={year}><input type="checkbox" checked={params.getAll("year").includes(String(year))} onChange={() => toggleParam("year", String(year))} /><span>{index === 0 ? `Current · ${year}` : year}</span></label>)}</div></details>
      <details open><summary>Categories <span>{facets.categories.length}</span></summary><div className="filter-options">{(facets.categories.length ? facets.categories : ["Animal Portraits", "Animals in their Environment", "Behaviour: Birds", "Behaviour: Mammals", "Behaviour: Amphibians & Reptiles", "Behaviour: Invertebrates", "Natural Artistry", "Oceans", "Photojournalism", "Plants and Fungi", "Under Water", "Urban Wildlife", "Wetlands", "People’s Choice", "10 and under", "11–14", "15–17"]).map((category) => <label key={category}><input type="checkbox" checked={params.getAll("category").includes(category)} onChange={() => toggleParam("category", category)} /><span>{category}</span></label>)}</div></details>
      <details><summary>Competition <span>{facets.competitions.length}</span></summary><div className="filter-options">{(facets.competitions.length ? facets.competitions : ["Adult", "Young"]).map((item) => <label key={item}><input type="checkbox" checked={params.getAll("competition").includes(item)} onChange={() => toggleParam("competition", item)} /><span>{item}</span></label>)}</div></details>
      <details><summary>Awards <span>{facets.awards.length}</span></summary><div className="filter-options">{(facets.awards.length ? facets.awards : ["Overall winner", "Young overall winner", "Category Winner", "Category Highly Commended", "Runner Up", "Impact Award Winner"]).map((item) => <label key={item}><input type="checkbox" checked={params.getAll("award").includes(item)} onChange={() => toggleParam("award", item)} /><span>{item}</span></label>)}</div></details>
      <details><summary>Locations <span>{facets.locations.length}</span></summary>{[...new Set(facets.locations.map((location) => location.continent))].sort().map((continent) => <details className="location-tree" key={continent}><summary>{continent}</summary><div className="filter-options"><label><input type="checkbox" checked={params.getAll("continent").includes(continent)} onChange={() => toggleParam("continent", continent)} /><span>All {continent}</span></label>{[...new Set(facets.locations.filter((location) => location.continent === continent).map((location) => location.region).filter((region): region is string => Boolean(region)))].sort().map((region) => <details className="location-tree" key={region}><summary>{region}</summary><div className="filter-options"><label><input type="checkbox" checked={params.getAll("region").includes(region)} onChange={() => toggleParam("region", region)} /><span>All {region}</span></label>{facets.locations.filter((location) => location.region === region).map((location) => <label key={location.country}><input type="checkbox" checked={params.getAll("country").includes(location.country)} onChange={() => toggleParam("country", location.country)} /><span>{location.country}</span></label>)}</div></details>)}</div></details>)}</details>
      <details><summary>Species <span>{facets.species.length + facets.tags.length}</span></summary><label className="drawer-search"><span className="sr-only">Search species and tags</span><input placeholder="Search species and tags" value={facetSearch} onChange={(event) => setFacetSearch(event.target.value)} /></label><div className="filter-options">{facets.species.filter((species) => `${species.common} ${species.latin ?? ""}`.toLowerCase().includes(facetSearch.toLowerCase())).map((species) => <label key={`${species.common}-${species.latin}`}><input type="checkbox" checked={params.getAll("species").includes(species.common)} onChange={() => toggleParam("species", species.common)} /><span>{species.common}<small><i>{species.latin}</i></small></span></label>)}{facets.tags.filter((tag) => tag.name.toLowerCase().includes(facetSearch.toLowerCase())).map((tag) => <label key={tag.slug}><input type="checkbox" checked={params.getAll("tags").includes(tag.slug)} onChange={() => toggleParam("tags", tag.slug)} /><span>{tag.name}<small>{tag.count}</small></span></label>)}</div></details>
      <details><summary>Photographers <span>{facets.photographers.length}</span></summary><label className="drawer-search"><span className="sr-only">Search photographers</span><input placeholder="Search photographers" value={facetSearch} onChange={(event) => setFacetSearch(event.target.value)} /></label><div className="filter-options">{facets.photographers.filter((name) => name.toLowerCase().includes(facetSearch.toLowerCase())).map((name) => <label key={name}><input type="checkbox" checked={params.getAll("photographer").includes(name)} onChange={() => toggleParam("photographer", name)} /><span>{name}</span></label>)}</div></details>
      </div><footer><button className="text-button" onClick={clearFilters}>Clear all</button><button className="solid-button" onClick={() => setDrawerOpen(false)}>Show {total} results</button></footer></aside></div>}
    {current && <div className="lightbox-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeLightbox(); }}>
      <section ref={lightboxDialogRef} className="lightbox-dialog" style={lightboxOrigin ? ({ "--origin-x": String(lightboxOrigin.x + lightboxOrigin.width / 2 - window.innerWidth / 2) + "px", "--origin-y": String(lightboxOrigin.y + lightboxOrigin.height / 2 - window.innerHeight / 2) + "px", "--origin-scale": String(Math.max(0.12, Math.min(1, lightboxOrigin.width / Math.min(1180, window.innerWidth - 48)))) } as React.CSSProperties) : undefined} role="dialog" aria-modal="true" aria-label={"Photo " + (currentIndex + 1) + " of " + photos.length + ": " + current.title}>

        <button ref={lightboxCloseRef} className="lightbox-close" aria-label="Close photo details" onClick={closeLightbox}><svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M10 10c8 5 10 10 14 14 5 5 8 11 15 14M37 10c-7 5-10 10-14 14-5 5-8 10-15 14M6 7c5-3 9-1 12 4M30 37c4 5 9 5 13 1" /></svg></button>
        <div className="lightbox-book" aria-live="polite">
          <svg className="lightbox-book-doodles" viewBox="0 0 1200 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <g className="lightbox-scene-stroke" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1016 22c19-13 36-13 53-3M1027 13c7 2 14 5 20 10" strokeWidth="2.8"/>
              <path d="M1194 174c-8 10-9 24-5 39 4-4 7-14 8-31M1194 188c-4 9-6 18-6 26" strokeWidth="2.8"/>
              <path d="M1058 14c2-5 6-7 11-7M1052 19c5-1 9 0 13 3" strokeWidth="1.8"/>
            </g>
          </svg>
          {pageTurn && turningFrom && turningTo
            ? <>
              {renderLightboxSpread(turningTo, currentIndex + (pageTurn.direction === "next" ? 1 : -1), true)}
              {pageTurn.direction === "next" ? <>
                {renderLightboxImage(turningFrom, currentIndex, "lightbox-kept-photo lightbox-kept-page")}
                <div className="lightbox-page-turn lightbox-page-turn-next" inert aria-hidden="true" onAnimationEnd={(event) => { if (event.currentTarget === event.target) finishPageTurn(); }}>
                  <div className="lightbox-page-face lightbox-page-face-front">{renderLightboxInfo(turningFrom, currentIndex)}</div>
                  <div className="lightbox-page-face lightbox-page-face-back">{renderLightboxImage(turningTo, currentIndex + 1, "lightbox-turn-photo")}</div>
                </div>
              </> : <>
                {renderLightboxInfo(turningFrom, currentIndex, "lightbox-kept-info lightbox-kept-page")}
                <div className="lightbox-page-turn lightbox-page-turn-previous" inert aria-hidden="true" onAnimationEnd={(event) => { if (event.currentTarget === event.target) finishPageTurn(); }}>
                  <div className="lightbox-page-face lightbox-page-face-front">{renderLightboxImage(turningFrom, currentIndex, "lightbox-turn-photo")}</div>
                  <div className="lightbox-page-face lightbox-page-face-back">{renderLightboxInfo(turningTo, currentIndex - 1)}</div>
                </div>
              </>}
            </>
            : renderLightboxSpread(current, currentIndex)}
        </div>
        <button className="lightbox-prev" aria-label="Previous photo" disabled={currentIndex <= 0 || Boolean(pageTurn)} onClick={() => turnPhoto("previous")}><svg viewBox="0 0 80 48" aria-hidden="true" focusable="false"><path d="M68 24c-15-4-29 5-50 0M31 12c-4 5-8 9-14 12 6 4 10 8 14 13M60 30c-5 5-10 9-17 10M54 34c1-5 4-9 8-12" /></svg></button>
        <button className="lightbox-next" aria-label="Next photo" disabled={currentIndex >= photos.length - 1 || Boolean(pageTurn)} onClick={() => turnPhoto("next")}><svg viewBox="0 0 80 48" aria-hidden="true" focusable="false"><path d="M12 24c15-4 29 5 50 0M49 12c4 5 8 9 14 12-6 4-10 8-14 13M20 30c5 5 10 9 17 10M26 34c-1-5-4-9-8-12" /></svg></button>
      </section>
    </div>}
    {authDialog && <AuthDialog initialMode={authDialog} onClose={() => setAuthDialog(null)} onAuthenticated={(user, token) => { setAuthUser(user); setCsrfToken(token); setAuthDialog(null); }} />}
  </div>;
}
