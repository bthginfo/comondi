"use client";

import { CalendarDays, Link2, Palette } from "lucide-react";
import { Segments } from "@/components/admin/area/area";
import { useAdminLanguage } from "@/components/admin/admin-language";

export type SocialNavigationGuard = (action: () => void) => void;

/** The two tools share one task: design in the studio, arrange dates in the planner. */
export function SocialWorkflowNav({
  current,
  onStudio,
  onPlanner,
  onChannels,
  disabled = false,
}: {
  current: "studio" | "planner" | "channels";
  onStudio?: () => void;
  onPlanner?: () => void;
  onChannels?: () => void;
  disabled?: boolean;
}) {
  const { t } = useAdminLanguage();
  return (
    <Segments
      label={t("Social-Arbeitsbereich")}
      value={current}
      disabled={disabled}
      options={[
        { value: "studio" as const, label: t("Studio"), icon: Palette },
        { value: "planner" as const, label: t("Planer"), icon: CalendarDays },
        ...(onChannels ? [{ value: "channels" as const, label: t("Kanäle"), icon: Link2 }] : []),
      ]}
      onChange={next => {
        if (next === current) return;
        if (next === "studio") onStudio?.();
        else if (next === "planner") onPlanner?.();
        else onChannels?.();
      }}
    />
  );
}
