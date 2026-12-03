import { add, display, displayLow, scale, type Interval } from './interval';

/** One item of a meal as the arithmetic panel sees it. `per100g` is absent when USDA has no match. */
export interface MathItem {
  name: string;
  portion: Interval;
  per100g?: number;
}

export interface MathRow {
  kind: 'matched' | 'manual';
  name: string;
  portion: Interval;
  per100g?: number;
  protein?: Interval;
  text: string;
}

export interface MathCopy {
  rows: MathRow[];
  /** Sum of the matched rows' protein. The same value the ghost meter uses for this meal. */
  total: Interval & { text: string };
  lowLine: string;
}

/** The arithmetic behind a meal's protein range. Uses `scale` and `add`; rounds only through `display`. */
export function mathRows(items: readonly MathItem[]): MathCopy {
  const rows: MathRow[] = items.map((item): MathRow => {
    if (item.per100g === undefined) {
      return {
        kind: 'manual',
        name: item.name,
        portion: item.portion,
        text: `${item.name}: ${display(item.portion)}, no USDA match, entered by hand`,
      };
    }
    const protein = scale(item.portion, item.per100g);
    return {
      kind: 'matched',
      name: item.name,
      portion: item.portion,
      per100g: item.per100g,
      protein,
      text: `${item.name}: ${display(item.portion)} × ${item.per100g} g per 100 g = ${display(protein)}`,
    };
  });

  let total: Interval = { lo: 0, hi: 0 };
  for (const r of rows) if (r.protein) total = add(total, r.protein);

  return {
    rows,
    total: { ...total, text: `Meal total: ${display(total)}` },
    lowLine: `The low end, ${displayLow(total.lo)} g, is what counts toward your target.`,
  };
}
