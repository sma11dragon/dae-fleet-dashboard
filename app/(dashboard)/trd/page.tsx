"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  BookOpen, ExternalLink, AlertTriangle, CheckCircle2,
  Smartphone, Server, Shield, Tag, Truck, Users,
  Search, Database, Zap, Globe, Lock, ChevronRight,
  Wifi, CreditCard, Landmark, FileText, Eye,
  LayoutDashboard, Bell, TrendingUp, BarChart3,
  ArrowRight, Circle, Package, Cpu, MapPin,
  AlertCircle, Info, Layers, ZoomIn, X,
} from "lucide-react";
import { MermaidDiagram } from "@/components/trd/MermaidDiagram";

// ─── Data ────────────────────────────────────────────────────────────────────

const SECTIONS = [
  { id: "overview",       label: "Overview",                   zhLabel: "概述" },
  { id: "architecture",   label: "System Architecture",        zhLabel: "系统架构" },
  { id: "actors",         label: "Actors & Devices",           zhLabel: "角色与设备" },
  { id: "modules",        label: "Module Catalogue",           zhLabel: "模块目录" },
  { id: "assignments",    label: "Driver–Vehicle Assignment",  zhLabel: "司机–车辆分配" },
  { id: "rules",          label: "Velocity Rules Engine",      zhLabel: "速率规则引擎" },
  { id: "nfc",            label: "NFC Sticker Lifecycle",      zhLabel: "NFC 贴纸生命周期" },
  { id: "fleet-card-api", label: "Fleet Card API",             zhLabel: "Fleet Card API" },
  { id: "integrations",   label: "Integration Specs",          zhLabel: "集成规格" },
  { id: "db-schema",      label: "Database Schema",            zhLabel: "数据库结构" },
  { id: "team",           label: "Team Responsibilities",      zhLabel: "团队职责" },
  { id: "open-questions", label: "Open Questions",             zhLabel: "待解问题" },
  { id: "onboarding",     label: "Customer Onboarding",        zhLabel: "客户上线清单" },
];

const MODULES = [
  { num: 1,  name: "Core Fleet Tracking",           status: "live",     hardware: "OBD dongle or GPS tracker",          tables: ["vehicles","drivers","gps_pings"],               depends: [],           page: "/fleet/vehicles",     zhName: "核心车队追踪" },
  { num: 2,  name: "Driver Mobile App",             status: "built",    hardware: "Android/iOS, NFC capability",        tables: ["users","drivers"],                             depends: [1],          page: "/fleet/drivers",      zhName: "司机移动应用" },
  { num: 3,  name: "NFC Vehicle Sticker",           status: "live",     hardware: "Passive tamper-evident NFC tag",     tables: ["nfc_stickers","vehicles"],                    depends: [2],          page: "/fleet/vehicles",     zhName: "NFC 车辆贴纸" },
  { num: 4,  name: "Fleet Card (Digital)",          status: "built",    hardware: "— (CMS account only)",               tables: ["users","wallet_accounts"],                     depends: [2],          page: "/fleet/wallet",       zhName: "数字油卡" },
  { num: 5,  name: "Sunmi EDC Terminal",            status: "built",    hardware: "Sunmi P3 device per cashier",        tables: ["— (POS-side)"],                               depends: [4,3],        page: null,                  zhName: "Sunmi EDC 终端" },
  { num: 6,  name: "Station POS Integration",       status: "planned",  hardware: "POS API access from station vendor", tables: ["stations","transactions"],                     depends: [5],          page: "/fleet/integrations", zhName: "加油站 POS 对接" },
  { num: 7,  name: "Fuel Level IoT Sensors",        status: "live",     hardware: "Per-vehicle IoT sensor + MQTT gw",   tables: ["iot_events","fuel_dispenser_readings"],        depends: [1],          page: "/fleet/vehicles",     zhName: "燃油 IoT 传感器" },
  { num: 8,  name: "Driver–Vehicle Assignment",     status: "live",     hardware: "— (software only)",                  tables: ["driver_vehicle_assignments"],                  depends: [1],          page: "/fleet/drivers",      zhName: "司机–车辆分配" },
  { num: "8b", name: "Velocity Rules Engine",       status: "live",     hardware: "— (software only)",                  tables: ["velocity_rules","velocity_rule_log"],          depends: [1,"8"],      page: "/fleet/rules",        zhName: "速率规则引擎" },
  { num: 9,  name: "Wallet + Settlement",           status: "live",     hardware: "Payment license or bank partner",    tables: ["wallet_accounts","wallet_ledger"],             depends: [4],          page: "/fleet/wallet",       zhName: "钱包与清算" },
  { num: 10, name: "Subsidy Intelligence / KPDN",   status: "live",     hardware: "KPDN API accreditation",             tables: ["subsidy_claims","subsidy_api_log"],            depends: [1],          page: "/fleet/subsidies",    zhName: "补贴智能 / KPDN" },
  { num: 11, name: "AI Natural Language Query",     status: "live",     hardware: "OpenRouter API key",                 tables: ["ai_query_log","fleet_ai_config"],              depends: ["dashboard"], page: "/fleet/ai",           zhName: "AI 自然语言查询" },
  { num: 12, name: "Cross-Fleet Benchmarks",        status: "live",     hardware: "≥3 fleet companies on platform",     tables: ["benchmark_snapshots"],                         depends: [1],          page: "/fleet/benchmarks",   zhName: "跨车队基准对比" },
  { num: 13, name: "SAP S/4HANA Integration",       status: "planned",  hardware: "SAP RFC credentials",                tables: ["sap_sync_queue"],                              depends: [1],          page: "/fleet/integrations", zhName: "SAP S/4HANA 集成" },
  { num: 14, name: "FPX / DuitNow Payment",         status: "planned",  hardware: "FPX merchant agreement",             tables: ["payment_gateway_log"],                         depends: [9],          page: "/fleet/integrations", zhName: "FPX / DuitNow 支付" },
  { num: 15, name: "LHDN e-Invoice (Peppol)",       status: "planned",  hardware: "Peppol network registration",        tables: ["integration_log"],                             depends: [1],          page: "/fleet/integrations", zhName: "LHDN 电子发票" },
  { num: 16, name: "Multi-Compartment Tanker",      status: "future",   hardware: "Compartment IoT sensors",           tables: ["iot_events","fuel_manifests"],                 depends: [7],          page: null,                  zhName: "多舱油罐车" },
  { num: 17, name: "Driver HOS / Fatigue",          status: "future",   hardware: "OBD continuous motion data",         tables: ["driver_hos_events"],                           depends: [1,2],        page: null,                  zhName: "司机HOS/疲劳驾驶" },
];

const FLEET_CARD_APIS = [
  { category: "Auth",      method: "POST", endpoint: "/auth/isValidUser",           req: "tokenId, deviceCode, loginName, password",     resp: "User primary key (ID)",                  notes: "Terminal startup authentication" },
  { category: "Auth",      method: "POST", endpoint: "/auth/hasPermission",         req: "user_id, func_code",                           resp: "Boolean permission result",              notes: "func_code: refund, change_price, etc." },
  { category: "Fleet",     method: "POST", endpoint: "/fuelcard/login",             req: "cardNum (16 digits), password, store_id",      resp: "Session token / cardId",                 notes: "Driver or cashier login" },
  { category: "Fleet",     method: "POST", endpoint: "/fuelcard/getAccountInfo",    req: "session token",                                resp: "Balance, allowed fuel types, stations, limits", notes: "Returns resolved policy — not raw rules" },
  { category: "Fleet",     method: "POST", endpoint: "/fuelcard/verifyDriverAndVehicle", req: "cardId, nfcNumber",                   resp: "plateNo",                                notes: "Core driver-vehicle pairing check" },
  { category: "Fleet",     method: "POST", endpoint: "/fuelcard/generateLimitQr",   req: "oilInfo (artno), cardId, vehicleInfo (plate), odometer", resp: "Authorised limits QR data",   notes: "Called after verifyDriverAndVehicle" },
  { category: "Products",  method: "POST", endpoint: "/oil/all",                    req: "station context",                              resp: "artno, price, limitType (0/1/2), limitValue", notes: "limitType: 0=none, 1=amount(RM), 2=volume(L)" },
  { category: "Products",  method: "POST", endpoint: "/art/get",                    req: "plu (barcode)",                                resp: "price, wet_flag, shorttext",             notes: "Non-oil product lookup" },
  { category: "Orders",    method: "POST", endpoint: "/order/create",               req: "nozzleNo, grade, additionalRecordFlag, vatCalcType", resp: "Order ID",                       notes: "Non-oil: nozzleNo=-1, grade=null" },
  { category: "Orders",    method: "POST", endpoint: "/order/pay",                  req: "Order ID, payNo, payCode",                     resp: "Payment confirmation",                   notes: "payNo 95=fleet card; payCode=subAccountId" },
  { category: "Orders",    method: "POST", endpoint: "/order/cancel",               req: "Order ID",                                     resp: "Confirmation",                           notes: "Pre-payment cancellation only" },
  { category: "Shift",     method: "POST", endpoint: "/pos/openShift",              req: "Cashier credentials",                          resp: "companyId, stationId",                   notes: "Required for all subsequent calls" },
  { category: "Shift",     method: "POST", endpoint: "/pos/endShift",               req: "Shift ID",                                     resp: "Settlement summary",                     notes: "Triggers shift-end receipt" },
  { category: "Station",   method: "POST", endpoint: "/station/getAutoTransSetting", req: "—",                                          resp: "fuelpoint, nozzleNo, workMode, waitMinute", notes: "workMode: 1=Regular, 2=Auto-settle" },
];

const STATUS_CODES = [
  { code: "1",   meaning: "Success",                          action: "Proceed with transaction" },
  { code: "0",   meaning: "Server Error",                     action: "Show error, offer retry" },
  { code: "201", meaning: "Invalid Token",                    action: "Re-authenticate cashier at terminal" },
  { code: "202", meaning: "Invalid Device (unregistered EDC)",action: "Contact DAE support — device not in CMS" },
  { code: "301", meaning: "MQTT client not connected",        action: "Show connectivity warning, manual fallback" },
  { code: "302", meaning: "FCC (Fuel dispenser) Offline",     action: "Station cannot dispense; alert manager" },
];

