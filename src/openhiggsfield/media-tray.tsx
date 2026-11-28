"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import type { MediaItem, MediaRole, ModelEntry } from "@/generation/catalog";
import { useImageMedia, useVideoMedia } from "@/generation/stores/media";
import { uploadMedia } from "@/generation/upload";

import { ROLE_ACCEPT, ROLE_LABELS, ROLE_TAGS, rolesOf } from "./data";
import { AudioIcon, CloseIcon, VideoIcon } from "./icons";
import { kindOfFile, loadUploads, mergeUploads, rememberUpload, saveUploads, type UploadRecord } from "./uploads";

function useMedia(model: ModelEntry) {
  const imageMedia = useImageMedia();
  const videoMedia = useVideoMedia();
  return model.surface === "image" ? imageMedia : videoMedia;
}

export interface MediaTray {
  roles: MediaRole[];
  /** The current surface's attachments, so the picker can derive its own caps
      from the same list the strip below renders. */
  items: MediaItem[];
  /** Every file this browser has sent to Blob, newest first. */
  uploads: UploadRecord[];
  /** The URL of the last file uploaded from the picker. It goes onto the shelf
      and into the panel's selection, not onto the plane — the panel stages the
      whole set and one press applies it. */
  staged: string | null;
  uploading: boolean;
  allFull: boolean;
  /** Hidden file input; render it once inside the composer. */
  input: ReactNode;
  /** Set the role the next file takes, then open the OS picker. */
  begin: (role: MediaRole) => void;
  /** Make the role's inputs exactly these URLs — the picker hands back the set
      it edited, so one press both attaches and detaches. */
  apply: (role: MediaRole, urls: string[]) => void;
}

