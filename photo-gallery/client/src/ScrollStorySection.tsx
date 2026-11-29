import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ResponsiveImage } from "./ResponsiveImage.js";

type StoryPhoto = {
  id: string;
  title: string;
  caption: string | null;
  altText: string | null;
  category: string | null;
  locationName: string | null;
  locationCountry: string | null;
  photoYear: number | null;
  speciesCommon: string | null;
  speciesLatin: string | null;
  story: string | null;
  createdAt: string;
  variants: Array<{ width: number; height: number; url: string }>;
};

export function ScrollStorySection({ photos, onPhotoOpen }: { photos: StoryPhoto[]; onPhotoOpen: (photoId: string, bounds: DOMRect) => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const backdropUrl = photos[0]?.variants[0]?.url;
  const activePhoto = photos[activeIndex] ?? photos[0];

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!section || !viewport || !track || !photos.length) return;

    let frame = 0;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePosition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const reducedMotion = motionPreference.matches;
        const maxHorizontalTravel = Math.max(0, track.scrollWidth - viewport.clientWidth);
        if (reducedMotion) {
          track.style.removeProperty("transform");
        } else {
          const verticalTravel = Math.max(1, section.offsetHeight - window.innerHeight);
          const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / verticalTravel));
          track.style.transform = `translate3d(${-maxHorizontalTravel * progress}px, 0, 0)`;
        }

        const viewportRect = viewport.getBoundingClientRect();
        const viewportCenter = viewportRect.left + viewport.clientWidth / 2;
        const curveAmplitude = window.innerWidth <= 800 ? 30 : 66;
        let nearestIndex = 0;
        let nearestDistance = Number.POSITIVE_INFINITY;
        Array.from(track.children).forEach((child, index) => {
          const card = child as HTMLElement;
          const cardRect = card.getBoundingClientRect();
          const cardCenter = cardRect.left + cardRect.width / 2;
          const distance = Math.abs(cardCenter - viewportCenter);
          const proximity = reducedMotion ? 1 : Math.max(0, 1 - distance / (viewport.clientWidth * .62));
          const focus = proximity * proximity * (3 - 2 * proximity);
          const horizontalOffset = (cardCenter - viewportCenter) / Math.max(1, viewport.clientWidth / 2);
          const pathPosition = Math.max(-1, Math.min(1, horizontalOffset));
          const curveY = reducedMotion ? 0 : -pathPosition * curveAmplitude + Math.sin(pathPosition * Math.PI / 2) * curveAmplitude * .18;
          card.style.setProperty("--focus-scale", String(.78 + focus * .3));
          card.style.setProperty("--focus-opacity", String(.4 + focus * .6));
          card.style.setProperty("--curve-y", `${curveY.toFixed(1)}px`);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestIndex = index;
          }
        });
        setActiveIndex((current) => current === nearestIndex ? current : nearestIndex);
      });
    };
    const measure = () => {
      if (motionPreference.matches) {
        section.style.removeProperty("height");
      } else {
        const maxHorizontalTravel = Math.max(0, track.scrollWidth - viewport.clientWidth);
        section.style.height = `${window.innerHeight + maxHorizontalTravel}px`;
      }
      updatePosition();
    };

    measure();
    window.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", measure);
    viewport.addEventListener("scroll", updatePosition, { passive: true });
    motionPreference.addEventListener("change", measure);
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    resizeObserver?.observe(viewport);
    resizeObserver?.observe(track);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", updatePosition);
      motionPreference.removeEventListener("change", measure);
      resizeObserver?.disconnect();
    };
  }, [photos.length]);

  function jumpToPhoto(index: number) {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!section || !viewport || !track || !card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      viewport.scrollTo({ left: card.offsetLeft + card.clientWidth / 2 - viewport.clientWidth / 2, behavior: "auto" });
      return;
    }
    const maxHorizontalTravel = Math.max(0, track.scrollWidth - viewport.clientWidth);
    const horizontalTarget = Math.min(maxHorizontalTravel, Math.max(0, card.offsetLeft + card.clientWidth / 2 - viewport.clientWidth / 2));
    const sectionTop = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: sectionTop + horizontalTarget, behavior: "smooth" });
  }

  function tiltPhoto(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const horizontal = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const vertical = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    event.currentTarget.style.setProperty("--tilt-x", `${((.5 - vertical) * 7).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${((horizontal - .5) * 8).toFixed(2)}deg`);
  }

  function resetPhotoTilt(event: ReactPointerEvent<HTMLElement>) {
    event.currentTarget.style.setProperty("--tilt-x", "0deg");
    event.currentTarget.style.setProperty("--tilt-y", "0deg");
  }

  if (!activePhoto) return null;

  const animalName = activePhoto.speciesCommon || activePhoto.title;
  const animalDetails = activePhoto.caption || activePhoto.story || activePhoto.altText || "A wildlife observation, preserved in the field.";
  const location = activePhoto.locationName || activePhoto.locationCountry || activePhoto.category || "Wildlife";
  const year = activePhoto.photoYear ?? new Date(activePhoto.createdAt).getUTCFullYear();

  return <section ref={sectionRef} className="scroll-story" aria-label="Featured wildlife photographs">
    <div className="scroll-story-sticky">
      {backdropUrl && <div className="scroll-story-backdrop" aria-hidden="true" style={{ backgroundImage: `url("${backdropUrl}")` }} />}
      <div className="scroll-story-heading">
        <div className="scroll-story-detail" key={activePhoto.id} aria-live="polite" aria-atomic="true">
          <p className="eyebrow">Field notes · {String(activeIndex + 1).padStart(2, "0")}</p>
          <h2>{animalName}</h2>
          {activePhoto.speciesLatin && <p className="scroll-story-latin">{activePhoto.speciesLatin}</p>}
          <p className="scroll-story-copy">{animalDetails}</p>
          <p className="scroll-story-meta"><span>{location}</span><span>{year}</span></p>
        </div>
        <div className="scroll-story-position" aria-label={`Photograph ${activeIndex + 1} of ${photos.length}`}><strong>{String(activeIndex + 1).padStart(2, "0")}</strong><span> / {String(photos.length).padStart(2, "0")}</span></div>
      </div>
      <div ref={viewportRef} className="scroll-story-viewport">
        <div ref={trackRef} className="scroll-story-track">
          {photos.map((photo, index) => <article className={`scroll-gallery-card ${activeIndex === index ? "is-active" : ""}`} data-cat-grab key={photo.id} role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`View details for ${photo.speciesCommon ?? photo.title}`} onClick={(event) => onPhotoOpen(photo.id, event.currentTarget.getBoundingClientRect())} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPhotoOpen(photo.id, event.currentTarget.getBoundingClientRect()); } }} onPointerMove={tiltPhoto} onPointerLeave={resetPhotoTilt} onPointerCancel={resetPhotoTilt}>
            <div className="scroll-gallery-tilt">
              <ResponsiveImage variants={photo.variants} alt={photo.altText ?? photo.speciesCommon ?? photo.title} sizes="(max-width: 800px) 70vw, 40vw" loading={index < 3 ? "eager" : "lazy"} />
              <div className="scroll-gallery-doodle" aria-hidden="true">
                <svg viewBox="0 0 1000 700" preserveAspectRatio="none">
                  <path className="doodle-stroke doodle-outline" pathLength={1} d="M 55 112 C 51 78, 53 48, 55 38 C 112 34, 185 38, 252 37 C 267 37, 275 18, 286 8 C 299 23, 306 37, 323 37 C 350 38, 375 36, 394 37 C 411 37, 419 18, 431 11 C 444 25, 451 37, 468 37 C 612 35, 815 39, 944 37 C 951 37, 953 45, 949 70 C 946 165, 952 255, 947 340 C 945 423, 951 510, 947 594 C 949 629, 951 652, 945 662 C 872 666, 748 662, 570 662 C 430 662, 280 666, 119 662 C 83 664, 62 662, 55 662 C 52 630, 54 600, 55 594 C 52 513, 56 493, 55 424 C 53 341, 57 261, 55 188 C 54 156, 52 130, 55 112 Z" />
                  <path className="doodle-stroke doodle-ears" pathLength={1} d="M 265 37 C 274 29, 280 20, 286 14 C 292 23, 297 31, 306 37 M 410 37 C 420 28, 425 20, 431 16 C 437 24, 442 32, 451 38" />
                  <path className="doodle-stroke doodle-whiskers" pathLength={1} d="M 57 307 C 39 299, 22 288, 5 281 M 57 345 C 38 351, 20 362, 4 371 M 943 307 C 961 299, 978 288, 995 281 M 943 345 C 962 351, 980 362, 996 371" />
                  <path className="doodle-stroke doodle-tail" pathLength={1} d="M 945 500 C 968 477, 991 450, 987 428 C 983 405, 956 405, 951 422 C 946 437, 959 448, 972 442 C 984 437, 981 423, 971 420 M 945 500 C 951 506, 957 512, 966 516" />
                </svg>
              </div>
            </div>
          </article>)}
        </div>
      </div>
      <nav className="scroll-story-progress" aria-label="Jump to a photograph">
        {photos.map((photo, index) => <button key={photo.id} type="button" aria-label={`Go to ${photo.speciesCommon ?? photo.title}`} aria-pressed={activeIndex === index} className={activeIndex === index ? "is-active" : ""} onClick={() => jumpToPhoto(index)}><span /></button>)}
      </nav>
    </div>
  </section>;
}
