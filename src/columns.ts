type Row = Record<string, unknown>;
export interface Columns {
  [key: string]: unknown[] | Columns;
}

const isRow = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** El catálogo, con una lista por dato: sin repetir sus nombres en cada moto ocupa un cuarto menos. */
export function toColumns(rows: object[]): Columns {
  const keys = new Set(rows.flatMap((row) => Object.keys(row)));
  return Object.fromEntries(
    [...keys].map((key) => {
      const values = rows.map((row) => (row as Row)[key]);
      return [
        key,
        values.some(isRow)
          ? toColumns(values.map((value) => value ?? {}))
          : values,
      ];
    }),
  );
}

/** Deshace `toColumns`: lo que no tiene dato, o llega como `null`, no está. */
export function toRows<T>(columns: Columns): T[] {
  const rows: Row[] = [];
  for (const [key, column] of Object.entries(columns)) {
    const values = Array.isArray(column) ? column : toRows<Row>(column);
    values.forEach((value, index) => {
      if (value == null) return;
      rows[index] ??= {};
      rows[index][key] = value;
    });
  }
  return rows as T[];
}
