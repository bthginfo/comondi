"use client";

import dynamic from "next/dynamic";
import type { MediaAsset } from "@/lib/types";
import type { MediaActions } from "./media-manager";
import { AreaLoading, AreaUnavailable, loadArea } from "./workspace-area";

/** Visitor statistics, AI connections and the newsletter: areas of their own, each fetched when it is opened. */
const Visits = dynamic(
  () =>
    loadArea(
      () => import("./area/visits").then(module => module.Visits),
      ({ busy, onRetry }) => <AreaUnavailable label="Besuche" busy={busy} onRetry={onRetry} />,
    ),
  { ssr: false, loading: () => <AreaLoading label="Besuche" /> },
);
const Connections = dynamic(
  () =>
    loadArea(
      () => import("./connections/connections-view").then(module => module.Connections),
      ({ busy, onRetry }) => <AreaUnavailable label="KI & Agenten" busy={busy} onRetry={onRetry} />,
    ),
  { ssr: false, loading: () => <AreaLoading label="KI & Agenten" /> },
);
const Newsletter = dynamic(
  () =>
    loadArea(
      () => import("./newsletter/newsletter-view").then(module => module.Newsletter),
      ({ busy, onRetry }) => <AreaUnavailable label="Newsletter" busy={busy} onRetry={onRetry} />,
    ),
  { ssr: false, loading: () => <AreaLoading label="Newsletter" /> },
);

export function ModulePanel({
  kind,
  media,
  onUpload,
}: {
  kind: "analytics" | "agents" | "newsletter";
  /** The pictures of the website, for an issue of the newsletter. */
  media?: MediaAsset[];
  onUpload?: MediaActions["onUpload"];
}) {
  if (kind === "analytics") return <Visits />;
  if (kind === "agents") return <Connections />;
  return <Newsletter media={media} onUpload={onUpload} />;
}
