"use client";

import { useEffect, useState, type ComponentType } from "react";
import { editsHere } from "@/lib/edit-mark";

/** `tone`: the ground of the workspace and the colour that stands on it (src/lib/cms-accent.ts). */
export type EditHereProps = { page: string; tone: readonly [ground: string, ink: string] };

/**
 * "Bearbeiten" on the live page, for people who are signed in to the CMS in this browser. The page is the same for
 * everybody and comes from the CDN; visitors get this check and nothing else, the button is fetched when it is needed.
 */
export function EditLink(props: EditHereProps) {
  const [Button, setButton] = useState<ComponentType<EditHereProps>>();
  useEffect(() => {
    if (!editsHere()) return;
    let wanted = true;
    import("./edit-here").then(
      loaded => wanted && setButton(() => loaded.EditHere),
      () => undefined,
    );
    return () => {
      wanted = false;
    };
  }, []);
  return Button ? <Button {...props} /> : null;
}
