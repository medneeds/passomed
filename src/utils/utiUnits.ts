/**
 * Unidades (alas) do formato UTI e enfermaria: até cinco por instituição.
 *
 * Por dentro, cada unidade é um setor da tabela de pacientes e um nome fixo usado em
 * movimentações e trânsito ("UTI 1"…"UTI 5"). O nome que a instituição enxerga (ex.: "UCI 1")
 * vem de Setores e leitos. As unidades 3, 4 e 5 nascem desligadas: só aparecem quando a
 * instituição as ativa. O setor antigo "red" da UTI continua contando como UTI 1.
 */
export const UTI_UNITS = [
  { unit: "UTI 1", sector: "blue", index: 1, variant: "blue" },
  { unit: "UTI 2", sector: "yellow", index: 2, variant: "yellow" },
  { unit: "UTI 3", sector: "green", index: 3, variant: "blue" },
  { unit: "UTI 4", sector: "purple", index: 4, variant: "yellow" },
  { unit: "UTI 5", sector: "orange", index: 5, variant: "blue" },
] as const;

export type UtiUnit = (typeof UTI_UNITS)[number]["unit"];
export type UtiBedSector = (typeof UTI_UNITS)[number]["sector"];

/** Setores que guardam leitos fixos de UTI/enfermaria. */
export const UTI_BED_SECTORS: readonly string[] = UTI_UNITS.map((item) => item.sector);
export const isUtiBedSector = (sector: string | null | undefined): sector is UtiBedSector => !!sector && UTI_BED_SECTORS.includes(sector);
export const isUtiUnit = (value: unknown): value is UtiUnit => UTI_UNITS.some((item) => item.unit === value);

/** Setor onde ficam os leitos da unidade. */
export function sectorOfUnit(unit: UtiUnit): UtiBedSector {
  return UTI_UNITS.find((item) => item.unit === unit)!.sector;
}
/** Unidade de um leito de UTI ("red" é legado da UTI 1). */
export function unitOfSector(sector: string | null | undefined): UtiUnit {
  return UTI_UNITS.find((item) => item.sector === sector)?.unit ?? "UTI 1";
}
export function isSectorInUnit(sector: string | null | undefined, unit: UtiUnit): boolean {
  return unit === "UTI 1" ? sector === "blue" || sector === "red" : sector === sectorOfUnit(unit);
}
