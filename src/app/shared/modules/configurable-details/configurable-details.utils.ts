/**
 * Pure helpers shared by the configurable details engine and entity adapters.
 */

export function getNestedValue(obj: any, path: string): any {
  if (!path) {
    return "field source is missing";
  }
  if (!obj) {
    return null;
  }

  return path
    .split(".")
    .reduce((prev, curr) => (prev != null ? prev[curr] : undefined), obj);
}

export function isEmpty(value: unknown): boolean {
  if (value == null || value === "") return true;
  if (Array.isArray(value)) {
    return (
      value.length === 0 ||
      value.every((v) => v == null || (typeof v === "object" && v.id == null))
    );
  }
  return false;
}
