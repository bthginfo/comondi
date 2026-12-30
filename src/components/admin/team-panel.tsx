"use client";

// The two views around access to the CMS: the team for owners, the own access for everybody else. Their parts are in
// people/; workspace-areas.tsx fetches them through this file.
export { TeamPanel } from "./people/team-view";
export { PersonalAccount } from "./people/own-access";
