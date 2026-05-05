# Thai Localisation & Content Migration Plan

**Project:** DAE Fleet Dashboard → Thai language + Thai demo content  
**Target URL:** https://fleet.daeit.com.sg  
**Last updated:** 2026-05-05

---

## Decisions Log

| # | Decision |
|---|----------|
| Currency | THB when logged in as Thai user; MYR for others |
| Company | Flash Express (logo to be provided by user) |
| Drivers | ~50, Thai names |
| Vehicles | ~80, Thai plate format (e.g. กข 1234 กรุงเทพฯ) |
| Stations | 50–70, PTT / Bangchak / Caltex, Thai + English names, GPS + fuel sensor data |
| Station cities | Bangkok, Laem Chabang, Map Ta Phut, Chiang Rai, Nong Khai, Mukdahan, Aranyaprathet, Hat Yai/Sadao, Ranong, Udon Thani, Khon Kaen |
| Transaction history | 3 months back |
| Subsidy module | Replace KPDN with Thai 2026 programs (see below) |
| Seed delivery | seed script (TypeScript or JS) |
| Station names | Thai script + English transliteration |

### Thai Subsidy Programs (replacing KPDN)
1. Thai Help Thai Plus — 1,000 THB/month × 4 months, 60% co-payment
2. Thai Helps Thai — discounted goods, 100 THB coupons, district offices
3. Mobile Grocery Trucks — fuel subsidies for small operators
4. Digital Wallet Program — 10,000 THB/person via PromptPay
5. Half-Half Thai Travel — 50% accommodation subsidy
6. Emergency Stimulus Package (SMEs & Energy) — 20B THB low-interest loans + fuel/transport subsidies

### Fuel Products by Brand
| Brand | Products |
|-------|----------|
| PTT | GASOHOL 91, GASOHOL 95, GASOHOL E20, GASOHOL E85, DIESEL B7, Hi-Diesel B10, Hi Premium Diesel |
| Bangchak | Gasohol 91, Gasohol 95, Gasohol E20, Hi Diesel B7, Diesel B10 |
| Caltex | Unleaded 91, Unleaded 95, Diesel, Delo 400 (commercial) |

---

## SESSION A — Thai Language Translation

- [ ] **A1** Create `messages/th.json` (translate en.json → Thai; keep technical terms, brand names, fuel product names, person name placeholders in English)
- [ ] **A2** Update `i18n/request.ts` — add `'th'` to LOCALES array
- [ ] **A3** Update `components/layout/LanguageSwitcher.tsx` — add `{ code: "th", label: "ไทย", full: "ภาษาไทย" }`
- [ ] **A4** Add `"th": "ภาษาไทย"` to the `language` section in `en.json`, `zh.json`, and `th.json`
- [ ] **A5** Verify build compiles (`npm run build`)
- [ ] **A6** Smoke-test: switch to Thai in browser, check all major pages

---

## SESSION B — Thai Demo Content (Seed Script)

### B1 — Seed Script Scaffold
- [ ] Create `scripts/seed-thai.ts` with DB connection boilerplate
- [ ] Add `tsx` / `ts-node` run command to package.json if not present

### B2 — Company & Users
- [ ] Insert Flash Express company record
- [ ] Create accounts: 1× Super Admin, 1× Company Admin, 1× Fleet Admin, 1× Fleet Manager, 50× Driver (Thai names, Thai phone format +66)
- [ ] Set currency preference field to THB for all Thai accounts (or flag company as THB)

### B3 — Stations (50–70)
- [ ] Research & confirm GPS coordinates for PTT stations (target 25–30)
- [ ] Research & confirm GPS coordinates for Bangchak stations (target 15–20)
- [ ] Research & confirm GPS coordinates for Caltex stations (target 10–15)
- [ ] Insert stations with Thai + English names, brand, address, lat/lng
- [ ] Mark all stations as fuel-sensor-equipped

### B4 — Vehicles (80)
- [ ] Generate 80 vehicles: mix of trucks (Isuzu, Hino, Mitsubishi Fuso) and vans (Toyota Hiace, Nissan NV350)
- [ ] Thai plate numbers by province (BKK, Chon Buri, Chiang Rai, Nong Khai, Songkhla, etc.)
- [ ] Assign fuel types per vehicle (GASOHOL 95 or DIESEL B7/B10)
- [ ] Assign to Flash Express fleet

### B5 — Drivers (50)
- [ ] Thai full names (first + last), Thai IC format (13-digit national ID), +66 phone
- [ ] Assign primary vehicle per driver
- [ ] Set daily fuel and spend limits in THB

### B6 — Transactions (3 months)
- [ ] Generate realistic transaction history: ~3–5 fills/vehicle/week
- [ ] Use actual station GPS, correct fuel types per vehicle
- [ ] Mix of OK, anomaly, and subsidy-eligible transactions
- [ ] Amounts in THB (GASOHOL ~41–45 THB/L, DIESEL ~33–36 THB/L)

### B7 — Fuel Sensor Data
- [ ] Generate IoT sensor readings for all 80 vehicles (continuous fuel level curve)
- [ ] Include drain events, unrecorded refills for realism

### B8 — Subsidy Module Rename
- [ ] Update subsidy UI labels from KPDN references → Thai program names
- [ ] Update `messages/th.json` subsidy section with Thai program terminology
- [ ] Update `messages/en.json` subsidy section (Thai-context English)

### B9 — Flash Express Branding
- [ ] Wait for user to drop logo into folder
- [ ] Insert logo URL into company branding record
- [ ] Set brand colors (Flash Express orange: #FF6600 approx)

### B10 — THB Currency Switching
- [ ] Confirm how currency label is stored (DB field or hardcoded in translations)
- [ ] If hardcoded in translations: th.json already uses THB labels
- [ ] If DB-driven: add `currency` field to company or wallet table

---

## Open Questions
- [ ] Flash Express logo format/path (user to provide)
- [ ] Does DB schema have a `currency` column on company/wallet? (check before B10)
- [ ] Does DB schema have a `country` column on stations? (needed for GPS search)
- [ ] Confirm `seed-thai.ts` should be **additive** (add to existing data) or **replace** (wipe + reseed)

---

## Status
- Session A: 🔲 Not started  
- Session B: 🔲 Not started (blocked on A)
