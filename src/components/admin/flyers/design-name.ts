/** One name for the picture of a design in the overview and its page in the editor, so one grows into the other. */
export const designTransitionName = (id: string) => "studio-design-" + id.replace(/[^\w-]/g, "-");
