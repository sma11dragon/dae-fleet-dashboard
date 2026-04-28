-- Seed wallet_ledger with historical top-up and debit entries
-- Run after schema.sql and seed.sql

-- ─── KL Express (fleet_1, balance: 18,450) ────────────────────────────────────
INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
SELECT w.id, e.type::ledger_type, e.amount_myr, e.balance_after_myr, e.reference, e.note, e.created_at
FROM wallet_accounts w,
  (VALUES
    ('topup',  30000.00, 30000.00, 'TUP-KL-2026-001', 'Opening balance top-up',          now() - interval '90 days'),
    ('debit',   2500.00, 27500.00, NULL::text,         'Weekly fuel debits',              now() - interval '85 days'),
    ('debit',   3200.00, 24300.00, NULL::text,         'Weekly fuel debits',              now() - interval '75 days'),
    ('debit',   2800.00, 21500.00, NULL::text,         'Weekly fuel debits',              now() - interval '65 days'),
    ('topup',  15000.00, 36500.00, 'TUP-KL-2026-002', 'February monthly top-up',         now() - interval '55 days'),
    ('debit',   3100.00, 33400.00, NULL::text,         'Weekly fuel debits',              now() - interval '50 days'),
    ('debit',   4200.00, 29200.00, NULL::text,         'Weekly fuel debits',              now() - interval '40 days'),
    ('debit',   3500.00, 25700.00, NULL::text,         'Weekly fuel debits',              now() - interval '30 days'),
    ('topup',   5000.00, 30700.00, 'TUP-KL-2026-003', 'Emergency top-up',                now() - interval '20 days'),
    ('debit',   4100.00, 26600.00, NULL::text,         'Weekly fuel debits',              now() - interval '15 days'),
    ('debit',   5200.00, 21400.00, NULL::text,         'Weekly fuel debits',              now() - interval '10 days'),
    ('debit',   2950.00, 18450.00, NULL::text,         'Weekly fuel debits',              now() - interval '3 days')
  ) AS e(type, amount_myr, balance_after_myr, reference, note, created_at)
WHERE w.fleet_company_id = '20000000-0000-0000-0000-000000000001';

-- ─── MegaTrans (fleet_2, balance: 42,300) ─────────────────────────────────────
INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
SELECT w.id, e.type::ledger_type, e.amount_myr, e.balance_after_myr, e.reference, e.note, e.created_at
FROM wallet_accounts w,
  (VALUES
    ('topup',  50000.00, 50000.00, 'TUP-MT-2026-001', 'Q1 fleet fund allocation',        now() - interval '90 days'),
    ('debit',   2800.00, 47200.00, NULL::text,         'Weekly fuel debits',              now() - interval '80 days'),
    ('debit',   3200.00, 44000.00, NULL::text,         'Weekly fuel debits',              now() - interval '70 days'),
    ('topup',   8000.00, 52000.00, 'TUP-MT-2026-002', 'Mid-month replenishment',         now() - interval '55 days'),
    ('debit',   3100.00, 48900.00, NULL::text,         'Weekly fuel debits',              now() - interval '45 days'),
    ('debit',   4200.00, 44700.00, NULL::text,         'Weekly fuel debits',              now() - interval '35 days'),
    ('debit',   3800.00, 40900.00, NULL::text,         'Weekly fuel debits',              now() - interval '25 days'),
    ('topup',   5000.00, 45900.00, 'TUP-MT-2026-003', 'Top-up for long-haul routes',     now() - interval '15 days'),
    ('debit',   3600.00, 42300.00, NULL::text,         'Weekly fuel debits',              now() - interval '5 days')
  ) AS e(type, amount_myr, balance_after_myr, reference, note, created_at)
WHERE w.fleet_company_id = '20000000-0000-0000-0000-000000000002';

-- ─── Rapid Courier (fleet_3, balance: 6,750) ──────────────────────────────────
INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
SELECT w.id, e.type::ledger_type, e.amount_myr, e.balance_after_myr, e.reference, e.note, e.created_at
FROM wallet_accounts w,
  (VALUES
    ('topup',  20000.00, 20000.00, 'TUP-RC-2026-001', 'Initial wallet funding',          now() - interval '90 days'),
    ('debit',   2500.00, 17500.00, NULL::text,         'Weekly fuel debits',              now() - interval '75 days'),
    ('debit',   3800.00, 13700.00, NULL::text,         'Weekly fuel debits',              now() - interval '55 days'),
    ('debit',   2950.00, 10750.00, NULL::text,         'Weekly fuel debits',              now() - interval '40 days'),
    ('debit',   4000.00,  6750.00, NULL::text,         'Weekly fuel debits',              now() - interval '20 days')
  ) AS e(type, amount_myr, balance_after_myr, reference, note, created_at)
WHERE w.fleet_company_id = '20000000-0000-0000-0000-000000000003';

-- ─── Northern Freight (fleet_4, balance: 28,900) ──────────────────────────────
INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
SELECT w.id, e.type::ledger_type, e.amount_myr, e.balance_after_myr, e.reference, e.note, e.created_at
FROM wallet_accounts w,
  (VALUES
    ('topup',  40000.00, 40000.00, 'TUP-NF-2026-001', 'Q1 fuel budget allocation',       now() - interval '85 days'),
    ('debit',   3500.00, 36500.00, NULL::text,         'Weekly fuel debits',              now() - interval '70 days'),
    ('debit',   4200.00, 32300.00, NULL::text,         'Weekly fuel debits',              now() - interval '55 days'),
    ('topup',   5000.00, 37300.00, 'TUP-NF-2026-002', 'Route expansion fuel allocation', now() - interval '40 days'),
    ('debit',   4100.00, 33200.00, NULL::text,         'Weekly fuel debits',              now() - interval '30 days'),
    ('debit',   4300.00, 28900.00, NULL::text,         'Weekly fuel debits',              now() - interval '15 days')
  ) AS e(type, amount_myr, balance_after_myr, reference, note, created_at)
WHERE w.fleet_company_id = '20000000-0000-0000-0000-000000000004';

-- ─── Green Mile (fleet_5, balance: 12,100) ────────────────────────────────────
INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
SELECT w.id, e.type::ledger_type, e.amount_myr, e.balance_after_myr, e.reference, e.note, e.created_at
FROM wallet_accounts w,
  (VALUES
    ('topup',  25000.00, 25000.00, 'TUP-GM-2026-001', 'Initial fleet wallet funding',    now() - interval '80 days'),
    ('debit',   3200.00, 21800.00, NULL::text,         'Weekly fuel debits',              now() - interval '65 days'),
    ('debit',   2900.00, 18900.00, NULL::text,         'Weekly fuel debits',              now() - interval '50 days'),
    ('debit',   3800.00, 15100.00, NULL::text,         'Weekly fuel debits',              now() - interval '35 days'),
    ('debit',   3000.00, 12100.00, NULL::text,         'Weekly fuel debits',              now() - interval '10 days')
  ) AS e(type, amount_myr, balance_after_myr, reference, note, created_at)
WHERE w.fleet_company_id = '20000000-0000-0000-0000-000000000005';