const OPEN_QUESTIONS = [
  {
    id: "Q2",
    severity: "resolved",
    question: "What is cardId exactly — a durable account identifier or a short-lived session token?",
    impact: "Sunmi session management design: if short-lived, Sunmi must re-auth periodically. If durable, token revocation strategy needed for lost/stolen cards.",
    owner: "Engineering (legacy CMS team)",
    zhQuestion: "cardId 究竟是持久账户标识符，还是 /fuelcard/login 发放的短效会话 token？",
    answer: "cardId is the unique identifier for a sub-account — neither a session token nor a user-level account ID. It is durable and persists across sessions. Design implication: Sunmi does not need periodic re-auth, but a card revocation strategy (suspend/deactivate sub-account) is required for lost or stolen cards.",
    zhAnswer: "cardId 是子账户的唯一标识符——既不是会话令牌，也不是用户级账户 ID，而是持久存在、跨会话有效的子账户标识。设计含义：Sunmi 无需定期重新认证，但需要为遗失或被盗卡提供卡片吊销机制（暂停/停用子账户）。",
    answeredBy: "SunShine (余涛)",
    answeredAt: "2026-04-27",
  },
  {
    id: "Q3",
    severity: "blocking",
    question: "In Post-POC: what API protocol does the station POS expose for DAE Dashboard to call? (REST? MQTT? Proprietary TCP?) Is this agreed per operator?",
    impact: "Determines whether DAE needs one integration layer or per-operator adapters. Directly blocks Post-POC timeline.",
    owner: "Integration team + Station operators (Petros, Xcel)",
    zhQuestion: "Post-POC 阶段：加油站 POS 对外暴露何种 API 协议？是否已与各运营商（Petros, Xcel）协商确认？",
  },
  {
    id: "Q1",
    severity: "advisory",
    question: "Does legacy CMS HMAC-sign QR payloads? If not, is this a security gap to close in the new Dashboard?",
    impact: "QR payload tampering risk if unsigned.",
    owner: "Engineering",
    zhQuestion: "现有 CMS 是否对 QR 载荷进行 HMAC 签名？若否，新 Dashboard 需补充此安全措施。",
  },
  {
    id: "Q6",
    severity: "advisory",
    question: "Malaysia PDPA: does PII (driver phone, IC number) require encryption at rest or in-country storage only?",
    impact: "DB encryption and data residency architecture decision.",
    owner: "Legal / Engineering",
    zhQuestion: "根据马来西亚 PDPA，驾驶员手机号、身份证号等个人信息是否需要静态加密或仅需境内存储？",
  },
  {
    id: "Q7",
    severity: "advisory",
    question: "Multi-tenant strategy: row-level (all fleets, fleet_company_id scoping) vs. schema-per-tenant?",
    impact: "Scalability and isolation architecture. Current dashboard uses row-level.",
    owner: "Backend",
    zhQuestion: "多租户策略：行级隔离（所有车队共用数据库，fleet_company_id 区分）vs. 每租户独立 schema？",
  },
  {
    id: "Q9",
    severity: "advisory",
    question: "What happens when a driver taps NFC in poor-coverage area and app cannot reach Dashboard? Is an offline pre-authorised QR cache acceptable?",
    impact: "Offline resilience and pre-auth token design.",
    owner: "Engineering / Product",
    zhQuestion: "司机在网络不佳区域 NFC 点击时，应用无法连接 Dashboard，离线预授权 QR 缓存方案是否可行？",
  },
  {
    id: "Q10",
    severity: "advisory",
    question: "payNo: 94 (WeChat/Alipay) and payNo: 97 (member balance) — required for Malaysia fleet customers or inherited from another market?",
    impact: "Payment method scope for Malaysia deployment.",
    owner: "Business / Product",
    zhQuestion: "payNo: 94（微信/支付宝）和 payNo: 97（会员余额）是否适用于马来西亚车队客户？还是从其他市场继承的？",
  },
];

const RULE_TEMPLATES = [
  { key: "station_whitelist",      name: "Allowed Stations",           control: "Only fuel at selected stations",               fields: "Station list (by name or brand)" },
  { key: "station_blacklist",      name: "Blocked Stations",           control: "Cannot fuel at selected stations",             fields: "Station list" },
  { key: "fuel_type_whitelist",    name: "Allowed Fuel Types",         control: "Which fuel products are permitted",            fields: "Multi-select: Diesel, RON95, RON97" },
  { key: "time_window",            name: "Fueling Hours",              control: "When fueling is allowed during the day",       fields: "Start time, End time, Days of week" },
  { key: "daily_txn_count",        name: "Max Transactions / Day",     control: "Cap number of fueling events per day",         fields: "Count + scope (driver / vehicle)" },
  { key: "per_txn_cap",            name: "Max Amount per Transaction", control: "Limit per single fueling event",               fields: "RM cap OR Litres cap (pick one)" },
  { key: "daily_spend_cap",        name: "Daily Spending Cap",         control: "Total cumulative cap per day",                 fields: "RM or Litres" },
  { key: "monthly_spend_cap",      name: "Monthly Spending Cap",       control: "Total cumulative cap per month",               fields: "RM or Litres" },
  { key: "mop_restriction",        name: "Payment Method (MOP)",       control: "Which payment methods are accepted",           fields: "Multi-select: Fleet Card, Cash, e-Wallet" },
  { key: "cooldown_period",        name: "Min. Time Between Fuelings", control: "Minimum hours between two events",             fields: "Hours" },
  { key: "odometer_check",         name: "Odometer Increment Check",   control: "Reject if odometer hasn't increased by min threshold", fields: "Minimum km" },
  { key: "geofence_zone",          name: "Geographic Restriction",     control: "Only allow fueling within defined area",       fields: "Radius + centre, or polygon on map" },
  { key: "driver_assignment_check",name: "Driver–Vehicle Match",       control: "Reject if driver not assigned to vehicle",     fields: "On/Off toggle" },
];

const ACTORS = [
  {
    id: "driver",
    name: "Driver",
    zhName: "司机",
    icon: Smartphone,
    color: "text-sky-400",
    bg: "bg-sky-400/10 border-sky-400/20",
    hardware: "Android/iOS smartphone with DAE Mobile Fleet App, NFC capability",
    identity: "Fleet card account (cardNum 16-digit) + OTP-verified phone number",
    produces: ["nfcNumber (from NFC tap)", "cardId + nfcNumber (auth request)", "odometer reading"],
    consumes: ["QR code (POC stage)", "push notification (Post-POC)", "e-receipt", "transaction history"],
    pages: [{ label: "Driver Dashboard", href: "/driver/dashboard" }],
    zhDesc: "通过手机 NFC 点击贴纸发起加油授权，接收 QR 码或推送通知，查看电子收据和历史记录。",
  },
  {
    id: "nfc",
    name: "NFC Vehicle Sticker",
    zhName: "NFC 车辆贴纸",
    icon: Tag,
    color: "text-violet-400",
    bg: "bg-violet-400/10 border-violet-400/20",
    hardware: "Passive NFC NDEF tag (ISO 14443/15693), tamper-evident adhesive, ~4cm read range",
    identity: "nfcNumber — globally unique vehicle identity token, pre-programmed at factory",
    produces: ["nfcNumber (read by driver phone)"],
    consumes: ["— (passive device, read-only)"],
    pages: [{ label: "Vehicles → NFC Tab", href: "/fleet/vehicles" }],
    zhDesc: "被动 NFC 标签，粘贴于驾驶侧挡风玻璃，防篡改设计（撕除即损毁）。nfcNumber 单独使用无法授权，必须与司机 cardId 配对验证。",
  },
  {
    id: "cashier",
    name: "Cashier / Sunmi EDC",
    zhName: "收银员 / Sunmi EDC",
    icon: Cpu,
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/20",
    hardware: "Sunmi P3 handheld terminal (DAE-deployed), Station POS (fixed, 3rd-party)",
    identity: "Shift login via /auth/isValidUser with cashier credentials + deviceCode",
    produces: ["plateNo confirmation", "final dispensed amount", "shift settlement"],
    consumes: ["QR from driver phone", "Fleet Card API responses", "POS dispenser readings"],
    pages: [],
    zhDesc: "POC 阶段桥接设备：扫描司机手机 QR 码，调用 Fleet Card API 验证身份，在加油站 POS 预设油枪，记录最终加油量。Post-POC 阶段，收银员从正常流程中移除。",
  },
  {
    id: "cms",
    name: "DAE CMS (Cloud Backend)",
    zhName: "DAE CMS（云端后台）",
    icon: Server,
    color: "text-emerald-400",
    bg: "bg-emerald-400/10 border-emerald-400/20",
    hardware: "Next.js 15 + PostgreSQL on VPS (Docker) — migrating from legacy MySQL CMS",
    identity: "fleet.daeit.com.sg — serves Fleet Card API, Driver API, Dashboard API, IoT Ingest",
    produces: ["QR payloads (HMAC-signed, 5-min TTL)", "e-receipts", "resolved policy via getAccountInfo"],
    consumes: ["NFC tap events", "Sunmi EDC calls", "mobile app events", "IoT sensor data"],
    pages: [{ label: "Super Admin", href: "/super/dashboard" }],
    zhDesc: "核心云服务，集认证、策略执行、交易记录、钱包扣款与收据生成于一体。迁移目标：将现有 MySQL CMS 完全合并至 PostgreSQL 的新 Dashboard，实现单一数据库架构。",
  },
  {
    id: "dashboard",
    name: "Fleet Dashboard (Web)",
    zhName: "车队管理后台（Web）",
    icon: LayoutDashboard,
    color: "text-[#4F7EE8]",
    bg: "bg-[#1F3C88]/20 border-[#1F3C88]/40",
    hardware: "Web browser — fleet.daeit.com.sg",
    identity: "Roles: SUPER_ADMIN → COMPANY_ADMIN → FLEET_ADMIN → FLEET_MANAGER → DRIVER",
    produces: ["rule evaluations", "wallet debits", "subsidy exports", "benchmarks", "AI insights"],
    consumes: ["real-time transaction feed", "IoT events", "GPS pings", "policy rules"],
    pages: [
      { label: "Fleet Dashboard", href: "/fleet/dashboard" },
      { label: "Vehicles", href: "/fleet/vehicles" },
      { label: "Rules", href: "/fleet/rules" },
    ],
    zhDesc: "面向管理员和经理的 Web 应用，提供车辆管理、司机管理、交易查看、AI 查询、钱包、补贴追踪、基准对比及策略引擎功能。",
  },
  {
    id: "manager",
    name: "Fleet Manager / Admin",
    zhName: "车队经理 / 管理员",
    icon: Users,
    color: "text-rose-400",
    bg: "bg-rose-400/10 border-rose-400/20",
    hardware: "Web browser (desktop) — does not participate in real-time fueling flow",
    identity: "FLEET_ADMIN (full control) or FLEET_MANAGER (read-heavy, no financial ops)",
    produces: ["velocity rules", "driver assignments", "NFC sticker registrations", "reports"],
    consumes: ["transaction feed", "alerts", "benchmark scores", "AI coaching tips"],
    pages: [
      { label: "Fleet Dashboard", href: "/fleet/dashboard" },
      { label: "Transactions", href: "/fleet/transactions" },
      { label: "Alerts", href: "/fleet/alerts" },
    ],
    zhDesc: "通过 Dashboard 监控加油结果、配置规则、管理司机与车辆，不直接参与实时加油流程。",
  },
];

