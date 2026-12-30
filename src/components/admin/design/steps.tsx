"use client";

import { useAdminLanguage } from "../admin-language";
import { Choices, type Choice } from "./choices";
import styles from "./topics.module.css";

/** Two or three steps of one setting in a row, with its name in front. */
export function Steps({ label, choices }: { label: string; choices: readonly Choice[] }) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.setting}>
      <h3>{label}</h3>
      <Choices label={label} choices={choices} className={styles.steps}>
        {choice => t(choice.name)}
      </Choices>
    </div>
  );
}
