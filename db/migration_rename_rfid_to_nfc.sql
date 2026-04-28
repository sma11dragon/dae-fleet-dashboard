-- Migration: rename rfid_stickers → nfc_stickers, rfid_number → nfc_number
-- Run this against the dae_fleet database before deploying the updated code.

ALTER TABLE rfid_stickers RENAME TO nfc_stickers;
ALTER TABLE nfc_stickers RENAME COLUMN rfid_number TO nfc_number;

ALTER INDEX IF EXISTS idx_rfid_stickers_vehicle       RENAME TO idx_nfc_stickers_vehicle;
ALTER INDEX IF EXISTS idx_rfid_stickers_fleet_company RENAME TO idx_nfc_stickers_fleet_company;
ALTER INDEX IF EXISTS idx_rfid_stickers_status        RENAME TO idx_nfc_stickers_status;
