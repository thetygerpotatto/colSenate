export type SearchParams = Record<string, string | string[] | undefined>;

export function text(params: SearchParams, key: string): string {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.replaceAll("\0", "").trim().slice(0, 200) ?? "";
}

/** A positive integer that fits a PostgreSQL integer column, or undefined. */
export function id(value: string): number | undefined {
  if (!/^\d{1,10}$/.test(value)) return undefined;
  const number = Number(value);
  return number > 0 && number <= 2147483647 ? number : undefined;
}

export type Chamber = "camara" | "senado";

export function chamber(value: string): Chamber | undefined {
  return value === "camara" || value === "senado" ? value : undefined;
}

export function page(params: SearchParams): number {
  return Math.min(id(text(params, "pagina")) ?? 1, 100000);
}
