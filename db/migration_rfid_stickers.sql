-- Migration: nfc_stickers table + vehicles.active_sticker_id
-- Status transitions: registered → active → destroyed (irreversible)

CREATE TABLE IF NOT EXISTS nfc_stickers (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nfc_number      VARCHAR(64) UNIQUE NOT NULL,
    vehicle_id       UUID REFERENCES vehicles(id) ON DELETE SET NULL,
    fleet_company_id UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
    status           VARCHAR(20) NOT NULL DEFAULT 'registered'
                     CHECK (status IN ('registered', 'active', 'destroyed')),
    registered_by    UUID REFERENCES users(id) ON DELETE SET NULL,
    registered_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    activated_at     TIMESTAMPTZ,
    destroyed_at     TIMESTAMPTZ,
    destroy_reason   TEXT,
    notes            TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nfc_stickers_vehicle
    ON nfc_stickers (vehicle_id);

CREATE INDEX IF NOT EXISTS idx_nfc_stickers_fleet_company
    ON nfc_stickers (fleet_company_id);

CREATE INDEX IF NOT EXISTS idx_nfc_stickers_status
    ON nfc_stickers (fleet_company_id, status);

ALTER TABLE vehicles
    ADD COLUMN IF NOT EXISTS active_sticker_id UUID REFERENCES nfc_stickers(id) ON DELETE SET NULL;
