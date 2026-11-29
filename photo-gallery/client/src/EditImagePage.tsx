import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { GalleryUser } from "./AuthDialog.js";
import { CatLoader } from "./CatLoader.js";

type Photo = { id: string; title: string };
type Crop = { left: number; top: number; width: number; height: number };
type EditState = { crop: Crop; rotation: 0 | 90 | 180 | 270; flipX: boolean; flipY: boolean };
type EditInfo = { id: string; currentVersion: number; width: number; height: number; currentEdit: EditState | null };
type CropHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
type CropGesture = { pointerId: number; action: "move" | CropHandle; startX: number; startY: number; startCrop: Crop; lastCrop: Crop; startState: EditState };

const minimumCropSize = 0.05;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function resizeCrop(start: Crop, action: CropGesture["action"], dx: number, dy: number): Crop {
  if (action === "move") return {
    ...start,
    left: clamp(start.left + dx, 0, 1 - start.width),
    top: clamp(start.top + dy, 0, 1 - start.height),
  };

  const next = { ...start };
  const right = start.left + start.width;
  const bottom = start.top + start.height;
  if (action.includes("w")) {
    next.left = clamp(start.left + dx, 0, right - minimumCropSize);
    next.width = right - next.left;
  }
  if (action.includes("e")) next.width = clamp(start.width + dx, minimumCropSize, 1 - start.left);
  if (action.includes("n")) {
    next.top = clamp(start.top + dy, 0, bottom - minimumCropSize);
    next.height = bottom - next.top;
  }
  if (action.includes("s")) next.height = clamp(start.height + dy, minimumCropSize, 1 - start.top);
  return next;
}

