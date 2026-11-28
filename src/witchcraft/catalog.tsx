"use client";

import { useEffect, useState } from "react";

/* The provider catalogue, shown as it actually is.

   Two sections, because they answer two different questions and conflating them
   is how a site ends up lying:

   1. WHAT WE CAN RENDER — the models this studio actually submits, with the
      provider's runtime id and the exact input fields its own schema documents.
      Every row here is backed by a route in worker/kie.ts.

   2. WHAT THE PROVIDER PUBLISHES — the complete index harvested from Kie's own
      documentation sidebar, grouped by provider, each entry linking to its
      source page. Listed for comparison, explicitly NOT offered for generation
      unless it also appears in section 1.

   Nothing here invents a capability, an id or a price. */

import { KIE_CATALOG, KIE_MODEL_COUNT, WIRED } from "./catalog-data";
import { MUAPI_CATALOG, MUAPI_MODEL_COUNT } from "./muapi-catalog";
import { PROVIDER_INDEXES } from "./providers-data";

/* Live connection state, read from the worker rather than assumed.
   A catalogue that lists a provider without saying whether it can actually be
   used is the exact thing that makes a site look like it does not know itself. */
type ConnState = { checked: boolean; connected: boolean; label: string };

function useProviderConnections() {
  const [state, setState] = useState<Record<string, ConnState>>({});
  useEffect(() => {
    let live = true;
    const probe = async (key: string, url: string) => {
      try {
        const response = await fetch(url, { credentials: "same-origin" });
        if (!response.ok) return { checked: true, connected: false, label: response.status === 401 ? "sign in to use" : "not connected" };
        const body = (await response.json()) as { enabled?: boolean };
        return { checked: true, connected: body.enabled === true, label: body.enabled === true ? "connected" : "no key yet" };
      } catch {
        return { checked: true, connected: false, label: "unreachable" };
      }
    };
    void (async () => {
      const entries = await Promise.all([
        probe("Kie.ai", "/api/kie/session").then((v) => ["Kie.ai", v] as const),
        probe("MuAPI", "/api/muapi/session").then((v) => ["MuAPI", v] as const),
        /* These two answer on the shared credentials endpoint rather than their
           own session route, so they are probed the same way the provider-keys
           panel already asks. */
        probe("Higgsfield", "/api/credentials?provider=higgsfield").then((v) => ["Higgsfield", v] as const),
        probe("RunPod", "/api/credentials?provider=runpod").then((v) => ["RunPod", v] as const),
      ]);
      if (!live) return;
      setState(Object.fromEntries(entries));
    })();
    return () => {
      live = false;
    };
  }, []);
  return state;
}

export function ProviderCatalog() {
  const connections = useProviderConnections();
  return (
    <main className="wc-catalog">
      <p className="wc-catalog-eyebrow">Catalogue</p>
      <h1>Every model, honestly labelled.</h1>
      <p className="wc-catalog-lede">
        {WIRED.length} models are wired into this studio and can be generated right now. The providers we draw
        on publish far more: Kie.ai lists {KIE_MODEL_COUNT} across {KIE_CATALOG.length} groups, and MuAPI lists{" "}
        {MUAPI_MODEL_COUNT}. Both indexes are below with their own endpoints and costs, because a model we do
        not route is a model we do not claim.
      </p>

      <section aria-labelledby="conns">
        <h2 id="conns">Connection state</h2>
        <div className="wc-catalog-conns">
          {["Kie.ai", "MuAPI", "Higgsfield", "RunPod"].map((name) => {
            const state = connections[name];
            return (
              <div key={name} className="wc-catalog-conn" data-connected={state?.connected === true}>
                <span>{name}</span>
                <strong>{state ? state.label : "checking…"}</strong>
              </div>
            );
          })}
        </div>
        <p className="wc-catalog-note">
          MuAPI is wired end to end (submit → poll → mirrored result). It needs your own MuAPI key before it can
          render; without one it says so instead of failing mid-render.
        </p>
      </section>

      <section aria-labelledby="wired">
        <h2 id="wired">Wired — renderable now</h2>
        <table className="wc-catalog-table">
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Provider</th>
              <th scope="col">Runtime id</th>
              <th scope="col">Documented inputs</th>
            </tr>
          </thead>
          <tbody>
            {WIRED.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{row.provider}</td>
                <td>
                  <code>{row.id}</code>
                </td>
                <td className="wc-catalog-inputs">{row.inputs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="index">
        <h2 id="index">Kie.ai — the full published index</h2>
        <p className="wc-catalog-note">
          Harvested from the provider&apos;s own documentation index. These are listings, not promises: only the
          rows above are routed by this studio.
        </p>
        <div className="wc-catalog-groups">
          {KIE_CATALOG.map((group) => (
            <details key={group.provider} open={group.models.length <= 4}>
              <summary>
                {group.provider} <span>{group.models.length}</span>
              </summary>
              <ul>
                {group.models.map((slug) => (
                  <li key={slug}>
                    <a
                      href={`https://docs.kie.ai/market/${group.provider}/${slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {slug}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="muapi">
        <h2 id="muapi">MuAPI — {MUAPI_MODEL_COUNT} models, live catalogue</h2>
        <p className="wc-catalog-note">
          Read from MuAPI&apos;s own public catalogue endpoint, with its endpoint path and its cost string
          exactly as published. Grouped by the provider&apos;s category, not by ours.
        </p>
        <div className="wc-catalog-groups">
          {MUAPI_CATALOG.map((group) => (
            <details key={group.category}>
              <summary>
                {group.category} <span>{group.models.length}</span>
              </summary>
              <table className="wc-catalog-table wc-catalog-table--dense">
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">Endpoint</th>
                    <th scope="col">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {group.models.map((row) => (
                    <tr key={row.name}>
                      <th scope="row">{row.name}</th>
                      <td>
                        <code>{row.endpoint}</code>
                      </td>
                      <td>{row.cost || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="others">
        <h2 id="others">Other providers — what each one publishes</h2>
        <p className="wc-catalog-note">
          Read from each provider&apos;s own documentation. These are the names they use, quoted exactly, so a
          visitor can match what they see here to what the provider sells.
        </p>
        <table className="wc-catalog-table">
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Model / interface</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {PROVIDER_INDEXES.flatMap((group) =>
              group.models.map((row, index) => (
                <tr key={`${group.provider}-${row.id}`}>
                  {index === 0 && (
                    <th scope="rowgroup" rowSpan={group.models.length} className="wc-catalog-provider">
                      {group.provider}
                      <small>{group.source}</small>
                    </th>
                  )}
                  <td>
                    <code>{row.id}</code>
                  </td>
                  <td className="wc-catalog-inputs">{row.note ?? "—"}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