const DB_TABLES = [
  { name: "users",                    desc: "Platform accounts — all roles",         key_cols: ["id UUID PK", "role VARCHAR", "fleet_company_id UUID FK"], moat: null },
  { name: "fleet_companies",          desc: "Fleet company tenants",                 key_cols: ["id UUID PK", "company_id UUID FK", "name VARCHAR"],       moat: null },
  { name: "vehicles",                 desc: "Vehicle registry with IoT + NFC refs",  key_cols: ["id UUID PK", "plate VARCHAR UNIQUE", "active_sticker_id UUID FK", "last_lat/lng FLOAT"], moat: null },
  { name: "drivers",                  desc: "Driver profiles linked to user accounts",key_cols: ["id UUID PK", "user_id UUID FK", "employee_id VARCHAR"],  moat: null },
  { name: "transactions",             desc: "Fuel transaction ledger",               key_cols: ["id UUID PK", "liters FLOAT", "total_myr FLOAT", "fueled_at TIMESTAMPTZ", "receipt_no VARCHAR"], moat: null },
  { name: "driver_vehicle_assignments",desc: "Many-to-many driver↔vehicle links",   key_cols: ["driver_id UUID FK", "vehicle_id UUID FK", "valid_from/until TIMESTAMPTZ", "is_primary BOOL"], moat: null },
  { name: "nfc_stickers",            desc: "NFC sticker registry — status machine", key_cols: ["nfc_number VARCHAR UNIQUE", "vehicle_id UUID FK", "status VARCHAR CHECK", "destroyed_at TIMESTAMPTZ"], moat: null },
  { name: "velocity_rules",           desc: "Fueling control rules (DSL in JSONB)", key_cols: ["conditions JSONB", "scope VARCHAR", "action VARCHAR", "is_active BOOL"], moat: null },
  { name: "velocity_rule_log",        desc: "Every rule evaluation — audit trail",   key_cols: ["rule_id UUID FK", "result VARCHAR", "context_snapshot JSONB", "evaluated_at TIMESTAMPTZ"], moat: null },
  { name: "wallet_accounts",          desc: "Fleet wallet balances",                 key_cols: ["fleet_company_id UUID FK", "balance NUMERIC", "currency VARCHAR"],  moat: "Moat 1" },
  { name: "wallet_ledger",            desc: "Immutable wallet transaction log",      key_cols: ["wallet_id UUID FK", "amount NUMERIC", "type VARCHAR", "reference VARCHAR"], moat: "Moat 1" },
  { name: "subsidy_claims",           desc: "KPDN diesel subsidy claim records",     key_cols: ["vehicle_id UUID FK", "litres_claimed FLOAT", "status VARCHAR", "kpdn_ref VARCHAR"], moat: "Moat 2" },
  { name: "benchmark_snapshots",      desc: "Cross-fleet efficiency snapshots",      key_cols: ["fleet_company_id UUID FK", "period VARCHAR", "metrics JSONB"],      moat: "Moat 3" },
  { name: "iot_events",               desc: "IoT sensor readings + drain/refill events", key_cols: ["vehicle_id UUID FK", "event_type VARCHAR", "value FLOAT", "recorded_at TIMESTAMPTZ"], moat: null },
  { name: "gps_pings",                desc: "GPS location history",                  key_cols: ["vehicle_id UUID FK", "lat/lng FLOAT", "speed FLOAT", "recorded_at TIMESTAMPTZ"], moat: null },
  { name: "stations",                 desc: "Fuel station registry",                 key_cols: ["id UUID PK", "name VARCHAR", "lat/lng FLOAT", "fleet_company_id UUID FK"], moat: null },
  { name: "alerts",                   desc: "Policy violation + anomaly alerts",     key_cols: ["fleet_company_id UUID FK", "type VARCHAR", "severity VARCHAR", "acknowledged BOOL"], moat: null },
];

const TEAM_MATRIX = [
  { team: "Backend / API",    color: "bg-sky-400/15 text-sky-300",     owns: ["Fleet Card API (/fuelcard/*, /auth/*, /order/*)", "Auth service (NextAuth v5)", "Rule evaluator (lib/rule-engine.ts)", "Wallet + settlement", "IoT ingest (/api/ingest/*)"], sections: "Parts 5, 6, 7, 8, 9, 10" },
  { team: "Frontend / Dashboard", color: "bg-violet-400/15 text-violet-300", owns: ["All /fleet/* UI pages (14 overview + 3 detail)", "VehicleDrawer, TargetSelector, RoleBadge shared components", "AskDAE chat UI", "i18n (next-intl, EN+ZH live)"], sections: "Parts 3, 5, 6, 7, 11" },
  { team: "Hardware / IoT",   color: "bg-amber-400/15 text-amber-300", owns: ["Sunmi EDC terminal firmware + Fleet Card API consumption", "NFC sticker manufacturing + nfcNumber encoding", "OBD/GPS tracker provisioning", "MQTT FCC integration at depot sites"], sections: "Parts 3, 7, 8" },
  { team: "Integration",      color: "bg-emerald-400/15 text-emerald-300", owns: ["SAP RFC connector", "KPDN / LHDN Peppol API", "FPX / DuitNow / TnG payment gateways", "Per-operator Station POS adapter (Post-POC, Q3)"], sections: "Parts 9, 12" },
  { team: "DevOps",           color: "bg-rose-400/15 text-rose-300",   owns: ["Docker + nginx on VPS", "Cloudflare DNS + WAF (fleet.daeit.com.sg)", "GitHub Actions CI/CD", "PostgreSQL + Redis ops", "Certbot SSL"], sections: "Parts 2, 10" },
  { team: "Customer / Ops",   color: "bg-orange-400/15 text-orange-300", owns: ["Fleet Admin onboarding (NFC sticker provisioning, driver setup)", "Sunmi EDC deployment at stations", "Shift training for cashiers", "UAT sign-off per module"], sections: "Parts 4, 13" },
];

const ECOSYSTEM_DIAGRAM = `flowchart LR
    subgraph FORECOURT["⛽  Fuel Station Forecourt"]
        NFC["🏷️ NFC Sticker\\nnfcNumber"] --> APP["📱 Driver Phone\\nDAE Mobile Fleet App"]
        APP -->|"cardId + nfcNumber\\n(HTTPS)"| CMS
        CMS -->|"QR payload\\n5-min TTL"| APP
        APP -->|"show QR"| EDC["📟 Cashier\\nSunmi EDC"]
        EDC -->|"verify + limits"| CMS
        EDC --> POS["🖥️ Station POS"]
        POS -->|"MQTT/TCP"| PUMP["⛽ Fuel Dispenser\\n(FCC)"]
        PUMP -->|"final amount"| POS
        POS --> EDC
        EDC -->|"order/pay"| CMS
    end
    subgraph CLOUD["☁️  DAE Cloud (fleet.daeit.com.sg)"]
        CMS["DAE CMS\\nFleet Card API\\n+ Dashboard API"]
        DB[(PostgreSQL)]
        CMS <--> DB
    end
    CMS -->|"e-receipt push"| APP
    CMS <-->|"analytics"| DASH["🌐 Fleet Dashboard\\nfleet.daeit.com.sg"]
    CMS <-->|"KPDN / LHDN / SAP"| GOV["🏛️ Gov APIs\\n+ SAP S/4HANA"]
`;

const NFC_STATE_DIAGRAM = `stateDiagram-v2
    direction LR
    [*] --> registered : Fleet Admin registers nfcNumber in Dashboard
    registered --> active : Admin confirms physical deployment to vehicle
    active --> destroyed : Admin marks destroyed (damage / theft / vehicle sold)
    destroyed --> [*]
    note right of registered
        nfcNumber locked to vehicle
        Cannot be reassigned
    end note
    note right of destroyed
        Permanent — no re-activation
        Transaction history preserved
    end note
`;

const RULE_EVAL_DIAGRAM = `flowchart TD
    REQ["🔐 Auth Request\\ncardId + nfcNumber\\nstationId + fuelType + timestamp"] --> RESOLVE["Resolve driver + vehicle\\n(DB lookup)"]
    RESOLVE --> FETCH["Fetch active rules\\n(Redis cache, TTL=30s)"]
    FETCH --> FILTER["Filter by scope:\\nfleet | driver | vehicle | pair"]
    FILTER --> SORT["Sort by priority:\\npair > driver > vehicle > fleet"]
    SORT --> EVAL["Evaluate conditions\\nagainst transaction context"]
    EVAL --> DENY{Any DENY rule\\ntriggered?}
    DENY -->|Yes| REJECT["❌ Reject\\nreturn rule_id + reason_message"]
    DENY -->|No| APPROVAL{REQUIRE_APPROVAL\\ntriggered?}
    APPROVAL -->|Yes| HOLD["⏳ Hold transaction\\nnotify Fleet Manager"]
    APPROVAL -->|No| PASS{Any WARN?}
    PASS -->|Yes| NOTIFY["⚠️ Authorise + Alert\\nFleet Manager notified"]
    PASS -->|No| ALLOW["✅ Authorise\\nreturn limits: maxAmount, fuelType"]
    REJECT --> LOG["📋 Log to velocity_rule_log"]
    HOLD --> LOG
    NOTIFY --> LOG
    ALLOW --> LOG
`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function SectionAnchor({ id }: { id: string }) {
  return <div id={id} className="scroll-mt-4" />;
}

function SectionHeader({
  title, zhTitle, description, zhDesc, icon: Icon, colorClass = "text-primary",
}: {
  title: string; zhTitle?: string; description?: string; zhDesc?: string;
  icon?: React.ElementType; colorClass?: string;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-1">
        {Icon && <Icon className={`w-5 h-5 ${colorClass}`} />}
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
        {zhTitle && <span className="text-sm text-muted-foreground ml-1 font-noto-sc">/ {zhTitle}</span>}
      </div>
      {description && <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>}
      {zhDesc && <p className="text-sm text-muted-foreground mt-1 leading-relaxed font-noto-sc">{zhDesc}</p>}
    </div>
  );
}

function DashboardLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/25 hover:bg-primary/25 transition-colors"
    >
      <ExternalLink className="w-3 h-3" />
      {label}
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    live:    "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
    built:   "bg-sky-500/15 text-sky-400 border-sky-500/25",
    planned: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    future:  "bg-slate-500/15 text-slate-400 border-slate-500/25",
  };
  const labels: Record<string, string> = { live: "Live", built: "Built", planned: "Planned", future: "Future" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${map[status] ?? map.planned}`}>
      {labels[status] ?? status}
    </span>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-white/8 bg-white/3 ${className}`}>
      {children}
    </div>
  );
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="rounded-lg bg-white/5 border border-white/12 p-4 text-xs text-slate-300 font-mono overflow-x-auto leading-relaxed">
      {children}
    </pre>
  );
}

// ─── NFC State Machine diagram ────────────────────────────────────────────────

