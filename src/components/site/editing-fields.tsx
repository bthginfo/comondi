"use client";

// The editable parts of a page as the visual editor needs them: texts to write in, pictures and links to select. They
// show nothing but the content itself. Whatever can be done with a selection stands in the one bar of the editor
// (src/components/admin/editor), which provides CanvasFieldsContext: every field enters its value and the way to change
// it there, under its element.
//
// Visitors never download this file: the public renderer (./editable.tsx) shows text, pictures and links itself and
// hands over to these components only where a section is editable. The CMS loads this module with its previews
// (page-editor.tsx, site-miniature-source.tsx), so they stand at once; any other caller gets them through the import()
// in ./editable.tsx. tests/public-bundle-boundaries.test.ts keeps this file out of the public page.
import { useSectionContentEditable } from "./heading-level";
import { createContext, useContext, useLayoutEffect, useRef, type Ref } from "react";
import { ImagePlus } from "lucide-react";
import type { ImageValue } from "@/lib/types";
import { isolatedImage } from "@/lib/isolated-media";
import { useAdminLanguage } from "@/components/admin/admin-language";
import {
  registerSiteEditing,
  SiteInteractionContext,
  type ContentLinkProps,
  type EditableImageProps,
  type EditableTextProps,
} from "./editable";

export type CanvasField =
  | { kind: "text"; value: string; change: (value: string) => void }
  | { kind: "image"; image?: ImageValue; change: (image: ImageValue) => void };
export type CanvasFields = WeakMap<Element, CanvasField>;
export const CanvasFieldsContext = createContext<CanvasFields | null>(null);

/** Enters a field under its element while the page editor is around it. */
function useCanvasField<Node extends HTMLElement>(field: CanvasField | undefined) {
  const fields = useContext(CanvasFieldsContext);
  const element = useRef<Node>(null);
  useLayoutEffect(() => {
    if (fields && field && element.current) fields.set(element.current, field);
  });
  return element;
}

/** The words in a field as somebody wrote them, whatever a design does to their capitals. */
export function writtenText(element: HTMLElement) {
  const transform = element.style.getPropertyValue("text-transform");
  const priority = element.style.getPropertyPriority("text-transform");
  element.style.setProperty("text-transform", "none", "important");
  const text = element.innerText.replace(/\r\n/g, "\n").trim();
  if (transform) element.style.setProperty("text-transform", transform, priority);
  else element.style.removeProperty("text-transform");
  return text;
}
/** A suggestion that stands in the place of a text is taken over with its button, never by leaving the field. */
export const isSuggestion = (element: Element) => element.hasAttribute("data-canvas-proposal");

function EditableTextEditor({
  as: Tag = "p",
  value,
  editable,
  onChange,
  className = "",
  label,
  style,
  id,
}: EditableTextProps) {
  const { t } = useAdminLanguage();
  editable = useSectionContentEditable(editable);
  const element = useCanvasField<HTMLElement>(
    editable ? { kind: "text", value: value ?? "", change: next => onChange?.(next) } : undefined,
  );
  if (!value && !editable) return null;
  const nativeHeading = /^h[1-4]$/.test(Tag);
  // Editor only: an empty field names what belongs there. The canvas shows it in the selected section (canvas-editor.css).
  const placeholder =
    editable && !value
      ? t(nativeHeading ? "Überschrift eingeben" : Tag === "span" ? "Beschriftung eingeben" : "Text eingeben")
      : undefined;
  return (
    <Tag
      ref={element as Ref<never>}
      id={id}
      className={`${className}${editable ? " ws-editable-text" : ""}`}
      style={style}
      data-placeholder={placeholder}
      contentEditable={editable || undefined}
      suppressContentEditableWarning={editable}
      role={editable && !nativeHeading ? "textbox" : undefined}
      tabIndex={editable ? 0 : undefined}
      // A heading is named by its text; while it is empty, the placeholder says what belongs there.
      aria-label={editable ? (nativeHeading ? placeholder : t(label ?? "Text direkt bearbeiten")) : undefined}
      aria-multiline={editable && !nativeHeading ? true : undefined}
      spellCheck={editable ? true : undefined}
      onPaste={
        editable
          ? event => {
              event.preventDefault();
              const text = event.clipboardData.getData("text/plain");
              const selection = window.getSelection();
              if (selection?.rangeCount) {
                const range = selection.getRangeAt(0);
                range.deleteContents();
                const node = document.createTextNode(text);
                range.insertNode(node);
                range.setStartAfter(node);
                range.collapse(true);
                selection.removeAllRanges();
                selection.addRange(range);
              }
            }
          : undefined
      }
      onBlur={
        editable
          ? event => {
              if (isSuggestion(event.currentTarget)) return;
              const nextValue = writtenText(event.currentTarget);
              if (nextValue !== (value ?? "")) onChange?.(nextValue);
            }
          : undefined
      }
    >
      {value}
    </Tag>
  );
}

/** A link on the canvas is not followed. It says which target its label has; the bar changes both. */
function ContentLinkEditor({ editable, children, className = "", editField, editItemId, source }: ContentLinkProps) {
  const canEdit = useSectionContentEditable(editable);
  return (
    <div
      className={className}
      data-content-link=""
      {...source}
      data-canvas-link={canEdit ? editField : undefined}
      data-canvas-link-item={canEdit ? editItemId : undefined}
    >
      {children}
    </div>
  );
}

/** A picture on the canvas looks as on the website. It can be selected, and is changed from the bar. */
function EditableImageEditor({
  image,
  onChange,
  className = "",
  priority = false,
  sizes,
  responsive = true,
  caption = false,
  fallback,
}: EditableImageProps) {
  const { t } = useAdminLanguage();
  const { localMediaOnly } = useContext(SiteInteractionContext);
  const element = useCanvasField<HTMLElement>({ kind: "image", image, change: next => onChange?.(next) });
  const shown = localMediaOnly ? isolatedImage(image) : image;
  // Planets and initials of co:mondi stand where no picture was chosen; the canvas shows them like the website does.
  const standIn = !shown?.src && fallback !== undefined;
  return (
    <figure
      ref={element}
      className={`ws-image ${className}`}
      data-canvas-image=""
      data-canvas-stand-in={standIn ? "" : undefined}
      role="button"
      tabIndex={0}
      aria-label={shown?.src ? t("Bild: {p1}", { p1: shown.alt || t("noch ohne Beschreibung") }) : t("Bild hinzufügen")}
    >
      {shown?.src ? (
        <img
          src={shown.src}
          alt={shown.alt}
          width={shown.width || 1300}
          height={shown.height || 900}
          srcSet={responsive ? shown.srcSet : undefined}
          style={{ objectPosition: shown.position }}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          draggable={false}
          sizes={responsive ? sizes || image?.sizes : undefined}
        />
      ) : standIn ? (
        fallback
      ) : (
        <div className="ws-image-empty">
          <ImagePlus aria-hidden="true" />
          <span>{t("Bild hinzufügen")}</span>
        </div>
      )}
      {caption && shown?.caption && <figcaption>{shown.caption}</figcaption>}
    </figure>
  );
}

registerSiteEditing({ Text: EditableTextEditor, Image: EditableImageEditor, Link: ContentLinkEditor });
