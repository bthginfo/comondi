"use client";

import type { DesignSectionProps, DesignShellProps } from "../contract";

export function Shell({ rootProps, mainProps, Main, children }: DesignShellProps) {
  return (
    <div {...rootProps}>
      <Main {...mainProps}>{children}</Main>
    </div>
  );
}

export function Section({ frame, anchors, section }: DesignSectionProps) {
  return (
    <section {...frame}>
      {anchors}
      {section.content.heading}
    </section>
  );
}
