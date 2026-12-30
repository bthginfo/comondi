"use client";

// Optional looks of the first design: liquid glass, the presentation profiles and the photo atlas.
// The site view loads this module only while one of them is active. Keep the import order: it is
// the cascade order these stylesheets had in the global stylesheet.
import "@/styles/liquid-glass.css";
import "@/styles/starter-presentation.css";
import "@/styles/photo-atlas.css";

/** Renders nothing; carries the stylesheets above. */
export function AestheticStyles() {
  return null;
}
