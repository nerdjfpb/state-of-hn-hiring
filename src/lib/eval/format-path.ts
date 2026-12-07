/** "roles[1].work_modes[0]" from a Zod issue path. Safe to use in the browser. */
export function formatPath(issuePath: PropertyKey[]): string {
  return issuePath
    .map((part, index) => (typeof part === "number" ? `[${part}]` : `${index === 0 ? "" : "."}${String(part)}`))
    .join("");
}
