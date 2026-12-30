import type { CSSProperties, ReactNode } from "react";
import {
  CLUB_THEMES,
  type ClubAppearance,
  type ClubHomeBlock,
  type ClubLayout,
  type ClubTheme,
} from "@/lib/club/appearance-model";
import { firstName } from "@/lib/club/names";
import { clubPalette, clubPaletteVariables } from "@/lib/club/palette";
import "../club-tokens.css";
import "./member.css";

/** The colours of each theme, calculated in src/lib/club/palette.ts. */
export const memberThemes = Object.fromEntries(CLUB_THEMES.map(theme => [theme, clubPalette(theme)])) as Record<
  ClubTheme,
  ReturnType<typeof clubPalette>
>;

/** Goes on an element with the class `club-tokens`, which picks the row for light or dark. */
export function memberThemeStyle(theme: ClubTheme) {
  return clubPaletteVariables(memberThemes[theme] ?? memberThemes.pitch) as CSSProperties;
}

/** An own photo is printed into the stage colour. Without one the stage carries field markings or stays plain. */
export function memberCoverSource(appearance: Pick<ClubAppearance, "imageMode" | "imageVersion">, owner = false) {
  if (appearance.imageMode !== "upload" || !appearance.imageVersion) return undefined;
  return "/api/club/appearance-image/" + encodeURIComponent(appearance.imageVersion) + (owner ? "?scope=cms" : "");
}

export function memberWelcomeTitle(title: string, name: string, language: "de" | "en") {
  const first = firstName(name);
  if (title.trim()) return title.replaceAll("{name}", () => first);
  if (!first) return language === "de" ? "Willkommen." : "Welcome.";
  return language === "de" ? `Hallo, ${first}.` : `Hi, ${first}.`;
}

export function MemberHomeGrid({
  layout,
  blocks,
  render,
  compact = false,
}: {
  layout: ClubLayout;
  blocks: ClubHomeBlock[];
  render: (block: ClubHomeBlock) => ReactNode;
  compact?: boolean;
}) {
  const items = (group: ClubHomeBlock[]) =>
    group.map(block => (
      <div className="club-member-home-block" data-block={block} key={block}>
        {render(block)}
      </div>
    ));
  if (layout === "balanced" && !compact && blocks.length > 1) {
    const middle = Math.ceil(blocks.length / 2);
    return (
      <div className="club-member-overview" data-layout={layout}>
        <div className="club-member-overview-column">{items(blocks.slice(0, middle))}</div>
        <div className="club-member-overview-column">{items(blocks.slice(middle))}</div>
      </div>
    );
  }
  return (
    <div className="club-member-overview" data-layout={compact || blocks.length === 1 ? "stack" : layout}>
      {items(blocks)}
    </div>
  );
}
