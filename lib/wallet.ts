import { queryOne } from "@/lib/db";

export interface AuthResult {
  authorized: boolean;
  balance: number;
  creditLimit: number;
  available: number;
  required: number;
  shortfall?: number;
}

export async function checkWalletBalance(
  fleetCompanyId: string,
  amountMyr: number
): Promise<AuthResult> {
  const wallet = await queryOne<{ balance_myr: string; credit_limit_myr: string }>(
    `SELECT balance_myr, credit_limit_myr FROM wallet_accounts WHERE fleet_company_id = $1`,
    [fleetCompanyId]
  );

  if (!wallet) {
    return {
      authorized: false, balance: 0, creditLimit: 0,
      available: 0, required: amountMyr, shortfall: amountMyr,
    };
  }

  const balance = parseFloat(wallet.balance_myr);
  const creditLimit = parseFloat(wallet.credit_limit_myr);
  const available = balance + creditLimit;
  const authorized = available >= amountMyr;

  return {
    authorized, balance, creditLimit, available, required: amountMyr,
    shortfall: authorized ? undefined : amountMyr - available,
  };
}
