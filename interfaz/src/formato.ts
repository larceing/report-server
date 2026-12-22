export const LOCAL = { es: "es-ES", en: "en-GB" } as const;
type Idioma = keyof typeof LOCAL;

export const fechaHora = (iso: string | null, i: Idioma) =>
  iso ? new Date(iso).toLocaleString(LOCAL[i], { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
export const bytes = (n: number, i: Idioma) =>
  n >= 1048576 ? (n / 1048576).toLocaleString(LOCAL[i], { maximumFractionDigits: 1 }) + " MB" : `${Math.max(1, Math.round(n / 1024))} KB`;
export const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
