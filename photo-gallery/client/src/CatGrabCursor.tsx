import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function CatGrabCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    const isGrabTarget = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest("[data-cat-grab]"));
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        cursor.classList.remove("is-visible");
        return;
      }
      cursor.style.transform = `translate3d(${event.clientX + 10}px, ${event.clientY + 8}px, 0)`;
      cursor.classList.toggle("is-visible", isGrabTarget(event.target));
    };
    const leaveTarget = (event: PointerEvent) => {
      if (!isGrabTarget(event.relatedTarget)) cursor.classList.remove("is-visible");
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerover", move);
    window.addEventListener("pointerout", leaveTarget);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", move);
      window.removeEventListener("pointerout", leaveTarget);
    };
  }, []);

  return createPortal(<div ref={cursorRef} className="cat-grab-cursor" aria-hidden="true">
    <svg viewBox="0 0 32 32" focusable="false">
      <g fill="currentColor" stroke="#24251e" strokeWidth="1.5" strokeLinejoin="round">
        <ellipse cx="6.5" cy="12" rx="3" ry="4" transform="rotate(-25 6.5 12)" />
        <ellipse cx="12.5" cy="7.5" rx="3" ry="4" />
        <ellipse cx="19.5" cy="7.5" rx="3" ry="4" />
        <ellipse cx="25.5" cy="12" rx="3" ry="4" transform="rotate(25 25.5 12)" />
        <path d="M16 14c-3.2 0-4.5 3-7 5.7-2.4 2.6-1.8 6.3 1.6 6.3 2 0 3.5-1.1 5.4-1.1s3.4 1.1 5.4 1.1c3.4 0 4-3.7 1.6-6.3-2.5-2.7-3.8-5.7-7-5.7Z" />
      </g>
    </svg>
    <span>grab this</span>
  </div>, document.body);
}
