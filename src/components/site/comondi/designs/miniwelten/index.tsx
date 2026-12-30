"use client";

import type { ReactElement } from "react";
import type { DesignSectionProps } from "../contract";
import { Cta, Culture, Faq, Inner, Legal, Process, Proof, Team, Worlds } from "./home";
import { After, Constellation, Formats, NetworkMap, Pairs, Route } from "./network";
import { Article, Contact, Magazine, Next, Places, Portraits, Related, Terms, Values } from "./pages";
import { Hero } from "./ride";
import { PlanetHero, Questions, ServiceWork } from "./service";
import { rootClass } from "./shell";

export { Shell } from "./shell";

const sections: Record<string, (props: DesignSectionProps) => ReactElement> = {
  hero: Hero,
  proof: Proof,
  worlds: Worlds,
  intro: props => <Culture {...props} variant="intro" />,
  process: Process,
  team: Team,
  culture: props => <Culture {...props} variant="culture" />,
  cta: Cta,
  inner: Inner,
  legal: Legal,
  contact: Contact,
  faq: Faq,
  articles: Magazine,
  map: NetworkMap,
  pairs: Pairs,
  formats: Formats,
  next: Next,
  route: Route,
  terms: Terms,
  portraits: Portraits,
  values: Values,
  constellation: Constellation,
  places: Places,
  magazine: Magazine,
  article: Article,
  related: Related,
  after: After,
  "planet-hero": PlanetHero,
  questions: Questions,
  "service-work": ServiceWork,
};

/** Miniwelten: the co:mondi pages as four small planets on one railway line. */
export function Section(props: DesignSectionProps) {
  const View = sections[props.section.type.replace("comondi-", "")] ?? Inner;
  const view = <View {...props} />;
  // The section library shows a section without the page around it: a box without a shape of its own brings the scope.
  return props.standalone ? (
    <div className={rootClass} style={{ display: "contents" }}>
      {view}
    </div>
  ) : (
    view
  );
}