function NfcStateMachine({ size }: { size: "sm" | "lg" }) {
  const lg = size === "lg";
  const p = lg ? { box: "px-5 py-3", dot: "w-2.5 h-2.5", label: "text-sm", note: "text-xs", noteP: "p-4", arrow: "w-8", cap: "w-5 h-5", capLabel: "text-[11px]", arrowLabel: "text-[11px]", gap: "gap-6" }
                : { box: "px-3 py-2", dot: "w-2 h-2",   label: "text-[11px]", note: "text-[11px]", noteP: "p-3", arrow: "w-5", cap: "w-3.5 h-3.5", capLabel: "text-[10px]", arrowLabel: "text-[10px]", gap: "gap-3" };

  const states = [
    { key: "registered", label: "REGISTERED", color: "border-amber-400 bg-amber-400/10 text-amber-300",   dot: "bg-amber-400",   arrowLabel: "register",  note: "nfcNumber locked to vehicle. Cannot be reassigned." },
    { key: "active",     label: "ACTIVE",      color: "border-emerald-400 bg-emerald-400/10 text-emerald-300", dot: "bg-emerald-400", arrowLabel: "deploy",    note: "One per vehicle. NFC tap validated here." },
    { key: "destroyed",  label: "DESTROYED",   color: "border-red-400 bg-red-400/10 text-red-300",        dot: "bg-red-400",     arrowLabel: "destroy",   note: "Permanent — no re-activation. History preserved." },
  ];

  const Arrow = ({ label }: { label: string }) => (
    <div className="flex flex-col items-center shrink-0">
      <span className={`${p.arrowLabel} text-muted-foreground mb-1`}>{label}</span>
      <div className="flex items-center">
        <div className={`${p.arrow} h-px bg-muted-foreground/40`} />
        <div className="w-0 h-0 border-t-[4px] border-t-transparent border-b-[4px] border-b-transparent border-l-[6px] border-l-muted-foreground/40" />
      </div>
    </div>
  );

  return (
    <div className={`flex flex-col ${p.gap}`}>
      {/* Flow row — fits page width */}
      <div className="flex items-center justify-between w-full">
        {states.map((s, i) => (
          <div key={s.key} className="contents">
            <div className={`rounded-xl border-2 ${s.color} ${p.box} flex flex-col items-center gap-1 shrink-0`}>
              <div className={`${p.dot} rounded-full ${s.dot}`} />
              <span className={`${p.label} font-bold tracking-wide whitespace-nowrap`}>{s.label}</span>
            </div>
            {i < states.length - 1 && <Arrow label={states[i + 1].arrowLabel} />}
          </div>
        ))}
      </div>

      {/* Notes row */}
      <div className="grid grid-cols-3 gap-3">
        {states.map((s) => (
          <div key={s.key} className={`rounded-lg border border-white/8 bg-white/[0.03] ${p.noteP}`}>
            <div className="flex items-center gap-2 mb-1.5">
              <div className={`${p.dot} rounded-full ${s.dot} shrink-0`} />
              <span className={`${p.note} font-semibold ${s.color.split(" ")[2]}`}>{s.label}</span>
            </div>
            <p className={`${p.note} text-muted-foreground leading-relaxed`}>{s.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TRDPage() {
  const locale = useLocale();
  const [activeSection, setActiveSection] = useState("overview");
  const [apiSearch, setApiSearch] = useState("");
  const [showZh, setShowZh] = useState(false);
  const [nfcZoom, setNfcZoom] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Sync ZH toggle with app locale so TopBar language switcher works
  useEffect(() => {
    setShowZh(locale === "zh");
  }, [locale]);

  // IntersectionObserver to track active section
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 }
    );
    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const filteredApis = FLEET_CARD_APIS.filter(
    (a) =>
      apiSearch === "" ||
      a.endpoint.toLowerCase().includes(apiSearch.toLowerCase()) ||
      a.category.toLowerCase().includes(apiSearch.toLowerCase()) ||
      a.notes.toLowerCase().includes(apiSearch.toLowerCase())
  );

  return (
    <div className="flex gap-6 min-h-full">
      {/* ── Left TOC ───────────────────────────────────────────────────────── */}
      <aside className="w-52 shrink-0 sticky top-0 self-start pt-2">
        <div className="rounded-xl border border-white/8 bg-white/3 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 px-2 mb-3">
            Contents
          </p>
          <nav className="space-y-0.5">
            {SECTIONS.map((s, i) => (
              <button
                key={s.id}
                onClick={() => scrollTo(s.id)}
                className={`w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-all ${
                  activeSection === s.id
                    ? "bg-primary/20 text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                }`}
              >
                <span className="w-5 text-[10px] opacity-40 font-mono shrink-0">{i + 1}</span>
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </nav>

          {/* ZH toggle */}
          <div className="mt-4 pt-3 border-t border-white/8">
            <button
              onClick={() => setShowZh((v) => !v)}
              className={`w-full text-xs px-3 py-1.5 rounded-lg border transition-all ${
                showZh
                  ? "bg-primary/20 text-primary border-primary/30 font-medium"
                  : "border-white/10 text-muted-foreground hover:text-foreground"
              }`}
            >
              {showZh ? "EN+ZH ✓" : "Show 中文"}
            </button>
          </div>

          {/* Quick stats */}
          <div className="mt-3 space-y-1.5 pt-3 border-t border-white/8">
            {[
              { label: "Modules", value: "17" },
              { label: "API routes", value: "80+" },
              { label: "Roles", value: "5" },
              { label: "DB tables", value: "17+" },
            ].map((s) => (
              <div key={s.label} className="flex items-center justify-between px-2">
                <span className="text-[11px] text-muted-foreground">{s.label}</span>
                <span className="text-[11px] font-semibold text-foreground">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Companion docs */}
        <div className="mt-3 rounded-xl border border-white/8 bg-white/3 p-3 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 px-1 mb-2">Companions</p>
          {[
            { label: "Fleet Dashboard", href: "/fleet/dashboard" },
            { label: "Rules Page", href: "/fleet/rules" },
            { label: "Vehicles", href: "/fleet/vehicles" },
            { label: "Integrations", href: "/fleet/integrations" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
              <ExternalLink className="w-3 h-3 shrink-0" />
              {l.label}
            </Link>
          ))}
        </div>
      </aside>

      {/* ── Main content ───────────────────────────────────────────────────── */}
      <div ref={contentRef} className="flex-1 min-w-0 space-y-14 pb-24">

        {/* ── Page header ─────────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-white/8 bg-gradient-to-br from-[#1F3C88]/30 to-[#0A0F1E]/30 p-8">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-foreground">Technical Requirements Document</h1>
                  <p className="text-sm text-muted-foreground">DAE Digital Fleet Platform — Malaysia Market</p>
                </div>
              </div>
              {showZh && <p className="text-sm text-muted-foreground font-noto-sc mt-1">技术需求文档 — DAE Digital Fleet 平台（马来西亚市场）</p>}
            </div>
            <div className="flex flex-col gap-1 text-xs text-muted-foreground">
              <span><strong className="text-foreground">Version:</strong> 1.0 Draft</span>
              <span><strong className="text-foreground">Updated:</strong> 2026-04-26</span>
              <span><strong className="text-foreground">Status:</strong> Sessions 1–23 complete</span>
              <span><strong className="text-foreground">Scope:</strong> Malaysia (Petros, Xcel, RapidKL)</span>
            </div>
          </div>

          {/* Stats bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            {[
              { label: "Modules", value: "17", sub: "4 live Priorities", color: "text-emerald-400" },
              { label: "API Routes", value: "80+", sub: "Fleet Card + Dashboard", color: "text-sky-400" },
              { label: "User Roles", value: "5", sub: "SUPER → DRIVER", color: "text-violet-400" },
              { label: "Open Questions", value: "6", sub: "1 BLOCKING · 1 resolved", color: "text-amber-400" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-white/5 border border-white/8 px-4 py-3">
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs font-medium text-foreground mt-0.5">{s.label}</p>
                <p className="text-[11px] text-muted-foreground">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            § 1 — OVERVIEW
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="overview" />
          <SectionHeader
            title="1. Overview"
            zhTitle={showZh ? "概述" : undefined}
            icon={BookOpen}
            description="DAE Digital Fleet replaces physical fuel cards with a mobile-first, NFC-enabled identity system connecting drivers, fuel stations, and fleet back-offices through a central management platform."
            zhDesc={showZh ? "DAE Digital Fleet 以移动优先、NFC 赋能的身份系统替代实体油卡，将司机、加油站和车队后台通过统一管理平台互联互通。" : undefined}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" /> For Engineering Teams
                {showZh && <span className="text-sm text-muted-foreground font-noto-sc">（工程团队使用指南）</span>}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                This TRD is structured modularly. Pick the sections relevant to your workstream. All schemas, API contracts, and open questions are cross-referenced with the live Dashboard pages linked throughout.
              </p>
              {showZh && <p className="text-sm text-muted-foreground font-noto-sc leading-relaxed">本文档按模块结构编写，各团队按需选取相关章节。所有 Schema、API 契约及待解问题均与实时 Dashboard 页面交叉引用。</p>}
              <div className="mt-3 space-y-1">
                {[
                  { team: "Backend / API", sections: "Parts 5, 6, 7, 8, 9, 10" },
                  { team: "Frontend", sections: "Parts 3, 5, 6, 7, 11" },
                  { team: "Hardware / IoT", sections: "Parts 3, 7, 8" },
                  { team: "Integration", sections: "Parts 9, 12" },
                  { team: "DevOps", sections: "Parts 2, 10" },
                ].map((r) => (
                  <div key={r.team} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{r.team}</span>
                    <span className="text-foreground font-mono">{r.sections}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" /> Two Delivery Stages
                {showZh && <span className="text-sm text-muted-foreground font-noto-sc">（两个交付阶段）</span>}
              </h3>
              <div className="space-y-3">
                <div className="rounded-lg bg-sky-500/8 border border-sky-500/15 p-3">
                  <p className="text-xs font-semibold text-sky-400 mb-1">POC Stage — With Cashier</p>
                  <p className="text-xs text-muted-foreground">Driver taps NFC → QR on phone → cashier scans Sunmi EDC → cashier presets POS → pump unlocked → cashier records final amount.</p>
                  {showZh && <p className="text-sm text-muted-foreground font-noto-sc mt-1">司机 NFC 点击 → 手机显示 QR → 收银员扫描 Sunmi EDC → 收银员在 POS 预设油枪 → 加油完成 → 收银员录入实际金额。</p>}
                </div>
                <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/15 p-3">
                  <p className="text-xs font-semibold text-emerald-400 mb-1">Post-POC — API Integrated</p>
                  <p className="text-xs text-muted-foreground">Driver taps NFC → DAE CMS calls Station POS API directly → push notification → driver walks to pump → cashier removed from normal flow.</p>
                  {showZh && <p className="text-sm text-muted-foreground font-noto-sc mt-1">司机 NFC 点击 → DAE CMS 直接调用加油站 POS API → 推送通知 → 司机走向油枪 → 正常流程中无需收银员。</p>}
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 2 — SYSTEM ARCHITECTURE
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="architecture" />
          <SectionHeader
            title="2. System Architecture"
            zhTitle={showZh ? "系统架构" : undefined}
            icon={Globe}
            description="Three-layer architecture: Edge (NFC/IoT) → Application (Mobile App + Sunmi EDC) → Integration (Gov APIs/SAP). All layers converge at the Fleet Dashboard on a single PostgreSQL database."
            zhDesc={showZh ? "三层架构：边缘层（NFC/IoT）→ 应用层（移动应用 + Sunmi EDC）→ 集成层（政府 API / SAP）。所有层汇聚至 Fleet Dashboard，共用单一 PostgreSQL 数据库。" : undefined}
          />

          <MermaidDiagram chart={ECOSYSTEM_DIAGRAM} id="ecosystem" className="mb-4" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            {[
              { layer: "Layer 1 — Edge", color: "border-violet-400/30 bg-violet-400/5", items: ["NFC stickers (nfcNumber)", "Fuel dispensers / FCC", "GPS/OBD trackers", "IoT fuel sensors → MQTT"] },
              { layer: "Layer 2 — Application", color: "border-sky-400/30 bg-sky-400/5", items: ["DAE Mobile Fleet App (iOS/Android)", "Sunmi EDC Terminal (cashier)", "Fleet Dashboard web (admin/manager)", "REST API over HTTPS"] },
              { layer: "Layer 3 — Integration", color: "border-emerald-400/30 bg-emerald-400/5", items: ["KPDN / LHDN (gov subsidies)", "SAP S/4HANA (ERP)", "FPX / DuitNow / TnG (payments)", "Peppol e-Invoice network"] },
            ].map((l) => (
              <div key={l.layer} className={`rounded-xl border p-4 ${l.color}`}>
                <p className="text-xs font-semibold text-foreground mb-2">{l.layer}</p>
                <ul className="space-y-1">
                  {l.items.map((i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <ChevronRight className="w-3 h-3 shrink-0 mt-0.5 opacity-50" />{i}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Deployment topology */}
          <Card className="p-5 mt-4">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400" /> Deployment Topology
              {showZh && <span className="text-sm text-muted-foreground font-noto-sc">（部署拓扑）</span>}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { label: "Current / POC", items: ["GitHub Pages → digitalfleet.daeit.com.sg (Mobile App)", "VPS → fleet.daeit.com.sg (Dashboard)", "PostgreSQL dae_fleet on same VPS", "CMS: not yet built — prototype simulates"], color: "text-amber-400" },
                { label: "Production Target", items: ["Cloudflare CDN + WAF in front", "Next.js Docker on VPS / cloud", "Single PostgreSQL DB (CMS migrated)", "Redis for KPI cache + session store"], color: "text-emerald-400" },
                { label: "Migration Path", items: ["Phase 1: Dashboard parallel to legacy CMS", "Phase 2: Fleet Card API re-implemented in Dashboard", "Phase 3: MySQL → PostgreSQL migration", "Phase 3: Legacy CMS decommissioned"], color: "text-sky-400" },
              ].map((col) => (
                <div key={col.label}>
                  <p className={`font-semibold mb-2 ${col.color}`}>{col.label}</p>
                  {col.items.map((i) => <p key={i} className="text-muted-foreground mb-1 leading-relaxed">{i}</p>)}
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 3 — ACTORS & DEVICES
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="actors" />
          <SectionHeader
            title="3. Actors & Devices"
            zhTitle={showZh ? "角色与设备" : undefined}
            icon={Users}
            description="Six principal actors in the DAE Digital Fleet ecosystem, each with defined hardware, identity model, and data production/consumption responsibilities."
            zhDesc={showZh ? "DAE Digital Fleet 生态系统中六个主要角色，各自具备明确的硬件要求、身份模型及数据生产/消费职责。" : undefined}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ACTORS.map((actor) => (
              <Card key={actor.id} className={`p-5 border ${actor.bg}`}>
                <div className="flex items-start gap-3 mb-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${actor.bg}`}>
                    <actor.icon className={`w-4.5 h-4.5 ${actor.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">{actor.name}</h3>
                    {showZh && <p className="text-sm text-muted-foreground font-noto-sc">{actor.zhName}</p>}
                  </div>
                  <div className="flex gap-1 flex-wrap justify-end">
                    {actor.pages.map((p) => <DashboardLink key={p.href} href={p.href} label={p.label} />)}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-muted-foreground/60 uppercase tracking-wide text-[10px]">Hardware</span>
                    <p className="text-foreground mt-0.5">{actor.hardware}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground/60 uppercase tracking-wide text-[10px]">Identity</span>
                    <p className="text-foreground mt-0.5">{actor.identity}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-emerald-400/70 uppercase tracking-wide text-[10px]">Produces</span>
                      <ul className="mt-0.5 space-y-0.5">{actor.produces.map((p) => <li key={p} className="text-foreground">• {p}</li>)}</ul>
                    </div>
                    <div>
                      <span className="text-sky-400/70 uppercase tracking-wide text-[10px]">Consumes</span>
                      <ul className="mt-0.5 space-y-0.5">{actor.consumes.map((c) => <li key={c} className="text-foreground">• {c}</li>)}</ul>
                    </div>
                  </div>
                  {showZh && <p className="text-muted-foreground font-noto-sc pt-2 border-t border-white/8 leading-relaxed">{actor.zhDesc}</p>}
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 4 — MODULE CATALOGUE
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="modules" />
          <SectionHeader
            title="4. Module Catalogue"
            zhTitle={showZh ? "模块目录" : undefined}
            icon={Package}
            description="17 independently adoptable modules. Customers may deploy any combination. Dependencies must be satisfied. Status reflects current build state as of sessions 1–23."
            zhDesc={showZh ? "17 个可独立采用的模块，客户可按需组合部署，需满足依赖关系。状态反映第 1–23 阶段当前构建情况。" : undefined}
          />

          {/* Status legend */}
          <div className="flex gap-3 flex-wrap mb-4 text-xs">
            {[
              { s: "live",    label: "Live — built + deployed" },
              { s: "built",   label: "Built — code complete" },
              { s: "planned", label: "Planned — spec written" },
              { s: "future",  label: "Future / PTT Thailand" },
            ].map((l) => (
              <div key={l.s} className="flex items-center gap-1.5">
                <StatusBadge status={l.s} />
                <span className="text-muted-foreground">{l.label}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {MODULES.map((mod) => (
              <Card key={String(mod.num)} className="p-4 hover:bg-white/5 transition-colors">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">#{mod.num}</span>
                      <StatusBadge status={mod.status} />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground mt-1">{mod.name}</h3>
                    {showZh && <p className="text-sm text-muted-foreground font-noto-sc">{mod.zhName}</p>}
                  </div>
                  {mod.page && <DashboardLink href={mod.page} label="View" />}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-muted-foreground/60">Hardware: </span>
                    <span className="text-muted-foreground">{mod.hardware}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground/60">DB tables: </span>
                    <span className="text-muted-foreground font-mono">{mod.tables.join(", ")}</span>
                  </div>
                  {mod.depends.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-muted-foreground/60">Depends on: </span>
                      {mod.depends.map((d) => (
                        <span key={String(d)} className="px-1.5 py-0.5 rounded bg-white/8 text-muted-foreground font-mono text-[10px]">#{d}</span>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 5 — DRIVER–VEHICLE ASSIGNMENT
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="assignments" />
          <SectionHeader
            title="5. Driver–Vehicle Assignment"
            zhTitle={showZh ? "司机–车辆分配" : undefined}
            icon={Truck}
            description="Many-to-many relationship. A driver can operate multiple vehicles; a vehicle can have multiple assigned drivers (shift-based). Assignment validity is time-bounded. Checked at every fueling authorisation."
            zhDesc={showZh ? "多对多关系：司机可操作多辆车，车辆可有多位分配司机（轮班制）。分配有时效性，每次加油授权时均会校验。" : undefined}
          />

          <div className="flex gap-2 flex-wrap mb-4">
            <DashboardLink href="/fleet/vehicles" label="Vehicles Page" />
            <DashboardLink href="/fleet/drivers" label="Drivers Page" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-400" /> DB Schema
              </h3>
              <CodeBlock>{`CREATE TABLE driver_vehicle_assignments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id        UUID REFERENCES drivers(id) NOT NULL,
    vehicle_id       UUID REFERENCES vehicles(id) NOT NULL,
    fleet_company_id UUID REFERENCES fleet_companies(id),
    is_primary       BOOLEAN DEFAULT false,
    valid_from       TIMESTAMPTZ DEFAULT now(),
    valid_until      TIMESTAMPTZ,     -- NULL = indefinite
    assigned_by      UUID REFERENCES users(id),
    notes            TEXT,
    UNIQUE (driver_id, vehicle_id)    -- one active pair
);
-- Indexes for fast auth-time lookup:
CREATE INDEX idx_dva_vehicle ON driver_vehicle_assignments
    (vehicle_id, valid_from, valid_until);
CREATE INDEX idx_dva_driver ON driver_vehicle_assignments
    (driver_id, valid_from, valid_until);`}</CodeBlock>
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" /> Business Rules
                  {showZh && <span className="text-sm text-muted-foreground font-noto-sc">（业务规则）</span>}
                </h3>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  {[
                    "Driver can only initiate fueling for an assigned vehicle",
                    "verifyDriverAndVehicle (Sunmi) + NFC tap (mobile) both check assignments",
                    "Unassigned vehicle tap → rejected: 'Vehicle not assigned to this driver'",
                    "is_primary flag: primary driver shown on vehicle card in Dashboard",
                    "valid_until = NULL means indefinite; set to NOW() to revoke",
                    "Vehicle with no assigned drivers → fallback 'vehicle-level card' (edge case)",
                  ].map((r) => <li key={r} className="flex items-start gap-1.5"><Circle className="w-1.5 h-1.5 mt-1 shrink-0 fill-current text-muted-foreground/40" />{r}</li>)}
                </ul>
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-foreground mb-3">API Routes</h3>
                <div className="space-y-1.5 text-xs font-mono">
                  {[
                    { method: "GET",    route: "/api/fleet/drivers/[id]/assignments",      role: "FLEET_MANAGER+" },
                    { method: "POST",   route: "/api/fleet/drivers/[id]/assignments",      role: "FLEET_ADMIN" },
                    { method: "DELETE", route: "/api/fleet/drivers/[id]/assignments/[aid]",role: "FLEET_ADMIN" },
                    { method: "GET",    route: "/api/fleet/vehicles/[id]/assignments",     role: "FLEET_MANAGER+" },
                    { method: "POST",   route: "/api/fleet/vehicles/[id]/assignments",     role: "FLEET_ADMIN" },
                    { method: "POST",   route: "/api/ingest/verify-assignment",            role: "Service" },
                  ].map((r) => (
                    <div key={r.method + r.route} className="flex items-center gap-2">
                      <span className={`w-12 text-center rounded px-1 py-0.5 text-[9px] font-bold ${r.method === "GET" ? "bg-sky-500/15 text-sky-400" : r.method === "POST" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>{r.method}</span>
                      <span className="text-muted-foreground flex-1 truncate">{r.route}</span>
                      <span className="text-muted-foreground/40 text-[10px] shrink-0">{r.role}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 6 — VELOCITY RULES ENGINE
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="rules" />
          <SectionHeader
            title="6. Velocity Rules Engine"
            zhTitle={showZh ? "速率规则引擎" : undefined}
            icon={Zap}
            description="Policy enforcement brain of the system. Fleet Admins define rules controlling how, when, where, and how much any driver or vehicle can fuel. Evaluated server-side at every authorisation event. Rules propagate via Redis + MQTT."
            zhDesc={showZh ? "系统策略执行核心。车队管理员定义规则，控制任意司机/车辆的加油方式、时间、地点和额度。每次授权事件均在服务端实时评估，规则通过 Redis + MQTT 传播。" : undefined}
          />

          <DashboardLink href="/fleet/rules" label="Rules & Control Page" />

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Priority pyramid */}
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-4">Scope Priority (highest wins)</h3>
              <div className="space-y-2">
                {[
                  { scope: "Driver + Vehicle Pair", color: "bg-red-500/20 border-red-500/30 text-red-300", p: "Priority 1 — Highest" },
                  { scope: "Driver (any vehicle)",  color: "bg-amber-500/20 border-amber-500/30 text-amber-300", p: "Priority 2" },
                  { scope: "Vehicle (any driver)",  color: "bg-sky-500/20 border-sky-500/30 text-sky-300", p: "Priority 3" },
                  { scope: "Fleet-wide (all)",      color: "bg-slate-500/20 border-slate-500/30 text-slate-300", p: "Priority 4 — Lowest" },
                ].map((tier, i) => (
                  <div key={tier.scope} className={`rounded-lg border px-3 py-2 ${tier.color}`} style={{ marginLeft: `${i * 8}px`, marginRight: `${i * 8}px` }}>
                    <p className="text-[10px] opacity-60">{tier.p}</p>
                    <p className="text-xs font-medium">{tier.scope}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">Within same scope: AND logic — all rules must pass.</p>
              {showZh && <p className="text-[11px] text-muted-foreground font-noto-sc mt-1">同一层级内：AND 逻辑——所有规则必须全部通过。</p>}
            </Card>

            {/* Action types */}
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-4">Action Types</h3>
              <div className="space-y-2.5 text-xs">
                {[
                  { action: "DENY",             color: "bg-red-500/15 text-red-400 border-red-500/25",     desc: "Transaction blocked. Error shown on Sunmi EDC and driver app." },
                  { action: "WARN",             color: "bg-amber-500/15 text-amber-400 border-amber-500/25", desc: "Transaction allowed but flagged. Alert generated in Dashboard." },
                  { action: "REQUIRE_APPROVAL", color: "bg-violet-500/15 text-violet-400 border-violet-500/25", desc: "Transaction held. Fleet Manager must approve via Dashboard before fueling proceeds." },
                  { action: "NOTIFY",           color: "bg-sky-500/15 text-sky-400 border-sky-500/25",     desc: "Transaction allowed. Silent alert to Fleet Manager via push notification." },
                ].map((a) => (
                  <div key={a.action}>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${a.color}`}>{a.action}</span>
                    <p className="text-muted-foreground mt-1">{a.desc}</p>
                    {showZh && a.action === "DENY" && <p className="text-muted-foreground font-noto-sc mt-0.5">交易被拦截，Sunmi EDC 和司机应用显示错误信息。</p>}
                  </div>
                ))}
              </div>
            </Card>

            {/* Rule creation paths */}
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-4">Rule Creation Paths</h3>
              <div className="space-y-3 text-xs">
                {[
                  { path: "① Template", color: "text-emerald-400", desc: "13 preset templates — form-based, no builder knowledge needed. Covers 95% of use cases." },
                  { path: "② Custom Builder", color: "text-sky-400", desc: "Drag-and-drop condition blocks. AND/OR logic. Same underlying JSONB DSL as templates." },
                  { path: "③ AskDAE", color: "text-violet-400", desc: "Describe rule in plain English. AI generates config → preview → edit in builder → save." },
                ].map((p) => (
                  <div key={p.path}>
                    <p className={`font-semibold ${p.color}`}>{p.path}</p>
                    <p className="text-muted-foreground mt-0.5">{p.desc}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-white/8">
                <p className="text-sm text-muted-foreground font-medium mb-1">Rule propagation:</p>
                <p className="text-[11px] text-muted-foreground">Save rule → DB upsert → Redis cache invalidated → MQTT publish to dae/fleet/&lbrace;id&rbrace;/rules/updated → Sunmi EDC refreshes on next getAccountInfo call</p>
              </div>
            </Card>
          </div>

          {/* 13 preset templates table */}
          <Card className="mt-4 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8">
              <h3 className="text-sm font-semibold text-foreground">13 Preset Rule Templates</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-muted-foreground/70">
                    <th className="text-left px-4 py-2.5 font-medium">Template Key</th>
                    <th className="text-left px-4 py-2.5 font-medium">Display Name</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">What it controls</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden lg:table-cell">Configurable fields</th>
                  </tr>
                </thead>
                <tbody>
                  {RULE_TEMPLATES.map((r, i) => (
                    <tr key={r.key} className={`border-b border-white/5 ${i % 2 === 0 ? "" : "bg-white/2"}`}>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground text-[11px]">{r.key}</td>
                      <td className="px-4 py-2.5 text-foreground font-medium">{r.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{r.control}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">{r.fields}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Condition DSL */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Condition DSL — JSONB Format</h3>
              <p className="text-xs text-muted-foreground mb-3">Stored in <code className="text-sky-400">velocity_rules.conditions</code>. Supports nested AND/OR logic.</p>
              <CodeBlock>{`// Simple AND rule:
{
  "operator": "AND",
  "conditions": [
    { "field": "time_of_day", "operator": "BETWEEN", "value": ["00:00","06:00"] },
    { "field": "station_brand", "operator": "NOT_IN", "value": ["Caltex","Petros"] }
  ]
}

// Nested OR/AND rule:
{
  "operator": "OR",
  "conditions": [
    {
      "operator": "AND",
      "conditions": [
        { "field": "fuel_type", "operator": "EQ", "value": "RON97" },
        { "field": "txn_count_today", "operator": "GTE", "value": 1 }
      ]
    },
    { "field": "time_of_day", "operator": "AFTER", "value": "22:00" }
  ]
}`}</CodeBlock>
            </Card>
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Available DSL Fields + Operators</h3>
              <div className="space-y-1.5 text-xs">
                {[
                  { field: "station_id / station_brand", ops: "EQ, NEQ, IN, NOT_IN" },
                  { field: "fuel_type",                  ops: "EQ, NEQ, IN" },
                  { field: "time_of_day",                ops: "BEFORE, AFTER, BETWEEN, OUTSIDE" },
                  { field: "day_of_week",                ops: "EQ, NEQ, IN" },
                  { field: "txn_count_today",            ops: "LT, GT, EQ, GTE, LTE" },
                  { field: "txn_amount",                 ops: "LT, GT, BETWEEN" },
                  { field: "cumulative_today / month",   ops: "LT, GT" },
                  { field: "payment_method",             ops: "EQ, NEQ, IN" },
                  { field: "minutes_since_last_fuel",    ops: "LT, GT" },
                  { field: "odometer_delta_since_last",  ops: "LT, GT (km)" },
                  { field: "gps_distance_from_depot",    ops: "LT, GT (km)" },
                  { field: "driver_assignment_status",   ops: "is_assigned, is_not_assigned" },
                ].map((r) => (
                  <div key={r.field} className="flex gap-2">
                    <code className="text-sky-400 shrink-0 w-48">{r.field}</code>
                    <span className="text-muted-foreground">{r.ops}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Rule evaluation flow */}
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Rule Evaluation Flow</h3>
            <MermaidDiagram chart={RULE_EVAL_DIAGRAM} id="rule-eval" />
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 7 — NFC STICKER LIFECYCLE
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="nfc" />
          <SectionHeader
            title="7. NFC Sticker Lifecycle"
            zhTitle={showZh ? "NFC 贴纸生命周期" : undefined}
            icon={Tag}
            description="Each vehicle carries exactly one active NFC sticker. The sticker is a tamper-evident consumable — removing it destroys it permanently. All lifecycle management is done by Fleet Admins through the Dashboard."
            zhDesc={showZh ? "每辆车配备且仅有一个活跃 NFC 贴纸。贴纸为防篡改一次性耗材，撕除即永久损毁。全部生命周期管理均由车队管理员通过 Dashboard 完成。" : undefined}
          />

          <DashboardLink href="/fleet/vehicles" label="Vehicles → NFC Tab" />

          {/* ── State Machine — full width, click to zoom ── */}
          <div className="mt-4 mb-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground">State Machine</h3>
              <button
                onClick={() => setNfcZoom(true)}
                className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-primary transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" /> Click to expand
              </button>
            </div>

            {/* Inline diagram (normal size) */}
            <div
              onClick={() => setNfcZoom(true)}
              className="cursor-zoom-in rounded-xl border border-white/10 bg-white/[0.03] hover:border-white/20 transition-colors p-5 overflow-x-auto"
            >
              <NfcStateMachine size="sm" />
            </div>
          </div>

          {/* Zoom modal */}
          {nfcZoom && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
              onClick={() => setNfcZoom(false)}
            >
              <div
                className="w-full max-w-5xl rounded-2xl border border-white/12 bg-[#0D1829] p-8 shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-base font-semibold text-foreground">NFC Sticker — State Machine</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">registered → active → destroyed (irreversible)</p>
                  </div>
                  <button onClick={() => setNfcZoom(false)} className="text-muted-foreground hover:text-foreground transition-colors p-1">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <NfcStateMachine size="lg" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Card className="p-4">
                <h4 className="text-xs font-semibold text-foreground mb-2">Business Rules</h4>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {[
                    "One active sticker per vehicle maximum",
                    "nfcNumber globally unique — once registered, no other vehicle can claim it",
                    "Status transitions: registered → active → destroyed (no backwards)",
                    "Destroying does NOT delete transaction history (audit preserved)",
                    "Destroyed sticker presented at pump → rejected with clear error code",
                    "Only Fleet Admin can register, activate, or destroy stickers",
                  ].map((r) => <li key={r} className="flex items-start gap-1.5"><Circle className="w-1.5 h-1.5 mt-1 shrink-0 fill-current text-muted-foreground/40" />{r}</li>)}
                </ul>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-400" /> DB Schema — nfc_stickers
                </h3>
                <CodeBlock>{`CREATE TABLE nfc_stickers (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nfc_number      VARCHAR(64) UNIQUE NOT NULL,
    vehicle_id       UUID REFERENCES vehicles(id),
    fleet_company_id UUID REFERENCES fleet_companies(id) NOT NULL,
    status           VARCHAR(20) NOT NULL DEFAULT 'registered'
                     CHECK (status IN ('registered','active','destroyed')),
    registered_by    UUID REFERENCES users(id),
    registered_at    TIMESTAMPTZ DEFAULT now(),
    activated_at     TIMESTAMPTZ,
    destroyed_at     TIMESTAMPTZ,
    destroy_reason   TEXT,  -- "damaged","vehicle sold","theft"
    notes            TEXT
);
-- vehicles table addition:
ALTER TABLE vehicles
    ADD COLUMN active_sticker_id UUID REFERENCES nfc_stickers(id);`}</CodeBlock>
              </Card>

              <Card className="p-4">
                <h3 className="text-sm font-semibold text-foreground mb-3">API Routes</h3>
                <div className="space-y-1.5 text-xs font-mono">
                  {[
                    { m: "GET",  r: "/api/fleet/vehicles/[id]/sticker",          role: "FLEET_MANAGER+" },
                    { m: "POST", r: "/api/fleet/vehicles/[id]/sticker",          role: "FLEET_ADMIN" },
                    { m: "POST", r: "/api/fleet/vehicles/[id]/sticker/activate", role: "FLEET_ADMIN" },
                    { m: "POST", r: "/api/fleet/vehicles/[id]/sticker/destroy",  role: "FLEET_ADMIN" },
                    { m: "GET",  r: "/api/fleet/stickers",                       role: "FLEET_ADMIN" },
                    { m: "POST", r: "/api/ingest/verify-nfc",                    role: "Service" },
                  ].map((r) => (
                    <div key={r.m + r.r} className="flex items-center gap-2">
                      <span className={`w-12 text-center rounded px-1 py-0.5 text-[9px] font-bold ${r.m === "GET" ? "bg-sky-500/15 text-sky-400" : "bg-emerald-500/15 text-emerald-400"}`}>{r.m}</span>
                      <span className="text-muted-foreground flex-1 truncate">{r.r}</span>
                      <span className="text-muted-foreground/40 text-[10px] shrink-0">{r.role}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 8 — FLEET CARD API REFERENCE
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="fleet-card-api" />
          <SectionHeader
            title="8. Fleet Card API Reference"
            zhTitle={showZh ? "Fleet Card API 参考" : undefined}
            icon={CreditCard}
            description="All endpoints consumed by the Sunmi EDC terminal. POST, JSON, HTTPS. Implemented in the DAE Dashboard (replacing legacy CMS). Source: Malaysia Fleet Card.md."
            zhDesc={showZh ? "Sunmi EDC 终端所使用的全部接口。POST 方式，JSON 格式，HTTPS 传输。在 DAE Dashboard 中实现（替代旧版 CMS）。来源：Malaysia Fleet Card.md。" : undefined}
          />

          {/* QR Payload */}
          <Card className="p-5 mb-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">QR Payload Structure (CMS → Driver Phone)</h3>
            <CodeBlock>{`{
  "txnId":       "TXN-XXXXX",            // unique transaction ID
  "cardId":      "DRV-001",              // driver fleet card session ID
  "vehicleId":   "ABC-1234",             // plate number
  "maxAmount":   "180L",                 // authorised limit (RM or litres)
  "fuelProduct": "Diesel",               // allowed fuel type
  "timestamp":   "2026-04-24T08:00:00Z",
  "expiry":      "2026-04-24T08:05:00Z", // 5-minute TTL
  "stationId":   "STA-007",
  "sig":         "<HMAC-SHA256 signature>" // server-signed to prevent tampering
}`}</CodeBlock>
          </Card>

          {/* Search + table */}
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8 flex items-center gap-3">
              <h3 className="text-sm font-semibold text-foreground flex-1">API Endpoints ({FLEET_CARD_APIS.length} total)</h3>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search endpoints..."
                  value={apiSearch}
                  onChange={(e) => setApiSearch(e.target.value)}
                  className="w-52 h-8 pl-8 pr-3 rounded-lg bg-white/5 border border-white/10 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-muted-foreground/70">
                    <th className="text-left px-4 py-2.5 font-medium">Category</th>
                    <th className="text-left px-4 py-2.5 font-medium">Endpoint</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden md:table-cell">Request Fields</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden lg:table-cell">Response</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden xl:table-cell">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApis.map((api, i) => (
                    <tr key={api.endpoint} className={`border-b border-white/5 ${i % 2 === 0 ? "" : "bg-white/2"}`}>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/8 text-muted-foreground">{api.category}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-sky-400 text-[11px] whitespace-nowrap">{api.endpoint}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell max-w-[200px]">{api.req}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell max-w-[180px]">{api.resp}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden xl:table-cell">{api.notes}</td>
                    </tr>
                  ))}
                  {filteredApis.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">No endpoints match "{apiSearch}"</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Status codes */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {STATUS_CODES.map((s) => (
              <Card key={s.code} className={`p-3 ${s.code === "1" ? "border-emerald-500/25" : s.code === "0" ? "border-red-500/25" : "border-amber-500/25"}`}>
                <p className={`text-lg font-bold font-mono mb-1 ${s.code === "1" ? "text-emerald-400" : s.code === "0" ? "text-red-400" : "text-amber-400"}`}>{s.code}</p>
                <p className="text-[11px] font-medium text-foreground leading-tight">{s.meaning}</p>
                <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">{s.action}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 9 — INTEGRATION SPECS
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="integrations" />
          <SectionHeader
            title="9. Integration Specifications"
            zhTitle={showZh ? "集成规格" : undefined}
            icon={Globe}
            description="Six external integrations. SAP and gov APIs (KPDN/LHDN) are strategic moats. Payment gateways (FPX/DuitNow/TnG) enable Moat 1 (wallet). All are configurable in the Dashboard."
            zhDesc={showZh ? "六个外部集成。SAP 和政府 API（KPDN/LHDN）是战略护城河。支付网关（FPX/DuitNow/TnG）支撑护城河一（钱包）。所有集成均可在 Dashboard 中配置。" : undefined}
          />

          <DashboardLink href="/fleet/integrations" label="Integrations Page" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {[
              {
                name: "SAP S/4HANA",
                icon: Server,
                color: "text-blue-400",
                bg: "border-blue-400/20",
                moat: null,
                method: "RFC over HTTPS",
                auth: "SAP username/password + system_id + client",
                purpose: "Sync fleet transactions as accounting entries; cost center allocation; GL account posting",
                payload: "Transaction ID, amount (MYR), cost center, GL account, fueled_at",
                sync: "Configurable: realtime / 15min / hourly / daily",
                envs: "sandbox + production",
                zhPurpose: "将车队交易同步为会计分录；成本中心分配；总账科目过账。",
              },
              {
                name: "KPDN (Diesel Subsidy)",
                icon: Landmark,
                color: "text-emerald-400",
                bg: "border-emerald-400/20",
                moat: "Moat 2",
                method: "REST API (HTTPS POST)",
                auth: "API key + company registration number",
                purpose: "Submit diesel subsidy claims for eligible commercial vehicles; track KPDN quota and compliance",
                payload: "Vehicle ID, plate, litres dispensed, station ID, fueled_at, driver IC",
                sync: "Monthly or quarterly submission format",
                envs: "sandbox + production",
                zhPurpose: "为符合条件的商业车辆申报柴油补贴；追踪 KPDN 配额与合规情况。",
              },
              {
                name: "LHDN e-Invoice (Peppol)",
                icon: FileText,
                color: "text-violet-400",
                bg: "border-violet-400/20",
                moat: null,
                method: "Peppol network (REST to MyInvois gateway)",
                auth: "OAuth2 (client_id + client_secret) + TIN",
                purpose: "Mandatory e-Invoice submission for B2B fuel transactions (LHDN MyInvois mandate from 2024)",
                payload: "Seller TIN, buyer TIN, line items (fuel grade, litres, price), tax amounts",
                sync: "Per-transaction or batched",
                envs: "preprod + production (myinvois.hasil.gov.my)",
                zhPurpose: "企业间燃油交易强制提交电子发票（LHDN MyInvois，2024 年起生效）。",
              },
              {
                name: "FPX (Payment)",
                icon: CreditCard,
                color: "text-amber-400",
                bg: "border-amber-400/20",
                moat: "Moat 1",
                method: "REST API (HTTPS POST)",
                auth: "Merchant ID + API key",
                purpose: "Malaysian interbank payment for fleet wallet top-up; direct debit from company bank account",
                payload: "Merchant ID, amount, reference, bank code, callback URL",
                sync: "Per top-up transaction",
                envs: "sandbox + production",
                zhPurpose: "马来西亚银行间支付，用于车队钱包充值；支持公司银行账户直接扣款。",
              },
              {
                name: "DuitNow (Payment)",
                icon: CreditCard,
                color: "text-rose-400",
                bg: "border-rose-400/20",
                moat: "Moat 1",
                method: "REST API (HTTPS POST)",
                auth: "Merchant ID + merchant name + API key",
                purpose: "Real-time payment for wallet top-up via DuitNow QR or online transfer",
                payload: "Merchant ID, amount, DuitNow proxy (phone/IC/BRN), callback URL",
                sync: "Per transaction",
                envs: "sandbox + production",
                zhPurpose: "通过 DuitNow QR 或网上转账实现钱包充值实时支付。",
              },
              {
                name: "Touch 'n Go (TnG)",
                icon: Wifi,
                color: "text-orange-400",
                bg: "border-orange-400/20",
                moat: "Moat 1",
                method: "REST API (HTTPS POST)",
                auth: "App ID + API key",
                purpose: "TnG eWallet payment for fleet wallet top-up or direct transaction payment",
                payload: "App ID, amount, order reference, redirect URL",
                sync: "Per transaction",
                envs: "sandbox + production",
                zhPurpose: "TnG 电子钱包支付，用于车队钱包充值或直接交易付款。",
              },
            ].map((intg) => (
              <Card key={intg.name} className={`p-5 ${intg.bg}`}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <intg.icon className={`w-4 h-4 ${intg.color}`} />
                    <h3 className="text-sm font-semibold text-foreground">{intg.name}</h3>
                    {intg.moat && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/25">{intg.moat}</span>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div><span className="text-muted-foreground/60">Protocol: </span><span className="text-foreground">{intg.method}</span></div>
                  <div><span className="text-muted-foreground/60">Auth: </span><span className="text-muted-foreground">{intg.auth}</span></div>
                  <div><span className="text-muted-foreground/60">Purpose: </span><span className="text-muted-foreground">{intg.purpose}</span></div>
                  <div><span className="text-muted-foreground/60">Key payload: </span><span className="text-muted-foreground">{intg.payload}</span></div>
                  <div className="flex gap-3">
                    <span className="text-muted-foreground/60">Sync: </span><span className="text-muted-foreground">{intg.sync}</span>
                  </div>
                  {showZh && <p className="text-muted-foreground font-noto-sc pt-2 border-t border-white/8 leading-relaxed">{intg.zhPurpose}</p>}
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 10 — DATABASE SCHEMA
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="db-schema" />
          <SectionHeader
            title="10. Database Schema"
            zhTitle={showZh ? "数据库结构" : undefined}
            icon={Database}
            description="Single PostgreSQL database (dae_fleet on localhost:5432). All CMS data migrates here. Row-level multi-tenant isolation via fleet_company_id. 17+ core tables."
            zhDesc={showZh ? "单一 PostgreSQL 数据库（dae_fleet，localhost:5432）。所有 CMS 数据均迁移至此。通过 fleet_company_id 实现行级多租户隔离。17+ 核心数据表。" : undefined}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DB_TABLES.map((t) => (
              <Card key={t.name} className={`p-4 ${t.moat ? "border-amber-500/20" : ""}`}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <code className="text-xs font-mono text-sky-400 font-semibold">{t.name}</code>
                  {t.moat && <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/25">{t.moat}</span>}
                </div>
                <p className="text-xs text-muted-foreground mb-2">{t.desc}</p>
                <div className="space-y-0.5">
                  {t.key_cols.map((c) => (
                    <code key={c} className="block text-[11px] text-muted-foreground/60">{c}</code>
                  ))}
                </div>
              </Card>
            ))}
          </div>

          {/* Production-grade delta */}
          <Card className="mt-4 p-5 border-amber-500/20">
            <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400" /> Production-Grade Schema Delta
            </h3>
            <p className="text-xs text-muted-foreground mb-4">Changes required when promoting from demo to production. Not yet applied to dae_fleet — required before any live customer data is stored.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                {
                  title: "Encryption at Rest",
                  color: "text-red-400",
                  items: [
                    "pgcrypto extension for PII columns",
                    "drivers.phone_number → pgp_sym_encrypt()",
                    "drivers.ic_number → pgp_sym_encrypt()",
                    "wallet_accounts.balance → transparent data encryption",
                    "Encryption key stored in HSM or AWS KMS (not in DB)",
                  ],
                },
                {
                  title: "Audit Log",
                  color: "text-sky-400",
                  items: [
                    "audit_log table: table_name, row_id, action (INSERT/UPDATE/DELETE), old_value JSONB, new_value JSONB, actor_id, acted_at",
                    "PL/pgSQL trigger on: users, drivers, vehicles, velocity_rules, wallet_ledger",
                    "Immutable — no DELETE allowed on audit_log",
                  ],
                },
                {
                  title: "Soft Deletes",
                  color: "text-violet-400",
                  items: [
                    "Add deleted_at TIMESTAMPTZ (NULL = active) to: users, drivers, vehicles, fleet_companies, driver_vehicle_assignments",
                    "All queries add WHERE deleted_at IS NULL",
                    "Hard delete only allowed for test/seed data",
                    "Cascade soft-delete: deleting driver soft-deletes their assignments",
                  ],
                },
                {
                  title: "PII Masking",
                  color: "text-emerald-400",
                  items: [
                    "Dashboard API: mask phone to +60 *** **** 234 in list views",
                    "Only FLEET_ADMIN can see full phone/IC in detail view",
                    "CSV exports: PII columns replaced with hashed token by default",
                    "PDPA compliance: data subject deletion request → anonymise (not delete) — preserve aggregates",
                  ],
                },
              ].map((col) => (
                <div key={col.title}>
                  <p className={`font-semibold mb-2 ${col.color}`}>{col.title}</p>
                  <ul className="space-y-1.5">
                    {col.items.map((item) => (
                      <li key={item} className="text-muted-foreground flex items-start gap-1.5">
                        <Circle className="w-1.5 h-1.5 mt-1 shrink-0 fill-current text-muted-foreground/40" />{item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {showZh && (
              <p className="text-sm text-muted-foreground font-noto-sc mt-4 pt-3 border-t border-white/8">
                生产环境 Schema 增量要求（演示版升级为生产版时需实施）：静态加密（pgcrypto 对 PII 字段）、审计日志（触发器记录所有变更）、软删除（保留历史记录）、PII 脱敏（列表视图遮蔽手机号/身份证号）。
              </p>
            )}
          </Card>

          <Card className="mt-4 p-5">
            <h3 className="text-sm font-semibold text-foreground mb-3">Multi-Tenant Isolation Strategy</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-muted-foreground/70 font-medium mb-2">Current approach: Row-level isolation</p>
                <ul className="space-y-1 text-muted-foreground">
                  <li>• All fleet companies share one DB with fleet_company_id column</li>
                  <li>• Every query filters by fleet_company_id</li>
                  <li>• Foreign key constraints enforce tenant boundaries</li>
                  <li>• Performance indexes on (fleet_company_id, created_at) on all hot tables</li>
                </ul>
              </div>
              <div>
                <p className="text-muted-foreground/70 font-medium mb-2">Migration: MySQL → PostgreSQL</p>
                <ul className="space-y-1 text-muted-foreground">
                  <li>• Phase 1: Dashboard parallel to legacy CMS (read-only shadow)</li>
                  <li>• Phase 2: Fleet Card API re-implemented in Dashboard API layer</li>
                  <li>• Phase 3: ETL from MySQL CMS → PostgreSQL dae_fleet</li>
                  <li>• Phase 3: Legacy CMS decommissioned, MySQL retired</li>
                </ul>
              </div>
            </div>
            {showZh && <p className="text-sm text-muted-foreground font-noto-sc mt-3 pt-3 border-t border-white/8">当前方案：行级隔离——所有车队公司共享一个数据库，通过 fleet_company_id 列区分租户。每次查询均过滤 fleet_company_id。迁移路径：MySQL CMS → PostgreSQL，分三阶段完成。</p>}
          </Card>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 11 — TEAM RESPONSIBILITIES
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="team" />
          <SectionHeader
            title="11. Team Responsibilities Matrix"
            zhTitle={showZh ? "团队职责矩阵" : undefined}
            icon={Users}
            description="Ownership and primary TRD sections per team. Each team owns the API surface and UI for their workstream."
            zhDesc={showZh ? "各团队的职责归属及主要参考章节。每个团队负责其工作流的 API 接口与 UI。" : undefined}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TEAM_MATRIX.map((team) => (
              <Card key={team.team} className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border border-transparent ${team.color}`}>{team.team}</span>
                  <span className="text-xs text-muted-foreground font-mono">{team.sections}</span>
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {team.owns.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <ChevronRight className="w-3 h-3 shrink-0 mt-0.5 opacity-50" />{item}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 12 — OPEN QUESTIONS
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="open-questions" />
          <SectionHeader
            title="12. Open Questions"
            zhTitle={showZh ? "待解问题" : undefined}
            icon={AlertCircle}
            colorClass="text-amber-400"
            description="Q3 is BLOCKING — engineering cannot proceed on Post-POC timeline until answered. Q2 resolved 2026-04-27. Q1/Q6/Q7/Q9/Q10 are advisory."
            zhDesc={showZh ? "Q3 为阻塞性问题——在获得解答前工程团队无法推进 Post-POC 时间线。Q2 已于 2026-04-27 解决。Q1/Q6/Q7/Q9/Q10 为建议性问题。" : undefined}
          />

          {/* Blocking first */}
          <div className="space-y-3 mb-4">
            {OPEN_QUESTIONS.filter((q) => q.severity === "blocking").map((q) => (
              <div key={q.id} className="rounded-xl border border-red-500/30 bg-red-500/8 p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-500/20 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4.5 h-4.5 text-red-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-red-400 font-mono">{q.id}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">BLOCKING</span>
                      <span className="text-xs text-muted-foreground">Owner: <strong className="text-foreground">{q.owner}</strong></span>
                    </div>
                    <p className="text-sm font-medium text-foreground mb-2">{q.question}</p>
                    {showZh && <p className="text-sm text-muted-foreground font-noto-sc mb-2">{q.zhQuestion}</p>}
                    <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
                      <p className="text-xs text-red-300"><strong>Impact if unanswered:</strong> {q.impact}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Resolved */}
          <div className="space-y-3 mb-4">
            {OPEN_QUESTIONS.filter((q) => q.severity === "resolved").map((q) => (
              <div key={q.id} className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-bold text-emerald-400 font-mono">{q.id}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">RESOLVED</span>
                      <span className="text-xs text-muted-foreground">Owner: <strong className="text-foreground">{q.owner}</strong></span>
                      {(q as {answeredBy?: string; answeredAt?: string}).answeredBy && (
                        <span className="text-[11px] text-muted-foreground/70 ml-auto">
                          Answered by <strong className="text-emerald-400">{(q as {answeredBy?: string}).answeredBy}</strong>
                          {(q as {answeredAt?: string}).answeredAt ? ` · ${(q as {answeredAt?: string}).answeredAt}` : ""}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground/70 line-through mb-2">{q.question}</p>
                    {showZh && <p className="text-sm text-muted-foreground font-noto-sc mb-2">{q.zhQuestion}</p>}
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 mt-1">
                      <p className="text-xs text-emerald-300 mb-0.5"><strong>Answer:</strong> {(q as {answer?: string}).answer}</p>
                      {showZh && (q as {zhAnswer?: string}).zhAnswer && (
                        <p className="text-xs text-emerald-300/70 font-noto-sc mt-1">{(q as {zhAnswer?: string}).zhAnswer}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Advisory */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {OPEN_QUESTIONS.filter((q) => q.severity === "advisory").map((q) => (
              <Card key={q.id} className="p-4 border-amber-500/15">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold text-amber-400 font-mono">{q.id}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">Advisory</span>
                  <span className="text-[11px] text-muted-foreground/60">— {q.owner}</span>
                </div>
                <p className="text-xs text-foreground mb-1.5">{q.question}</p>
                {showZh && <p className="text-sm text-muted-foreground font-noto-sc mb-1.5">{q.zhQuestion}</p>}
                <p className="text-[11px] text-muted-foreground">Impact: {q.impact}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            § 13 — CUSTOMER ONBOARDING CHECKLIST
        ══════════════════════════════════════════════════════════════════ */}
        <section>
          <SectionAnchor id="onboarding" />
          <SectionHeader
            title="13. Customer Onboarding Checklist"
            zhTitle={showZh ? "客户上线清单" : undefined}
            icon={CheckCircle2}
            colorClass="text-emerald-400"
            description="Four-phase onboarding process. Complete in order. UAT sign-off required per module before production handover."
            zhDesc={showZh ? "四阶段上线流程，按序完成。每个模块须通过 UAT 验收后方可移交生产环境。" : undefined}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                phase: "Phase 1 — Hardware Selection",
                color: "border-sky-400/25 bg-sky-400/5",
                icon: Cpu,
                iconColor: "text-sky-400",
                zhPhase: "第一阶段——硬件选型",
                items: [
                  "[ ] OBD/GPS tracker model confirmed (Module 1)",
                  "[ ] NFC sticker batch size estimated (Module 3)",
                  "[ ] Sunmi P3 units ordered for each station (Module 5)",
                  "[ ] Depot FCC MQTT connectivity confirmed (RapidKL variant)",
                  "[ ] Mobile device OS requirements communicated to drivers",
                ],
              },
              {
                phase: "Phase 2 — Module Selection",
                color: "border-violet-400/25 bg-violet-400/5",
                icon: Package,
                iconColor: "text-violet-400",
                zhPhase: "第二阶段——模块选择",
                items: [
                  "[ ] Core Fleet Tracking (#1) — always required",
                  "[ ] Driver Mobile App (#2) — required for NFC flow",
                  "[ ] NFC Sticker (#3) — required for digital fuel card",
                  "[ ] Fleet Card Digital (#4) — required for cashless fueling",
                  "[ ] Wallet + Settlement (#9) — required if managing fleet spend",
                  "[ ] Subsidy Intelligence (#10) — Malaysia Diesel subsidy customers",
                  "[ ] SAP S/4HANA (#13) — enterprise customers with SAP ERP",
                ],
              },
              {
                phase: "Phase 3 — Integration Credentials",
                color: "border-amber-400/25 bg-amber-400/5",
                icon: Lock,
                iconColor: "text-amber-400",
                zhPhase: "第三阶段——集成凭据收集",
                items: [
                  "[ ] SAP RFC URL + system_id + client + credentials",
                  "[ ] KPDN API key + company registration number",
                  "[ ] LHDN TIN + client_id + client_secret",
                  "[ ] FPX merchant_id + API key (if FPX top-up enabled)",
                  "[ ] DuitNow merchant ID + name (if DuitNow enabled)",
                  "[ ] OpenRouter API key (if AskDAE AI enabled)",
                ],
              },
              {
                phase: "Phase 4 — UAT Sign-off",
                color: "border-emerald-400/25 bg-emerald-400/5",
                icon: CheckCircle2,
                iconColor: "text-emerald-400",
                zhPhase: "第四阶段——UAT 验收",
                items: [
                  "[ ] End-to-end POC fueling transaction (NFC → QR → Sunmi → POS → receipt)",
                  "[ ] Velocity rule DENY triggers correctly at Sunmi EDC",
                  "[ ] NFC sticker lifecycle: register → activate → destroy tested",
                  "[ ] Driver-vehicle assignment: unassigned vehicle rejected",
                  "[ ] Wallet top-up and debit flow verified",
                  "[ ] KPDN subsidy export generates valid file format",
                  "[ ] AskDAE natural language query returns correct results",
                  "[ ] All 5 roles verified: SUPER_ADMIN, COMPANY_ADMIN, FLEET_ADMIN, FLEET_MANAGER, DRIVER",
                ],
              },
            ].map((phase) => (
              <Card key={phase.phase} className={`p-5 ${phase.color}`}>
                <div className="flex items-center gap-2 mb-3">
                  <phase.icon className={`w-4 h-4 ${phase.iconColor}`} />
                  <h3 className="text-sm font-semibold text-foreground">{phase.phase}</h3>
                </div>
                {showZh && <p className="text-sm text-muted-foreground font-noto-sc mb-2">{phase.zhPhase}</p>}
                <ul className="space-y-1.5">
                  {phase.items.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <span className="mt-0.5 w-3.5 h-3.5 rounded border border-white/20 flex items-center justify-center shrink-0 text-[9px]"></span>
                      <span>{item.replace("[ ] ", "")}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          {/* Customer variant quick comparison */}
          <Card className="mt-4 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8">
              <h3 className="text-sm font-semibold text-foreground">Customer Variant Comparison</h3>
              {showZh && <p className="text-sm text-muted-foreground font-noto-sc mt-0.5">客户变体对比</p>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-muted-foreground/70">
                    <th className="text-left px-4 py-2.5 font-medium">Feature</th>
                    <th className="text-left px-4 py-2.5 font-medium">Petros (Sarawak)</th>
                    <th className="text-left px-4 py-2.5 font-medium">Xcel</th>
                    <th className="text-left px-4 py-2.5 font-medium">RapidKL</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground/40">PTT (Future)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["NFC vehicle sticker",   "✓", "✓", "✓ (windshield)", "✓ (tanker cab)"],
                    ["QR flow (POC stage)",   "✓", "✓", "✗ bypassed",     "TBD"],
                    ["Sunmi EDC deployed",    "✓", "✓", "✓ (no POS)",     "TBD"],
                    ["Station POS present",   "✓ 3rd-party", "✓ 3rd-party", "✗ FCC only",  "TBD"],
                    ["Pump auth path",        "Cashier → POS → FCC", "Cashier → POS → FCC", "Sunmi+Dashboard → FCC via MQTT", "TBD"],
                    ["Multi-compartment",     "✗", "✗", "✗", "✓"],
                    ["HOS / fatigue alerts",  "✗", "✗", "✗", "✓"],
                  ].map(([feature, ...vals], i) => (
                    <tr key={feature} className={`border-b border-white/5 ${i % 2 === 0 ? "" : "bg-white/2"}`}>
                      <td className="px-4 py-2.5 font-medium text-foreground">{feature}</td>
                      {vals.map((v, vi) => (
                        <td key={vi} className={`px-4 py-2.5 ${v.startsWith("✓") ? "text-emerald-400" : v.startsWith("✗") ? "text-muted-foreground/40" : "text-muted-foreground"} ${vi === 3 ? "opacity-50" : ""}`}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* Footer */}
        <div className="rounded-xl border border-white/8 bg-white/3 px-6 py-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>DAE Digital Fleet TRD v1.0 — Generated 2026-04-26 — Sessions 1–23 complete</span>
          <Link href="/fleet/dashboard" className="flex items-center gap-1.5 text-primary hover:underline">
            <LayoutDashboard className="w-3.5 h-3.5" />
            Open Fleet Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
