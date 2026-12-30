/**
 * The bank apps Bank Monitor can pay a withdrawal with. The server keeps the
 * same list in payout-preparation.service.ts.
 */
const PAYOUT_WALLETS = [
  { name: "KBZPay", accountType: /^(?:kbz\s*pay|k\s*pay)$/i },
  { name: "WavePay", accountType: /^wave(?:\s*(?:pay|money))?$/i },
];

/** "KBZPay" or "WavePay", or undefined when staff have to pay by hand. */
export function payoutWallet(accountType: string): string | undefined {
  return PAYOUT_WALLETS.find((wallet) => wallet.accountType.test(accountType))?.name;
}
