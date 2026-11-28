"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { VIEWS, VIEW_LABELS, type GalleryView } from "./data";
import { AssetsIcon, HeartIcon, ImageIcon, KeyIcon, VideoIcon } from "./icons";

const VIEW_ICONS: Record<GalleryView, () => React.ReactNode> = {
  image: () => <ImageIcon />,
  video: () => <VideoIcon />,
  assets: () => <AssetsIcon />,
  favorites: () => <HeartIcon size={15} />,
};

export function Topbar({
  view,
  onView,
  busy,
  keyConfigured,
  local,
  onKeys,
  loginUrl,
  onLogin,
  onLogout,
  accountLabel,
  authenticated,
  ownerConnected,
  identityConfigured,
}: {
  view: GalleryView;
  onView: (next: GalleryView) => void;
  busy: boolean;
  keyConfigured: boolean;
  /* The local route is the visitor's own studio, so its key control talks
     about the owner connection rather than a paid platform account. */
  local?: boolean;
  onKeys: () => void;
  /* The fixed same-origin login target. Used only when signed out. */
  loginUrl: string;
  onLogin: () => void;
  onLogout: () => void;
  accountLabel: string;
  authenticated?: boolean;
  ownerConnected?: boolean;
  /** True when the server reports Google sign-in configured (identity not "legacy"). */
  identityConfigured?: boolean;
}) {
  /* On the local route this control never collects an owner key: a connected
     owner keeps seeing readiness, and an anonymous visitor is sent to the free
     access page to bring their own provider key. */
  /* A local (owner) model has NO visitor-facing key to add — the control that
     unlocks it is the OWNER SESSION at /owner. Labelling this "Free access" sent
     people to a provider-signup page for a model that never uses a provider,
     which is a large part of why a working upload path read as broken. */
  const keyLabel = keyConfigured
    ? "Model server connection ready"
    : "This model is not yet connected on the server. No keys or passwords are required from you.";
  const keyText = keyConfigured ? "MODEL READY" : "UNAVAILABLE";
  const tabsRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);

  /* The indicator is measured rather than derived from equal columns, so it
     morphs to each label's real width instead of padding the short ones. */
  useEffect(() => {
    const tabs = tabsRef.current;
    if (!tabs) return;
    let live = true;
    const measure = () => {
      const active = tabs.querySelector<HTMLElement>('[aria-selected="true"]');
      if (live && active) setThumb({ x: active.offsetLeft, w: active.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(tabs);
    // Inter swaps in after first paint and the labels resize under it.
    void document.fonts.ready.then(measure);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [view]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const from = VIEWS.indexOf(view);
      const to =
        event.key === "ArrowRight"
          ? (from + 1) % VIEWS.length
          : event.key === "ArrowLeft"
            ? (from - 1 + VIEWS.length) % VIEWS.length
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? VIEWS.length - 1
                : -1;
      if (to < 0) return;
      event.preventDefault();
      onView(VIEWS[to]!);
      tabsRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
    },
    [onView, view],
  );

  return (
    <div className="ohf-topbar">
      <h1 className="ohf-sr">Witchcraft image and cinema studio</h1>

      <div className="ohf-bar ohf-enter-1">
        <div
          className="ohf-tabs"
          role="tablist"
          aria-label="Gallery scope"
          ref={tabsRef}
          onKeyDown={onKeyDown}
        >
          <span
            className="ohf-thumb"
            data-ready={thumb !== null}
            aria-hidden
            style={
              {
                "--thumb-x": `${thumb?.x ?? 0}px`,
                "--thumb-w": `${thumb?.w ?? 0}px`,
              } as React.CSSProperties
            }
          />
          {VIEWS.map((id) => {
            const selected = view === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`ohf-tab-${id}`}
                aria-selected={selected}
                aria-controls="ohf-panel"
                tabIndex={selected ? 0 : -1}
                className="ohf-tab"
                data-view={id}
                /* Favorites is the one scope that goes icon-only on a narrow
                   pill, so its name is stated rather than left to the mark. */
                aria-label={VIEW_LABELS[id]}
                title={id === "favorites" ? VIEW_LABELS[id] : undefined}
                onClick={() => onView(id)}
              >
                {VIEW_ICONS[id]()}
                <span className="ohf-tab-label">{VIEW_LABELS[id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Generations run on the visitor's own platform key, so this both states
          whether one is held and opens the modal that sets it — and its lamp is
          the studio's liveness, the one place accent moves. */}
      <div className="ohf-bar ohf-enter-1">
        <button
          type="button"
          className="ohf-key"
          data-busy={busy}
          data-ready={keyConfigured}
          onClick={onKeys}
          aria-label={keyLabel}
          title={keyLabel}
        >
          <KeyIcon />
          <span className="ohf-key-text">{keyText}</span>
          <span className="ohf-lamp" />
        </button>

        {/* The owner cookie and an account principal are separate privileges.
            A connected owner is not signed out just because Access is disabled. */}
                {/* v0.04: with Google sign-in configured, uploads and the owner's own
                    renderer need a verified Google principal TOO. The owner chip must
                    therefore never hide SIGN IN: show the owner chip AND the sign-in
                    control until the person has actually signed in with Google. */}
                {identityConfigured && ownerConnected && !authenticated ? (
                  <span className="ohf-key" data-ready="true" role="status">
                    <span className="ohf-key-text">Owner connected</span>
                    <span className="ohf-lamp" />
                  </span>
                ) : null}
                {authenticated || (!identityConfigured && ownerConnected) ? (
                  <span className="ohf-key" data-ready="true" role="status">
                    <span className="ohf-key-text">
                      {authenticated ? (ownerConnected ? "Signed in · owner" : accountLabel) : "Owner connected"}
                    </span>
                    <span className="ohf-lamp" />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="ohf-key"
                    data-ready="false"
                    onClick={onLogin}
                    aria-label={identityConfigured ? "Sign in with Google" : "Sign in"}
                    title={identityConfigured ? "Sign in with Google" : "Sign in"}
                  >
                    <span className="ohf-key-text">{identityConfigured ? "SIGN IN WITH GOOGLE" : "SIGN IN"}</span>
                  </button>
                )}
              </div>
            </div>
          );
        }
