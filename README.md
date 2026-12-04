<div align="center">

# Laravel Go Admin (`laravel-go-admin`)

**A modern, batteries-included open-source Golang RBAC admin panel & dashboard starter kit built on official [Laravel for Go (`go.laravel.com`)](https://laravel.com/go/docs).**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Laravel for Go](https://img.shields.io/badge/Laravel_for_Go-v0.1+-FF2D20?logo=laravel&logoColor=white)](https://laravel.com/go/docs)
[![Inertia v3](https://img.shields.io/badge/Inertia.js-v3-9553E9)](https://inertiajs.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![S3 & R2 Ready](https://img.shields.io/badge/Storage-Local_%7C_S3_%7C_R2_%7C_OSS-F38020?logo=cloudflare&logoColor=white)](#universal-s3--oss-object-storage)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

**English** | [简体中文 (Simplified Chinese)](./README.zh-CN.md)

</div>

<br />

<p align="center">
  <img src="./docs/screenshots/dashboard-en.png" alt="Laravel Go Admin (laravel-go-admin) Dashboard Overview — Go RBAC Admin Panel built with Laravel for Go, Inertia v3, React 19, and Tailwind CSS v4" width="100%" />
</p>

---

## What is Laravel Go Admin?

**Laravel Go Admin** (`laravel-go-admin`) is a production-ready, full-stack **Go admin panel and back-office management template** built natively on the official **[Laravel for Go](https://laravel.com/go/docs)** framework (`go.laravel.com`), **Inertia.js v3**, **React 19**, **TypeScript**, **Radix UI (`shadcn/ui`)**, **Recharts**, and **Tailwind CSS v4**.

Unlike traditional Go web projects that require stitching together a dozen third-party routers, ORMs, JWT wrappers, and separate SPA API clients, `laravel-go-admin` compiles into a **single self-contained Go binary** while delivering a SaaS-grade developer experience out of the box:

- Physically isolated `/admin` authentication guard & multi-device session revocation
- Fine-grained 3-in-1 **RBAC** permission tree (Directories, Routes & Action Buttons)
- Non-intrusive **Security & Operation Audit Logs** with automatic recursive secret redaction
- Runtime **AES-256 encrypted System Settings** & split-pane **Data Dictionaries**
- Zero-restart **Universal S3-Compatible Object Storage** (Cloudflare R2, AWS S3, Aliyun OSS, Tencent COS, MinIO)
- Real-time **English / 中文** bilingual UI switching, **5 live brand color themes**, Dark Mode & `Ctrl/⌘ + K` command palette

---

## Core Features

| Module | Highlights |
| :--- | :--- |
| **Isolated Admin Auth (`app/adminauth`)** | Dedicated `admin_users` & `admin_sessions` tables completely decoupled from foreground `users` (`auth.Session[models.User]`), preventing cross-guard privilege leaks. |
| **Multi-Device Session Control** | Tracks device OS/browser, IP address, and last active timestamp; supports single-device kickout, one-click sign-out of other devices, password-fingerprint rotation, and Inertia `EncryptHistory`. |
| **3-in-1 RBAC Governance** | Unified tree for **Directories**, **Page Menus**, and **Button Permission Codes**, enforced on both backend (`auth.Ability[models.AdminUser]`) and frontend (`<Can permission="...">`). |
| **Security Audit Center** | Automatic `AuditLogger` middleware records HTTP method, route, latency, status code, and redacted JSON payloads (`[REDACTED]` for passwords, tokens, API keys & encrypted settings), plus login & rate-limit trails. |
| **Dynamic Settings & Dictionaries** | Cached key-value runtime configuration (`cache.Remember`) with **AES-256-GCM encryption at rest** (`go.laravel.com/crypt`), paired with a visual Data Dictionary enum & badge manager. |
| **Universal S3 / OSS Media Hub** | Switch live between local `public` disk and any S3v4 object store (**Cloudflare R2**, **AWS S3**, **Aliyun OSS**, **Tencent COS**, **Huawei OBS**, **MinIO**) with 1-click connectivity probing; routes both media uploads and admin avatars automatically. |
| **Modern SaaS UI & Telemetry** | Floating Sidebar-Inset layout, Recharts 7-day activity area & governance bar charts, Radix UI popovers/switches/drawers, 5 live accent presets, anti-FOUC dark mode, `EN / 中文` instant i18n, and `⌘K` palette. |
| **SQLite / PostgreSQL / MySQL** | Pure-Go CGO-free **SQLite** enabled by default for zero-config startup; switch to **PostgreSQL** or **MySQL / MariaDB** via a single `DATABASE_URL` line. |

---

## Requirements

- **Go** `1.27+`
- **Node.js** `22.18+` / `24.11+` / `26+`
- **Laravel CLI** *(optional — every command also runs directly via `go run . <command>`)*

```bash
# Install Laravel CLI on macOS / Linux
curl -fsSL https://laravel.com/install.sh | sh

# Install Laravel CLI on Windows PowerShell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

---

## 30-Second Quick Start

By default, `laravel-go-admin` uses pure-Go **SQLite** (`storage/database.sqlite`), so you can run it immediately with zero external database setup:

```bash
# 1. Clone the repository and install frontend dependencies
git clone https://github.com/qiepeipei/laravel-go-admin.git
cd laravel-go-admin
cp .env.example .env
npm install

# 2. Generate APP_KEY and run database migrations + RBAC seeders
laravel key:generate
laravel migrate:fresh --seed

# 3. Launch the full-stack hot-reload dev environment (Go Web + Queue + Vite Plus)
laravel dev
```

Open **`http://127.0.0.1:8000/admin`** in your browser and sign in with the seeded demo accounts:

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin` | `password` | Full wildcard access (`*`) across all modules; protected from deletion |
| **Operator** | `operator` | `password` | Can manage users, dictionaries, and media uploads; destructive deletes & role edits are restricted |

> Prefer Chinese UI? Click the **`中文 / EN`** toggle in the top-right header at any time — [view the Chinese dashboard preview in README.zh-CN.md](./README.zh-CN.md).

---

## Universal S3 / OSS Object Storage

Configure cloud storage directly in **`/admin/settings` → `Upload & S3 OSS`** without restarting the Go process:

1. Select **S3-Compatible OSS** as the global storage driver (`upload.driver = s3`).
2. Pick a quick provider preset (**Cloudflare R2**, **Aliyun OSS**, **Tencent COS**, **AWS S3**, or **MinIO**) and enter your **Endpoint**, **Bucket**, **Access Key ID**, **Secret Access Key** *(AES-256 encrypted in DB)*, and optional **Public / CDN URL** (e.g., `https://pub-xxxx.r2.dev`).
3. Click **Test S3 Connection** to run a live write/delete probe and preview the generated public URL, then click **Save Changes**. Every upload endpoint (Media Library, `<MediaPickerModal />`, and Profile Avatars) automatically routes to your bucket.

---

## Switching Databases (SQLite / PostgreSQL / MySQL)

`sqlite.Driver`, `postgres.Driver`, and `mysql.Driver` are pre-registered in `bootstrap/app.go`. Update `DATABASE_URL` in `.env` and run `laravel migrate --seed`:

```dotenv
# SQLite (Default zero-config local setup)
DATABASE_URL=sqlite:storage/database.sqlite

# PostgreSQL (Recommended for production)
DATABASE_URL=postgres://postgres:secret@127.0.0.1:5432/laravel_go_admin

# MySQL 8+ / MariaDB
DATABASE_URL=mysql://root:secret@127.0.0.1:3306/laravel_go_admin
```

---

## CLI & Automated Quality Suite

```bash
# List all /admin routes and attached middleware
laravel route:list --path=admin

# Emergency CLI password reset (rotates hash & revokes all active sessions)
laravel admin:reset-password --username=admin --password=new-password-123

# Run end-to-end Go feature tests (guard isolation, multi-device kickout, RBAC, audit redaction, S3v4 OSS)
go test -v ./...
go vet ./...

# Run TypeScript typecheck and Vite Plus (Oxlint + Oxfmt) checks
npm run types:check
npm run check
```

---

## Production Single-Binary Deployment

Views, migrations, and seeders compile into a single Go binary:

```bash
npm run build
go build -o laravel-go-admin .

./laravel-go-admin migrate --force
./laravel-go-admin
```

---

## Project Architecture

```text
├── adminauth/             # Physically isolated admin guard, multi-device sessions, RBAC & AuditLogger
├── bootstrap/app.go       # Application wiring (DB drivers, routes, middleware, migrations, seeders, CLI)
├── commands/              # Custom Artisan-style CLI commands (admin:reset-password)
├── database/              # Forward-only schema migrations, model factories & RBAC/dict/setting seeders
├── docs/screenshots/      # Dashboard UI previews (English & Simplified Chinese)
├── filestore/             # Universal S3v4 / R2 / OSS / Local dynamic storage router & probe engine
├── handlers/admin/        # Resource handlers (dashboard, users, roles, menus, settings, dicts, media, audits, profile)
├── models/                # Typed ORM models, relationships & protected-record hooks
├── policies/              # Compile-time typed auth.Ability[models.AdminUser] policies
├── queryutil/             # Column allow-list sorting & pagination helpers
├── resources/js/          # Inertia v3 + React 19 + Radix UI + Recharts + Tailwind v4 frontend
├── routes/admin.go        # /admin route group & RBAC middleware bindings
├── settings/              # Cached runtime settings reader with transparent AES-256 decryption
└── tests/feature/         # Full-stack HTTP feature & S3 OSS regression tests
```

---

## Keywords & Topics

`laravel-go` · `laravel-go-admin` · `golang-admin` · `go-admin-panel` · `rbac-dashboard` · `inertiajs-react` · `tailwindcss-v4` · `shadcn-ui` · `cloudflare-r2` · `s3-storage`

## License

Released under the [MIT License](./LICENSE).
