-- Add country_code to companies for station geo-scoping
-- MY = Malaysia (DAE Energy, PetroMas, PETROS, XCEL)
-- TH = Thailand (PTT, Bangchak, Caltex TH)

ALTER TABLE companies ADD COLUMN IF NOT EXISTS country_code CHAR(2) NOT NULL DEFAULT 'MY';

UPDATE companies SET country_code = 'TH' WHERE id IN (
  '10000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000006',
  '10000000-0000-0000-0000-000000000007'
);
