// The English texts of the CMS, the members area and the sign-in page in lookup order. Reached through import() only
// (src/components/admin/admin-language-provider.tsx): a workspace shown in German never downloads this file.
// The Flyer Studio and the Presentation Studio add their own dictionaries the same way (flyers.en.ts, presentations.en.ts).
import { adminCoreEnglish } from "./core.en";
import { adminModuleEnglish } from "./modules.en";
import { adminHelpGuideEnglish } from "./help-guides.en";
import { adminFrameEnglish } from "./frame.en";
import { adminAreaEnglish } from "./areas.en";
import { adminMotifEnglish } from "./motifs.en";
import { adminPeopleEnglish } from "./people.en";
import { adminDayEnglish } from "./day.en";
import { adminShopEnglish } from "./shop.en";
import { adminEditorEnglish } from "./editor.en";
import { adminStudioEnglish } from "./studio.en";
import { comondiEnglish } from "./comondi.en";

export const adminWorkspaceEnglish = [
  adminCoreEnglish,
  adminModuleEnglish,
  adminHelpGuideEnglish,
  adminFrameEnglish,
  adminAreaEnglish,
  adminMotifEnglish,
  adminPeopleEnglish,
  adminDayEnglish,
  adminShopEnglish,
  adminEditorEnglish,
  adminStudioEnglish,
  comondiEnglish,
] as const;