export function EditImagePage({ photoId }: { photoId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const cropGestureRef = useRef<CropGesture | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [info, setInfo] = useState<EditInfo | null>(null);
  const [csrf, setCsrf] = useState("");
  const [crop, setCrop] = useState<Crop>({ left: 0, top: 0, width: 1, height: 1 });
  const [rotation, setRotation] = useState<EditState["rotation"]>(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sourceReady, setSourceReady] = useState(false);
  const [sourceError, setSourceError] = useState("");
  const [history, setHistory] = useState<EditState[]>([]);
  const editStateRef = useRef<EditState>({ crop, rotation, flipX, flipY }); editStateRef.current = { crop, rotation, flipX, flipY };
  const infoRef = useRef<EditInfo | null>(null); infoRef.current = info;

  useEffect(() => {
    let cancelled = false;
    imageRef.current = null;
    setSourceReady(false);
    setSourceError("");
    setError("");
    setPhoto(null);
    setInfo(null);
    setHistory([]);
    setCrop({ left: 0, top: 0, width: 1, height: 1 });
    setRotation(0);
    setFlipX(false);
    setFlipY(false);
    Promise.all([fetch(`/api/photos/${photoId}`), fetch(`/api/photos/${photoId}/edit`), fetch("/api/auth/me")]).then(async ([p, i, u]) => {
      if (!p.ok || !i.ok || !u.ok) throw new Error("Sign in as the photo owner to edit this image.");
      const [photoData, infoData, userData] = await Promise.all([p.json() as Promise<Photo>, i.json() as Promise<EditInfo>, u.json() as Promise<{ user: GalleryUser | null; csrfToken?: string }>]);
      if (!userData.user) throw new Error("Sign in as the photo owner to edit this image.");
      if (cancelled) return;
      setPhoto(photoData);
      setInfo(infoData);
      if (infoData.currentEdit) {
        const saved = infoData.currentEdit;
        const width = Math.max(1, infoData.width);
        const height = Math.max(1, infoData.height);
        setCrop({ left: saved.crop.left / width, top: saved.crop.top / height, width: saved.crop.width / width, height: saved.crop.height / height });
        setRotation(saved.rotation);
        setFlipX(saved.flipX);
        setFlipY(saved.flipY);
      }
      setCsrf(userData.csrfToken ?? "");
    }).catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "The editor could not be opened."); });
    return () => { cancelled = true; };
  }, [photoId]);

  useEffect(() => { if (sourceReady) draw(); }, [sourceReady, info, crop, rotation, flipX, flipY]);

  function draw(next = editStateRef.current) {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    const dimensions = infoRef.current;
    if (!image || !canvas || !dimensions || !image.naturalWidth || !image.naturalHeight) return;
    const sx = Math.round(next.crop.left * dimensions.width);
    const sy = Math.round(next.crop.top * dimensions.height);
    const sw = Math.max(1, Math.round(next.crop.width * dimensions.width));
    const sh = Math.max(1, Math.round(next.crop.height * dimensions.height));
    const quarterTurn = next.rotation === 90 || next.rotation === 270;
    canvas.width = quarterTurn ? sh : sw;
    canvas.height = quarterTurn ? sw : sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(next.rotation * Math.PI / 180);
    ctx.scale(next.flipX ? -1 : 1, next.flipY ? -1 : 1);
    ctx.drawImage(image, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  }

  function change(update: Partial<EditState>) {
    const state = editStateRef.current;
    setHistory((entries) => [...entries.slice(-19), state]);
    const next = { ...state, ...update };
    if (update.crop) setCrop(update.crop);
    if (update.rotation !== undefined) setRotation(update.rotation);
    if (update.flipX !== undefined) setFlipX(update.flipX);
    if (update.flipY !== undefined) setFlipY(update.flipY);
    draw(next);
  }

  function startCropGesture(event: ReactPointerEvent<HTMLDivElement>) {
    if (busy || !(event.target instanceof Element)) return;
    const frame = event.target.closest(".editor-crop-frame");
    if (!frame) return;
    const handle = event.target.closest<HTMLElement>("[data-crop-handle]")?.dataset.cropHandle as CropHandle | undefined;
    const state = editStateRef.current;
    cropGestureRef.current = { pointerId: event.pointerId, action: handle ?? "move", startX: event.clientX, startY: event.clientY, startCrop: state.crop, lastCrop: state.crop, startState: state };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function moveCropGesture(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = cropGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const next = resizeCrop(gesture.startCrop, gesture.action, (event.clientX - gesture.startX) / bounds.width, (event.clientY - gesture.startY) / bounds.height);
    gesture.lastCrop = next;
    setCrop(next);
    draw({ ...gesture.startState, crop: next });
  }

  function finishCropGesture(event: ReactPointerEvent<HTMLDivElement>) {
    const gesture = cropGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    cropGestureRef.current = null;
    const changed = gesture.startCrop.left !== gesture.lastCrop.left || gesture.startCrop.top !== gesture.lastCrop.top || gesture.startCrop.width !== gesture.lastCrop.width || gesture.startCrop.height !== gesture.lastCrop.height;
    if (changed) setHistory((entries) => [...entries.slice(-19), gesture.startState]);
  }

  function moveCropWithKeys(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const step = 0.02;
    const next = { ...crop };
    if (event.shiftKey) {
      if (event.key === "ArrowRight") next.width = clamp(crop.width + step, minimumCropSize, 1 - crop.left);
      if (event.key === "ArrowLeft") next.width = clamp(crop.width - step, minimumCropSize, 1 - crop.left);
      if (event.key === "ArrowDown") next.height = clamp(crop.height + step, minimumCropSize, 1 - crop.top);
      if (event.key === "ArrowUp") next.height = clamp(crop.height - step, minimumCropSize, 1 - crop.top);
    } else {
      if (event.key === "ArrowRight") next.left = clamp(crop.left + step, 0, 1 - crop.width);
      if (event.key === "ArrowLeft") next.left = clamp(crop.left - step, 0, 1 - crop.width);
      if (event.key === "ArrowDown") next.top = clamp(crop.top + step, 0, 1 - crop.height);
      if (event.key === "ArrowUp") next.top = clamp(crop.top - step, 0, 1 - crop.height);
    }
    change({ crop: next });
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory((items) => items.slice(0, -1));
    setCrop(previous.crop);
    setRotation(previous.rotation);
    setFlipX(previous.flipX);
    setFlipY(previous.flipY);
    draw(previous);
  }

  function reset() { change({ crop: { left: 0, top: 0, width: 1, height: 1 }, rotation: 0, flipX: false, flipY: false }); }

  async function save(restore = false) {
    if (!info) return;
    setBusy(true);
    setError("");
    try {
      const url = `/api/photos/${photoId}/${restore ? "restore" : "edit"}`;
      const body = { crop: { left: Math.round(crop.left * info.width), top: Math.round(crop.top * info.height), width: Math.round(crop.width * info.width), height: Math.round(crop.height * info.height) }, rotation, flipX, flipY };
      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify(restore ? {} : body) });
      const result = await response.json() as { error?: { message?: string }; variants?: unknown[]; version?: number; restored?: boolean };
      if (!response.ok || (!restore && !result.variants) || (restore && !result.restored)) throw new Error(result.error?.message ?? "Could not save this edit.");
      setInfo((current) => current ? { ...current, currentVersion: result.version ?? current.currentVersion + 1, currentEdit: restore ? null : body } : current);
      if (restore) { setCrop({ left: 0, top: 0, width: 1, height: 1 }); setRotation(0); setFlipX(false); setFlipY(false); }
      setHistory([]);
      window.history.replaceState({}, "", `/photos/${photoId}/edit?saved=1`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save this edit."); }
    finally { setBusy(false); }
  }

  const cropChanged = crop.left !== 0 || crop.top !== 0 || crop.width !== 1 || crop.height !== 1 || rotation !== 0 || flipX || flipY;

  return <main className="image-editor-page">
    <header className="editor-header">
      <a href="/" className="outline-button">← Gallery</a>
      <div><p className="eyebrow">Version {info?.currentVersion ?? "—"}</p><h1>Edit Your Image</h1><p>{photo?.title}</p></div>
      <button className="solid-button" disabled={busy || !info || !cropChanged} onClick={() => void save()}>{busy ? "Saving…" : "Save changes"}</button>
    </header>
    {error && <p className="editor-error" role="alert">{error}</p>}
    <section className="editor-workspace">
      <div className="editor-canvas-wrap">
        {!info && !error && <CatLoader label="Preparing your editor" />}
        {!info && error && <div className="editor-unavailable"><p>The editor could not be prepared.</p><a className="outline-button" href="/">Back to the gallery</a></div>}
        {info && <>
          <section className="editor-crop-panel" aria-labelledby="crop-heading">
            <div className="editor-crop-heading"><h2 id="crop-heading">Crop frame</h2><p id="crop-instructions">Drag the frame to move it. Drag an edge or corner to resize. Focus the frame and use arrow keys; Shift + arrows resize.</p></div>
            <div className="editor-crop-stage">
              {!sourceReady && !sourceError && <CatLoader label="Opening the original photograph" />}
              {sourceError && <p className="editor-source-error" role="alert">{sourceError}</p>}
              <div className="editor-source-frame" style={{ visibility: sourceReady ? "visible" : "hidden" }} onPointerDown={startCropGesture} onPointerMove={moveCropGesture} onPointerUp={finishCropGesture} onPointerCancel={finishCropGesture}>
                <img src={`/api/photos/${photoId}/edit/source`} alt="Original photograph used to adjust the crop" width={info.width} height={info.height} draggable={false} onLoad={(event) => { imageRef.current = event.currentTarget; setSourceReady(true); }} onError={() => setSourceError("The private image preview failed to load. Refresh the page and try again.")} />
                {sourceReady && <div className="editor-crop-frame" role="group" aria-label="Crop selection" aria-describedby="crop-instructions" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight" tabIndex={0} onKeyDown={moveCropWithKeys} style={{ left: `${crop.left * 100}%`, top: `${crop.top * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}>
                  {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map((handle) => <span key={handle} data-crop-handle={handle} className={`crop-handle crop-handle-${handle}`} aria-hidden="true" />)}
                </div>}
              </div>
            </div>
          </section>
          {sourceReady && <section className="editor-live-preview" aria-label="Edited image preview"><p className="eyebrow">Live preview</p><canvas ref={canvasRef} aria-label="Preview of the cropped, rotated, and flipped photograph" /></section>}
        </>}
      </div>
      <aside className="editor-tools">
        <h2>Editing tools</h2><p>Each save is created from the private original.</p>
        <div className="editor-tool-group"><h3>Rotate</h3><div className="editor-button-row"><button className="outline-button" onClick={() => change({ rotation: ((rotation + 270) % 360) as EditState["rotation"] })}>↶ 90°</button><button className="outline-button" onClick={() => change({ rotation: ((rotation + 90) % 360) as EditState["rotation"] })}>↷ 90°</button></div></div>
        <div className="editor-button-row"><button className="outline-button" aria-pressed={flipX} onClick={() => change({ flipX: !flipX })}>Flip horizontal</button><button className="outline-button" aria-pressed={flipY} onClick={() => change({ flipY: !flipY })}>Flip vertical</button></div>
        <div className="editor-button-row"><button className="outline-button" disabled={!history.length} onClick={undo}>Undo</button><button className="outline-button" onClick={reset}>Reset edits</button></div>
        <button className="text-button" disabled={busy} onClick={() => { if (window.confirm("Restore the original display version? Your original file remains unchanged.")) void save(true); }}>Restore original</button>
        <small>Published variants are sanitized and do not retain EXIF or GPS data.</small>
      </aside>
    </section>
  </main>;
}
