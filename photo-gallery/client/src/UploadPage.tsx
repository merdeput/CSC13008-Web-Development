import { useEffect, useRef, useState, type FormEvent } from "react";

type PhotoDraft = {
  file: File;
  previewUrl: string;
  title: string;
  altText: string;
  caption: string;
  category: string;
  tags: string;
  photographerCredit: string;
  locationName: string;
  locationContinent: string;
  locationRegion: string;
  locationCountry: string;
  competition: string;
  award: string;
  photoYear: string;
  speciesCommon: string;
  speciesLatin: string;
  story: string;
};

type EditableField = Exclude<keyof PhotoDraft, "file" | "previewUrl">;
type UploadOutcome = {
  fileIndex: number;
  originalName: string;
  status: "succeeded" | "failed";
  error?: { code: string; message: string };
  photo?: { id: string; title?: string; variants?: Array<{ width: number; url: string }> };
};

const emptyDraft = (file: File, previewUrl: string): PhotoDraft => ({
  file, previewUrl, title: "", altText: "", caption: "", category: "", tags: "", photographerCredit: "",
  locationName: "", locationContinent: "", locationRegion: "", locationCountry: "", competition: "", award: "",
  photoYear: "", speciesCommon: "", speciesLatin: "", story: "",
});

function createPreviewUrl(file: File) {
  try { return URL.createObjectURL(file); } catch { return ""; }
}

