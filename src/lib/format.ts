// Currency formatting helper. NGN gets the naira sign; other currencies
// display as "USD 1,234.00" style since we don't ship FX rates.
const SYMBOLS: Record<string, string> = {
  NGN: "₦",
  GHS: "₵",
  KES: "KSh ",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

export function formatMoney(amount: number, currency = "NGN"): string {
  const code = (currency || "NGN").toUpperCase();
  const symbol = SYMBOLS[code];
  const formatted = Math.abs(amount).toLocaleString("en-NG", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const sign = amount < 0 ? "-" : "";
  return symbol ? `${sign}${symbol}${formatted}` : `${sign}${code} ${formatted}`;
}
