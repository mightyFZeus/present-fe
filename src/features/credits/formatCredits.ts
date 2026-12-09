const credits = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatCredits(value: number) {
  return value > 0 && value < 0.01 ? "< " + credits.format(0.01) : credits.format(value);
}
