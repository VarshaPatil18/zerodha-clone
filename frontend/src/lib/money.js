// The backend sends money as whole paise.
const format = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const rupees = (paise) => `${paise < 0 ? "−" : ""}₹${format.format(Math.abs(paise) / 100)}`;
export const signedRupees = (paise) => (paise > 0 ? `+${rupees(paise)}` : rupees(paise));
export const percent = (part, whole) => {
  const value = whole ? (part / whole) * 100 : 0;
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};
export const tone = (value) => (value > 0 ? "up" : value < 0 ? "down" : "");

/** Turns typed rupees such as "1555.45" into paise, or null if it isn't a valid price. */
export function toPaise(text) {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) return null;
  return Math.round(Number(text) * 100);
}
