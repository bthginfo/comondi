// co:mondi: the stylesheets of the starter's designs and visual sections. This website loads them in the CMS only (its
// public pages use Kosmos and Atlas), ahead of the CMS stylesheets. They sit in a module of their own because
// src/app/admin/layout.tsx may only list the CMS stylesheets themselves: scripts/build-login-css.mjs reads that list
// for the sign-in page's extract (src/styles/admin-login.css) and cannot read a file that consists of @import lines.
import "@/styles/starter-variants.css";
