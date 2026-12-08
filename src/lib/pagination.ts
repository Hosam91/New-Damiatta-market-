export function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
}

export function pageRange(page: number, size: number): [number, number] {
  return [(page - 1) * size, page * size - 1];
}

export const firstParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;
