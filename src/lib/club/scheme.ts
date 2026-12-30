/** Appearance of the member area in one browser, see src/components/club/club-scheme.tsx. */
export type ClubScheme = "auto" | "light" | "dark";
export const CLUB_SCHEME_COOKIE = "ws_club_scheme";
export const parseClubScheme = (value: unknown): ClubScheme => (value === "light" || value === "dark" ? value : "auto");
