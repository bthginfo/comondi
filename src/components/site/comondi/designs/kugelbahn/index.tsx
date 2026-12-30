"use client";

import type { ComponentType } from "react";
import type { DesignSectionProps } from "../contract";
import { Goal, Hero, Proof, Statements, Team, Worlds } from "./home";
import { Constellation, Formats, MapPlan, Pairs, Places, Portraits, Route, Terms, Values } from "./overview";
import { Process } from "./puzzle";
import { AfterSending, Article, Articles, Contact, Faq, Inner, Legal, Magazine } from "./read";
import { Next, PlanetHero, Questions, Related, ServiceWork } from "./service";

export { Shell } from "./shell";

const views: Record<string, ComponentType<DesignSectionProps>> = {
  "comondi-hero": Hero,
  "comondi-proof": Proof,
  "comondi-worlds": Worlds,
  "comondi-intro": Statements,
  "comondi-process": Process,
  "comondi-team": Team,
  "comondi-culture": Statements,
  "comondi-cta": Goal,
  "comondi-inner": Inner,
  "comondi-legal": Legal,
  "comondi-contact": Contact,
  "comondi-faq": Faq,
  "comondi-articles": Articles,
  "comondi-map": MapPlan,
  "comondi-pairs": Pairs,
  "comondi-formats": Formats,
  "comondi-next": Next,
  "comondi-route": Route,
  "comondi-terms": Terms,
  "comondi-portraits": Portraits,
  "comondi-values": Values,
  "comondi-constellation": Constellation,
  "comondi-places": Places,
  "comondi-magazine": Magazine,
  "comondi-article": Article,
  "comondi-related": Related,
  "comondi-after": AfterSending,
  "comondi-planet-hero": PlanetHero,
  "comondi-questions": Questions,
  "comondi-service-work": ServiceWork,
};

/** Kugelbahn: the two marbles of the name roll through the page. See section.tsx for walls, run.ts for the ride. */
export function Section(props: DesignSectionProps) {
  const View = views[props.section.type] || Statements;
  return <View {...props} />;
}
