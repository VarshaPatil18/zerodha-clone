import { expect, test } from "vitest";
import { percent, rupees, signedRupees, toPaise } from "./money";
import { valuePortfolio } from "./portfolio";

test("money uses Indian number grouping", () => {
  expect(rupees(100_000_00)).toBe("₹1,00,000.00");
  expect(rupees(-505)).toBe("−₹5.05");
  expect(signedRupees(505)).toBe("+₹5.05");
});

test("percent copes with nothing invested", () => {
  expect(percent(0, 0)).toBe("0.00%");
  expect(percent(5, 100)).toBe("+5.00%");
  expect(percent(-5, 100)).toBe("-5.00%");
});

test("typed prices become exact paise", () => {
  expect(toPaise("1555.45")).toBe(155545);
  expect(toPaise("1.1")).toBe(110);
  for (const bad of ["", "abc", "-5", "1.234", "1e5"]) expect(toPaise(bad)).toBeNull();
});

test("portfolio totals include cash set aside for orders", () => {
  const portfolio = { cash: 500, lockedCash: 200, holdings: [{ symbol: "ITC", qty: 2, lockedQty: 0, invested: 300 }] };
  const result = valuePortfolio(portfolio, [{ symbol: "ITC", price: 200 }]);
  expect(result).toMatchObject({ value: 400, invested: 300, profit: 100, total: 1100 });
  expect(result.holdings[0].average).toBe(150);
});
