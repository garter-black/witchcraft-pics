"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { MODELS } from "@/generation/catalog";
import type { ModelEntry, Surface } from "@/generation/catalog";
import { priceFor, pricePerSecond } from "@/generation/catalog/kie-video";
import { fetchKieBalance } from "@/generation/actions";

import { swatchFor } from "./artwork";
import { SURFACE_LABELS, describeModel } from "./data";
import { CheckIcon, CloseIcon, SearchIcon } from "./icons";
import { ModelIcon, modelIconSrc } from "./model-icon";

/* What a press costs, in the money the visitor actually spends.

   Two rules hold this honest:
   1. A rate that was never read is never shown. The row says "rate not
      published" and the estimate column stays blank, because a made-up price is
      worse than no price when someone is choosing what to spend on.
   2. The estimate is rate × the duration currently dialled for that model, so
      moving the duration changes the number rather than leaving a stale one.

   Video is multi-select: the same prompt is sent once per selected model, so a
   shot can be compared across providers in one press. Image stays single. */

function money(value: number): string {
  return value >= 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(3)}`;
}

function priceLabel(model: ModelEntry, values: Record<string, unknown>): string {
  const resolution = String(values.resolution ?? "720p");
  const seconds = Number(values.duration) || 5;
  const rate = pricePerSecond(model, resolution);
  if (rate === null) return "rate not published";
  const total = priceFor(model, resolution, seconds);
  return `${money(rate)}/s · ${seconds}s ≈ ${money(total ?? rate * seconds)}`;
}

export function ModelPicker({
  selectedIds,
  surface,
  settingsByModel,
  multi,
  credits,
  onToggle,
  onPick,
  onClose,
}: {
  selectedIds: readonly string[];
  surface: Surface;
  /* The duration and resolution dialled per model, so the estimate follows the
     same values Generate will submit rather than a default. */
  settingsByModel?: Record<string, Record<string, unknown>>;
  multi: boolean;
  /* Kie.ai credit balance for the signed-in account, or null when unknown. */
  credits: number | null;
  onToggle?: (model: ModelEntry) => void;
  onPick?: (model: ModelEntry) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  /* The balance is read when the picker opens, not on page load: it only means
     something next to a price, and it is a provider call per open. */
  const [balance, setBalance] = useState<{ credits: number | null; error?: string } | null>(
    credits === null ? null : { credits },
  );
  useEffect(() => {
    if (surface !== "video") return;
    let live = true;
    void fetchKieBalance().then((next) => {
      if (live) setBalance(next);
    });
    return () => {
      live = false;
    };
    // Re-read only when the surface changes; reopening re-mounts the picker.
  }, [surface]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const query = search.trim().toLowerCase();
  const catalog = MODELS.filter((model) => model.surface === surface);
  /* The description is searchable too: "references", "4K" and "audio" are how
     a visitor asks for a model whose name they do not remember. */
  const models = catalog.filter(
    (model) =>
      !query || `${model.label} ${model.id} ${describeModel(model)}`.toLowerCase().includes(query),
  );

  const selected = new Set(selectedIds);

  return (
    <div
      className="ohf-popover ohf-popover--picker"
      role="dialog"
      aria-label="Models"
      aria-multiselectable={multi || undefined}
      /* The panel sizes itself from the whole surface catalog, not the matches,
         so its height is the same before and after every keystroke. */
      style={{ "--ohf-picker-rows": catalog.length } as CSSProperties}
    >
      {/* Search leads: the catalog is long enough that typing beats scanning. */}
      <div className="ohf-picker-head">
        <span className="ohf-picker-search-ic" aria-hidden>
          <SearchIcon size={16} />
        </span>
        <input
          ref={inputRef}
          className="ohf-picker-input"
          value={search}
          placeholder="Search models"
          aria-label="Search models"
          onChange={(event) => {
            setSearch(event.target.value);
            /* A new query is a new list: it starts at its first match rather
               than wherever the previous one had been scrolled to. */
            if (listRef.current) listRef.current.scrollTop = 0;
          }}
        />
        <button
          type="button"
          className="ohf-icon-btn ohf-icon-btn--ghost ohf-picker-close"
          aria-label="Close"
          title="Close"
          onClick={onClose}
        >
          <CloseIcon size={13} />
        </button>
      </div>

      {/* Balance sits above the list because it decides what the list means:
          a set of prices with no reference to what is left is decoration. */}
      {surface === "video" && (
        <div className="ohf-picker-balance" aria-live="polite">
          <span className="ohf-picker-balance-label">Kie.ai balance</span>
          <span className="ohf-picker-balance-value">
            {balance === null
              ? "reading…"
              : typeof balance.credits === "number"
                ? `${balance.credits.toLocaleString()} credits · ${money(balance.credits / 200)}`
                : (balance.error ?? "unavailable")}
          </span>
          <span className="ohf-picker-balance-note">
            {multi ? `${selected.size} selected · 1 render each` : "1 model per press"}
          </span>
        </div>
      )}

      <div className="ohf-picker-list ohf-scroll" ref={listRef}>
        {/* The section label carries the count while searching — the one piece
           of merchandising the catalog can actually back up. */}
        <div className="ohf-pop-head ohf-picker-group">
          {query
            ? `${models.length} of ${catalog.length} ${SURFACE_LABELS[surface].toLowerCase()} models`
            : `${SURFACE_LABELS[surface]} models`}
        </div>

        {models.length === 0 && (
          <div className="ohf-picker-empty">
            <span className="ohf-picker-empty-ic">
              <SearchIcon size={15} />
            </span>
            <span className="ohf-picker-empty-title">No model matches “{search.trim()}”</span>
            <span className="ohf-picker-empty-hint">
              The {SURFACE_LABELS[surface].toLowerCase()} catalog holds {catalog.length} models.
            </span>
            <button
              type="button"
              className="ohf-btn-solid"
              onClick={() => {
                setSearch("");
                inputRef.current?.focus();
              }}
            >
              Clear search
            </button>
          </div>
        )}

        {models.map((model) => {
          const isSelected = selected.has(model.id);
          const values = settingsByModel?.[model.id] ?? {};
          return (
            <button
              key={model.id}
              type="button"
              className="ohf-model-row"
              aria-current={isSelected || undefined}
              aria-pressed={multi ? isSelected : undefined}
              onClick={() => (multi ? onToggle?.(model) : onPick?.(model))}
            >
              {modelIconSrc(model.id) ? (
                <span className="ohf-model-row-swatch ohf-model-row-swatch--icon">
                  <ModelIcon modelId={model.id} size={18} />
                </span>
              ) : (
                <span
                  className="ohf-model-row-swatch"
                  style={{ background: swatchFor(model.surface, model.id) }}
                >
                  <span className="ohf-grain" style={{ opacity: 0.22 }} />
                </span>
              )}
              <span className="ohf-model-row-text">
                <span className="ohf-model-row-name">{model.label}</span>
                <span className="ohf-model-row-desc">{describeModel(model)}</span>
                {/* Price belongs to the model, provider beside it: the same
                    model on another provider is a different price. */}
                <span className="ohf-model-row-price">
                  {model.provider ? `${model.provider} · ` : ""}
                  {priceLabel(model, values)}
                  {model.pricing && !model.pricing.official ? " · unconfirmed rate" : ""}
                </span>
              </span>
              <span className="ohf-model-row-check" aria-hidden>
                {isSelected && <CheckIcon />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
