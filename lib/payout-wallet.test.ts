import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const { payoutWallet } = createRequire(import.meta.url)("./payout-wallet.ts") as typeof import("./payout-wallet");

test("a withdrawal is prepared for the bank app its method names", () => {
  for (const type of ["KBZPay", "KBZ Pay", "kpay"]) assert.equal(payoutWallet(type), "KBZPay");
  for (const type of ["Wave Pay", "WavePay", "wave money"]) assert.equal(payoutWallet(type), "WavePay");
  for (const type of ["Bank Account", "AYA Pay", "Wave Pay 2", ""]) assert.equal(payoutWallet(type), undefined);
});