export function useMediaTray(
  model: ModelEntry,
  onError: (message: string | null) => void,
): MediaTray {
  const media = useMedia(model);
  const [uploading, setUploading] = useState(false);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [staged, setStaged] = useState<string | null>(null);
  const [uploadsLoaded, setUploadsLoaded] = useState(false);
  const roleRef = useRef<MediaRole>("reference");
  const inputRef = useRef<HTMLInputElement>(null);

  /* Read once, then write back on every change — the same order history takes,
     and for the same reason: writing before the read has landed would persist
     the empty initial value over the stored shelf. */
  useEffect(() => {
    let live = true;
    void loadUploads()
      .then((rows) => {
        if (!live) return;
        setUploads((current) => mergeUploads(rows, current));
        setUploadsLoaded(true);
      })
      .catch(() => {
        if (live) setUploadsLoaded(true);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (uploadsLoaded) void saveUploads(uploads);
  }, [uploadsLoaded, uploads]);

  const roles = rolesOf(model);
  const counts: Record<string, number> = {};
  for (const role of roles) {
    counts[role] = media.items.filter((item) => item.role === role).length;
  }
  const allFull = roles.length > 0 && roles.every((role) => counts[role]! >= (model.roles[role] ?? 0));

  async function onFile(file: File | undefined) {
    console.info("[witchcraft-upload] onFile", file ? `${file.name} ${file.size}B ${file.type || "(no type)"}` : "NO FILE");
    if (!file) return;
    onError(null);
    setUploading(true);
    try {
      const uploaded = await uploadMedia(file);
      /* v0.03 REAL FIX ("I pick a picture and nothing appears"): the upload
         used to land ONLY on the shelf, and the slot was filled solely by an
         effect inside the asset picker. Opening the OS file dialog blurs the
         page; whenever the picker was no longer mounted when the upload
         finished, the file was stored and then never attached. Attach it here,
         to the role that opened the dialog, whether or not the picker is still
         open. The picker's own effect stays idempotent (apply keeps a URL that
         is already present). */
      /* A successful upload must never vanish. The dialog can be opened for a
         role this model does not take (the generic "+" resolves through
         defaultRole), and the old code then stored the file on the shelf and
         attached it to nothing: no thumbnail, no error, nothing to explain it.
         So fall back to the first role the model actually accepts, and if it
         accepts none, say so out loud instead of silently absorbing the file. */
      const requested = roleRef.current;
      const capOf = (entry: MediaRole) => model.roles[entry] ?? 0;
      const role =
        capOf(requested) > 0 ? requested : (rolesOf(model).find((entry) => capOf(entry) > 0) ?? requested);
      const cap = capOf(role);
      if (cap === 0) {
        onError('This model takes no image inputs, so the file was uploaded but not attached.');
      }
      if (cap > 0) {
        const held = media.items.filter((item) => item.role === role);
        if (held.length >= cap && cap === 1) {
          for (const item of held) media.remove(item.id);
          media.add({ id: crypto.randomUUID(), url: uploaded.url, role });
        } else if (held.length < cap && !held.some((item) => item.url === uploaded.url)) {
          media.add({ id: crypto.randomUUID(), url: uploaded.url, role });
        }
      }
      /* The file outlives this run: it joins the shelf the picker offers, so a
         reference used once can be reached again without a second upload. */
      setStaged(uploaded.url);
      setUploads((prev) =>
        rememberUpload(prev, {
          id: crypto.randomUUID(),
          url: uploaded.url,
          kind: kindOfFile(file),
          name: file.name,
          createdAt: Date.now(),
        }),
      );
    } catch (caught) {
          /* v0.02: a failed upload must be VISIBLE. The old copy blamed the Blob
             store for every failure, including a 401 from the credential gate, and
             a model whose roles were all filled rendered nothing at all - which is
             how a real upload bug presented as "the file just never appears". */
          const detail = caught instanceof Error ? caught.message : String(caught);
          console.error("[witchcraft-upload] failed", detail);
          onError(`Upload failed — ${detail}`);
        } finally {
      setUploading(false);
    }
  }

  /* accept is set on the element rather than through state: the picker opens in
     the same tick as the choice, before React could re-render it. */
  function begin(role: MediaRole) {
    const element = inputRef.current;
    /* Diagnostic marker: if the dialog opens but nothing follows, this line
       tells us whether the input existed at all. */
    console.info("[witchcraft-upload] begin", role, "input:", element ? "present" : "MISSING");
    if (!element) return;
    roleRef.current = role;
    element.accept = ROLE_ACCEPT[role];
    element.click();
  }

  /* One input, created once and owned OUTSIDE React.

     React re-creates a JSX <input> whenever this hook re-renders. That is what
     broke local uploads: begin() clicked the live node, the panel then
     re-rendered and swapped the element, and the file the OS handed back landed
     on a detached node whose change handler no longer existed. The console
     showed "begin reference input: present" and then nothing at all - the
     dialog worked, the selection vanished.

     An element React never touches keeps one identity, so the change always
     comes back to the same listener. The latest onFile is read through a ref so
     the listener never goes stale. */
  const onFileRef = useRef(onFile);
  onFileRef.current = onFile;
  useEffect(() => {
    const element = document.createElement("input");
    element.type = "file";
    element.hidden = true;
    element.style.display = "none";
    element.addEventListener("change", () => {
      const file = element.files?.[0];
      element.value = "";
      void onFileRef.current(file);
    });
    document.body.appendChild(element);
    inputRef.current = element;
    return () => {
      element.remove();
      inputRef.current = null;
    };
  }, []);

  const input = null;

  /* A replace, not an append: the panel edits one role's whole set, so what it
     hands back decides both what arrives and what leaves. Rows whose URL
     survives keep their id, and with it their place in the strip. */
  function apply(role: MediaRole, urls: string[]) {
    const keep = new Set(urls);
    const held = new Set<string>();
    for (const item of media.items) {
      if (item.role !== role) continue;
      if (keep.has(item.url)) held.add(item.url);
      else media.remove(item.id);
    }
    for (const url of urls) {
      if (!held.has(url)) media.add({ id: crypto.randomUUID(), url, role });
    }
  }

  return { roles, items: media.items, uploads, staged, uploading, allFull, input, begin, apply };
}

/** Attached inputs, above the prompt — the frames read before the words do.
 *
 *  v0.02: a model can require TWO slots at once (Face Swap needs a target AND a
 *  face; Character Swap needs a reference plate). The strip previously rendered
 *  nothing at all until something was attached, so a second required slot was
 *  invisible and the composer read as "only takes one upload". When a required
 *  role is still empty it now shows an explicit, labelled placeholder — the
 *  same slot, asking for its own file. */
export function MediaStrip({ model, onPick }: {
  model: ModelEntry;
  onPick: (role: MediaRole, trigger: HTMLElement) => void;
}) {
  const media = useMedia(model);
  const items = media.items.filter((item) => model.roles[item.role]);
  const missing = rolesOf(model).filter(
    (role) => (model.roles[role] ?? 0) > 0 && !items.some((item) => item.role === role),
  );
  if (items.length === 0 && missing.length === 0) return null;

  return (
    <ul className="ohf-strip">
      {items.map((item) => (
        <li key={item.id} className="ohf-strip-item">
          <span className="ohf-strip-tile">
            {item.role === "audio" || item.role === "video" ? (
              <span className="ohf-strip-glyph">
                {item.role === "audio" ? <AudioIcon size={20} /> : <VideoIcon size={20} />}
              </span>
            ) : (
              /* Blob-hosted user upload; next/image would proxy an arbitrary
                 remote host for a 56px thumb. */
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                className="ohf-strip-thumb"
                src={item.url}
                alt=""
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
            )}
            <span className="ohf-strip-tag">{ROLE_TAGS[item.role]}</span>
          </span>
          <button
            type="button"
            className="ohf-strip-remove"
            aria-label={`Remove ${ROLE_LABELS[item.role].toLowerCase()}`}
            onClick={() => media.remove(item.id)}
          >
            <CloseIcon size={10} />
                      </button>
                    </li>
                  ))}
                  {/* Slot capacity is not a requirement for every hosted model.
                      Each empty tile opens the picker on its own named role. */}
                  {missing.map((role) => (
                    <li key={`empty-${role}`} className="ohf-strip-item ohf-strip-item--empty">
                      <button
                        type="button"
                        className="ohf-strip-tile ohf-strip-tile--empty"
                        aria-label={`Add ${ROLE_LABELS[role].toLowerCase()}`}
                        aria-haspopup="dialog"
                        onClick={(event) => onPick(role, event.currentTarget)}
                      >
                        <span className="ohf-strip-empty-plus">+</span>
                        <span className="ohf-strip-tag">{ROLE_TAGS[role]}</span>
                      </button>
                      <span className="ohf-strip-empty-label">
                        {ROLE_LABELS[role]}
                      </span>
                    </li>
                  ))}
                </ul>
              );
            }
