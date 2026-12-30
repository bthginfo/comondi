import { equal } from "@/lib/publication-changes";
import type { BlogPost } from "@/lib/types";

/** The name the cover of a post keeps while its card becomes the paper it is written on. */
export const coverTransitionName = (id: string) => "cms-post-" + id.replace(/[^\w-]/g, "-");

/** Whether the draft says something else than the version on the website. */
export function differs(post: BlogPost, online: BlogPost) {
  const words = ({ updatedAt: _changed, status: _state, ...rest }: BlogPost) => rest;
  return !equal(words(post), words(online));
}
