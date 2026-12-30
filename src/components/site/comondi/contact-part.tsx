"use client";

import dynamic from "next/dynamic";
import { sectionPart } from "../section-parts";

// Only the contact page shows the form: it loads with that page. The CMS has it in its own bundle (../editing.tsx).
export const ContactForm = sectionPart(
  "ContactForm",
  dynamic(() => import("../contact-form").then(module => module.ContactForm)),
);
