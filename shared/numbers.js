// Number helpers shared by the apps. Pure: no DOM, no storage.

// "" -> null (empty), "4,5" -> 4.5, junk -> NaN.
export const parseNum = (str) => {
  const s = String(str).trim().replace(",", ".");
  return s === "" ? null : /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};
// Rounds the number as written: round(1.005, 2) is 1.01 (toFixed gives 1), halves go away from zero.
export const round = (n, d) => {
  const x = Number(n);
  const text = String(Math.abs(x));
  if (!Number.isFinite(x) || text.includes("e")) return Number(x.toFixed(d)); // very large or small: no decimal trick
  return Math.sign(x) * Number(`${Math.round(Number(`${text}e${d}`))}e-${d}`);
};
