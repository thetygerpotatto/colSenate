import type { Chamber } from "./params";

const UPLOADS = "https://apicongresovisible.uniandes.edu.co/uploads/";

/** Source paths contain spaces, commas and accents. */
export function uploadUrl(path: string): string {
  return UPLOADS + path.split("/").map(encodeURIComponent).join("/");
}

const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Bogota",
});
const numberFormat = new Intl.NumberFormat("es-CO");

export const formatDate = (isoDate: string) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
export const formatDateTime = (isoTime: string) => timeFormat.format(new Date(isoTime));
export const formatNumber = (value: number) => numberFormat.format(value);
export const plural = (count: number, one: string, many: string) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;

export const chamberName: Record<Chamber, string> = {
  camara: "Cámara de Representantes",
  senado: "Senado de la República",
};

export type Tone = "law" | "ended" | "active";

export function statusTone(status: string | null): Tone {
  if (!status) return "active";
  if (/sancionad|promulgad/i.test(status)) return "law";
  if (/archivad|retirad|negad|hundid|inexequible/i.test(status)) return "ended";
  return "active";
}
