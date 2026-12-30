export type BusinessNumberRules = {
  money?: boolean;
  optional?: boolean;
  min?: number;
  max?: number;
  decimals?: number;
  language?: "de" | "en";
};

/**
 * Reads what a person typed into an amount or rate field. Returns cents for money, `undefined` for an empty optional
 * field and `NaN` for anything that is not a complete, permitted number. Grouping follows the CMS language ("4.250,50"
 * in German, "4,250.50" in English) and a euro sign is accepted; a value is never clamped or rounded to fit.
 */
export function parseBusinessNumber(raw: string, rules: BusinessNumberRules = {}): number | undefined {
  const { money = false, optional = false, min = 0, max = 100000000, decimals = 2, language = "de" } = rules,
    [group, point] = language === "en" ? [",", "."] : [".", ","];
  let text = raw
    .trim()
    .replace(/^€\s*|\s*€$/g, "")
    .replace(/\s/g, "");
  if (!text) return optional ? undefined : Number.NaN;
  // "4.250" or "4.250,5": marks before complete groups of three are thousands separators, not a decimal point.
  if (decimals < 3 && new RegExp(`^\\d{1,3}(?:[${group}]\\d{3})+(?:[${point}]\\d{0,${decimals}})?$`).test(text))
    text = text.replaceAll(group, "");
  if (!new RegExp("^\\d+(?:[.,]\\d{0," + decimals + "})?$").test(text)) return Number.NaN;
  const number = Number(text.replace(",", ".")),
    result = money ? Math.round(number * 100) : number;
  return Number.isFinite(result) && result >= min && result <= max ? result : Number.NaN;
}

/** Shows a stored value the way it is typed: money always with two decimals ("12,50"), other numbers as they are. */
export function formatBusinessNumber(value: number | undefined, money = false, language: "de" | "en" = "de"): string {
  if (value === undefined || !Number.isFinite(value)) return "";
  const text = money ? (value / 100).toFixed(2) : String(value);
  return language === "en" ? text : text.replace(".", ",");
}