export function UploadPage({ csrfToken, authenticated, onSignIn }: { csrfToken?: string; authenticated?: boolean; onSignIn?: () => void } = {}) {
  const [drafts, setDrafts] = useState<PhotoDraft[]>([]);
  const [outcomes, setOutcomes] = useState<UploadOutcome[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => () => {
    if (typeof URL.revokeObjectURL === "function") previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function selectFiles(files: FileList | null) {
    if (typeof URL.revokeObjectURL === "function") previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
    const chosen = Array.from(files ?? []);
    setOutcomes([]);
    if (chosen.length > 5) {
      setDrafts([]);
      setError("Choose no more than five photos per batch.");
      return;
    }
    setError("");
    const nextDrafts = chosen.map((file) => emptyDraft(file, createPreviewUrl(file)));
    previewUrlsRef.current = nextDrafts.map((draft) => draft.previewUrl).filter(Boolean);
    setDrafts(nextDrafts);
  }

  function updateDraft(index: number, field: EditableField, value: string | boolean) {
    setDrafts((current) => current.map((draft, item) => item === index ? { ...draft, [field]: value } : draft));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setOutcomes([]);
    if (drafts.length === 0 || drafts.length > 5) {
      setError("Choose between one and five photos.");
      return;
    }
    const body = new FormData();
    drafts.forEach(({ file }) => body.append("files", file, file.name));
    body.append("metadata", JSON.stringify(drafts.map((draft) => ({
      title: draft.title,
      altText: draft.altText,
      caption: draft.caption,
      category: draft.category,
      tags: draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      photographerCredit: draft.photographerCredit,
      locationName: draft.locationName,
      locationContinent: draft.locationContinent,
      locationRegion: draft.locationRegion,
      locationCountry: draft.locationCountry,
      competition: draft.competition,
      award: draft.award,
      photoYear: draft.photoYear.trim() ? Number(draft.photoYear) : undefined,
      speciesCommon: draft.speciesCommon,
      speciesLatin: draft.speciesLatin,
      story: draft.story,
    }))));
    setBusy(true);
    try {
      const response = await fetch("/api/photos/batch", { method: "POST", body, headers: csrfToken ? { "x-csrf-token": csrfToken } : undefined });
      const payload = await response.json() as { error?: { message?: string }; results?: UploadOutcome[] };
      if (payload.results) setOutcomes(payload.results);
      else setError(payload.error?.message ?? "The upload request failed. Please try again.");
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="upload-panel" aria-labelledby="upload-heading">
    <div className="upload-heading-row">
      <div><p className="eyebrow">Contribute</p><h2 id="upload-heading">Add wildlife photos</h2></div>
      <span className="batch-limit">1–5 photos per batch</span>
    </div>
    {authenticated === false ? <div className="upload-sign-in"><p>Sign in to add photographs to the shared board.</p><button className="submit-button" type="button" onClick={onSignIn}>Sign in to contribute</button></div> : <>
      <label className="file-picker"><span>Choose JPEG or PNG files</span><input aria-label="Choose photos" type="file" accept="image/jpeg,image/png" multiple onChange={(event) => selectFiles(event.currentTarget.files)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <form onSubmit={submit}>
        {drafts.map((draft, index) => <fieldset className="photo-draft" key={`${draft.file.name}-${index}`}>
          <legend>Photograph {index + 1} of {drafts.length}</legend>
          <div className="upload-photo-preview">
            {draft.previewUrl ? <img src={draft.previewUrl} alt={draft.altText || `Preview of ${draft.file.name}`} /> : <div className="upload-preview-placeholder">Image preview unavailable</div>}
            <div><strong>{draft.file.name}</strong><span>{(draft.file.size / 1024 / 1024).toFixed(1)} MB</span></div>
          </div>
          <div className="upload-metadata-group"><h3>Photo details</h3><div className="field-grid">
            <label>Title<input required maxLength={180} value={draft.title} onChange={(event) => updateDraft(index, "title", event.target.value)} /></label>
            <label>Category<input maxLength={80} value={draft.category} onChange={(event) => updateDraft(index, "category", event.target.value)} /></label>
            <label className="wide-field">Alt text<input maxLength={240} value={draft.altText} onChange={(event) => updateDraft(index, "altText", event.target.value)} placeholder="Describe the image for screen reader users" /></label>
            <label>Photographer credit<input maxLength={120} value={draft.photographerCredit} onChange={(event) => updateDraft(index, "photographerCredit", event.target.value)} /></label>
            <label>Photo year<input type="number" min="1900" max={new Date().getUTCFullYear() + 1} step="1" value={draft.photoYear} onChange={(event) => updateDraft(index, "photoYear", event.target.value)} /></label>
            <label className="wide-field">Tags, separated by commas<input value={draft.tags} onChange={(event) => updateDraft(index, "tags", event.target.value)} placeholder="e.g. birds, wetlands, dawn" /></label>
            <label className="wide-field">Caption<textarea rows={2} maxLength={1000} value={draft.caption} onChange={(event) => updateDraft(index, "caption", event.target.value)} /></label>
            <label className="wide-field">Story / description<textarea rows={3} maxLength={4000} value={draft.story} onChange={(event) => updateDraft(index, "story", event.target.value)} /></label>
          </div></div>
          <details className="upload-metadata-group upload-metadata-disclosure"><summary>Place and species</summary><div className="field-grid">
            <label className="wide-field">Location name<input maxLength={160} value={draft.locationName} onChange={(event) => updateDraft(index, "locationName", event.target.value)} /></label>
            <label>Continent<input maxLength={80} value={draft.locationContinent} onChange={(event) => updateDraft(index, "locationContinent", event.target.value)} /></label>
            <label>Region<input maxLength={120} value={draft.locationRegion} onChange={(event) => updateDraft(index, "locationRegion", event.target.value)} /></label>
            <label className="wide-field">Country<input maxLength={100} value={draft.locationCountry} onChange={(event) => updateDraft(index, "locationCountry", event.target.value)} /></label>
            <label>Common species name<input maxLength={160} value={draft.speciesCommon} onChange={(event) => updateDraft(index, "speciesCommon", event.target.value)} /></label>
            <label>Scientific species name<input maxLength={180} value={draft.speciesLatin} onChange={(event) => updateDraft(index, "speciesLatin", event.target.value)} /></label>
          </div></details>
          <details className="upload-metadata-group upload-metadata-disclosure"><summary>Awards</summary><div className="field-grid">
            <label>Competition<input maxLength={160} value={draft.competition} onChange={(event) => updateDraft(index, "competition", event.target.value)} /></label>
            <label>Award<input maxLength={160} value={draft.award} onChange={(event) => updateDraft(index, "award", event.target.value)} /></label>
          </div></details>
        </fieldset>)}
        {drafts.length > 0 && <button className="submit-button" type="submit" disabled={busy}>{busy ? "Uploading…" : `Upload ${drafts.length} ${drafts.length === 1 ? "photo" : "photos"}`}</button>}
      </form>
      {outcomes.length > 0 && <div className="upload-results" aria-live="polite" aria-labelledby="results-heading">
        <h3 id="results-heading">Upload results</h3>
        <ul>{outcomes.map((outcome) => <li key={outcome.fileIndex}><strong>{outcome.originalName}</strong>: {outcome.status === "succeeded" ? <>Uploaded successfully. {outcome.photo?.id && <a href={`/?photo=${encodeURIComponent(outcome.photo.id)}`}>View photograph</a>}</> : outcome.error?.message ?? "Upload failed."}</li>)}</ul>
      </div>}
      <p className="upload-note">Add the details you would like visitors to see beside your photograph. Title is required.</p>
    </>}
  </section>;
}
