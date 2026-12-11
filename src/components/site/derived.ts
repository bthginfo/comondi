/**
 * CMS canvas only: marks a part the design derives from other content or from the settings (the e-mail address and
 * office address of the contact section, the link to the parent page, the topic filter of the magazine, the chapter
 * index of an article), so the editor can say where it is changed (CanvasEditorTools shows the note and a button to the
 * source). Returns no attributes on the website.
 */
export function derivedFrom(
  editable: boolean | undefined,
  label: string,
  source: { section?: string; settings?: "contact" | "navigation" } = {},
): Record<`data-${string}`, string> {
  if (!editable) return {};
  return {
    "data-cms-source": label,
    ...(source.section ? { "data-cms-source-section": source.section } : {}),
    ...(source.settings ? { "data-cms-source-settings": source.settings } : {}),
  };
}
