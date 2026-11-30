const STOP = new Set(
  ("a an and are as at be been but by can could do does for from had has have hi hello how i i'm im if in into is it its " +
    "just me my of on or our please so some than that the their them then there they this to too up us was we were what " +
    "when where which who will with would you your yours since after before again also am any all").split(" "),
);

/** British → American spellings common in tickets, so "licence" finds the "license" article. */
const SPELLING: Record<string, string> = {
  licence: "license", licences: "licenses", colour: "color", organisation: "organization", authorise: "authorize",
  authorised: "authorized", cancelled: "canceled", centre: "center", programme: "program", synchronise: "synchronize",
};

/** Lowercase word tokens with stop words removed and a light suffix strip, so "syncing", "synced" and "sync" match. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9+#]+/g) ?? [])
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => stem(SPELLING[t] ?? t));
}

export function stem(t: string): string {
  if (t.length > 5 && t.endsWith("ing")) return t.slice(0, -3);
  if (t.length > 4 && t.endsWith("ed")) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

