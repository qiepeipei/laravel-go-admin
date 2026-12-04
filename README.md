<div align="center">

# Laravel Go Admin

**A modern, batteries-included open-source admin panel starter kit built on official [Laravel for Go](https://laravel.com/go/docs).**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Laravel Go](https://img.shields.io/badge/Laravel_Go-v0.1+-FF2D20?logo=laravel&logoColor=white)](https://laravel.com/go/docs)
[![Inertia v3](https://img.shields.io/badge/Inertia-v3-9553E9)](https://inertiajs.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

**English** | [简体中文](./README.zh-CN.md)

</div>

---

## Overview

**Laravel Go Admin** is a production-ready full-stack management system starter kit powered by **Go 1.27+**, **Inertia v3**, **React 19**, **TypeScript**, and **Tailwind CSS v4** (`shadcn/ui` design language). It ships as a single-binary-capable application with physically isolated admin authentication, real-time multi-device session control, fine-grained RBAC permissions, dark/light mode, and built-in AI coding agent skills.

## Key Features

- **Native Full-Stack, Zero API Boilerplate** — Built directly on Laravel Go's `net/http` foundation with Inertia v3, React 19, TypeScript, and Vite Plus (Rolldown) for millisecond builds without maintaining a duplicated REST glue layer.
- **Physically Isolated Admin Guard (`app/adminauth`)** — Dedicated `admin_users` table and isolated Session / Remember-Cookie guard, leaving Laravel's default `users` table and `auth.Session[models.User]` clean for customer-facing web and API features.
- **Multi-Device Session Tracking & Instant Kickout (`admin_sessions`)**
  - Tracks active browser/OS, IP address, and last active timestamp per device;
  - Supports **single-device kickout** and **one-click logout of all other devices** from the personal security center;
  - Rotates password-hash fingerprints on password change or account suspension so other active sessions are invalidated on their very next request;
  - Enables Inertia `EncryptHistory` to prevent browser "Back" button data leaks after signing out.
- **3-in-1 RBAC Permission Tree** — Unified hierarchical model for **Directories**, **Page Menus**, and **Button Permission Codes**, backed by transactional `model.Sync`, compile-time type-safe `auth.Ability[models.AdminUser]` policies, built-in super-admin protection hooks, and `<Can permission="...">` React guards.
- **Security Audit Center (`admin_audit_logs` & `admin_login_logs`)** — Non-intrusive `AuditLogger` middleware automatically captures mutating admin actions with latency, HTTP status, and recursively redacted request JSON snapshots, paired with full login attempt & rate-limit tracking.
- **Dynamic Settings & Data Dictionaries** — Grouped runtime configuration (`app/settings`) backed by `cache.Remember` and **AES-256 encrypted secrets** (`crypt`), plus a split-pane Data Dictionary manager with live badge previews.
- **Universal S3-Compatible OSS & Media Library (`app/filestore` & `admin_attachments`)** — Dynamic zero-restart switch between local `public` storage and any S3-compatible object store (**Cloudflare R2**, **AWS S3**, **Aliyun OSS**, **Tencent COS**, **Huawei OBS**, **MinIO**) with one-click live connectivity testing, AES-256 encrypted credentials, smart endpoint normalization, and a reusable `<MediaPickerModal />` component; once enabled, every upload endpoint (media assets, admin avatars, etc.) routes through OSS automatically.
- **Multi-Accent SaaS UI, Instant Bilingual (`EN / 中文`) & `⌘K` Command Palette** — Sidebar-Inset modern layout with 5 live brand color presets, Recharts telemetry visualizations, Radix UI primitives, zero-reload English / Simplified Chinese switching, and a `Ctrl/⌘ + K` global search & command palette.
- **Multi-Database Drivers Out of the Box** — Ships with pure-Go CGO-free **SQLite** enabled by default for instant zero-config setup, alongside **PostgreSQL** and **MySQL / MariaDB** drivers switchable via a single `DATABASE_URL` environment variable.
- **AI-Ready Architecture** — Includes `AGENTS.md` and `.agents/skills/` (with a dedicated `admin-panel` skill) so AI coding agents automatically follow your RBAC, safe sorting, and UI conventions when building new modules.

---

## Requirements

- **Go** `1.27+`
- **Node.js** `22.18+` / `24.11+` / `26+`
- **Laravel CLI** *(optional — every command can also be run directly via `go run . <command>`)*

```bash
# Install Laravel CLI on macOS / Linux
curl -fsSL https://laravel.com/install.sh | sh

# Install Laravel CLI on Windows PowerShell
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

---

## 30-Second Quick Start

By default, the project uses pure-Go **SQLite** (`storage/database.sqlite`), so you can launch it immediately without installing an external database server:

```bash
# 1. Clone the repository and install frontend dependencies
git clone https://github.com/qiepeipei/laravel-go-admin.git
cd laravel-go-admin
cp .env.example .env
npm install

# 2. Generate APP_KEY and run migrations with RBAC seeders
laravel key:generate
laravel migrate:fresh --seed

# 3. Start the full-stack hot-reload dev server (Go Web + Queue + Vite Plus)
laravel dev
```

Visit **`http://127.0.0.1:8000/admin`** in your browser and sign in with one of the seeded demo accounts:

| Role | Username | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin` | `password` | Full access to all menus and actions (`*`, protected from deletion) |
| **Operator** | `operator` | `password` | Can view modules and create/edit admin users; destructive deletes & role edits are restricted |

---

## Switching Databases (SQLite / PostgreSQL / MySQL)

`sqlite.Driver`, `postgres.Driver`, and `mysql.Driver` are all pre-registered in `bootstrap/app.go`. Simply update `DATABASE_URL` in `.env` and run `laravel migrate --seed`:

```dotenv
# SQLite (Default zero-config local setup)
DATABASE_URL=sqlite:storage/database.sqlite

# PostgreSQL (Recommended for production)
DATABASE_URL=postgres://postgres:secret@127.0.0.1:5432/laravel_go_admin

# MySQL 8+ / MariaDB
DATABASE_URL=mysql://root:secret@127.0.0.1:3306/laravel_go_admin
```

---

## CLI & Quality Commands

```bash
# Inspect all registered /admin routes and middleware
laravel route:list --path=admin

# Reset an admin user's password and revoke all active sessions via CLI
laravel admin:reset-password
laravel admin:reset-password --username=admin --password=new-password-123

# Run the Go feature test suite (auth isolation, rate limits, multi-device kickout, RBAC 403)
go test ./...
go vet ./...

# Run TypeScript typecheck and Vite Plus lint/format checks
npm run types:check
npm run check
```

---

## Production Single-Binary Build

Views and schema dumps are embedded via `//go:embed`. Compile your frontend assets and build a self-contained Go binary:

```bash
npm run build
go build -o laravel-go-admin .

# Run migrations and start the production server
./laravel-go-admin migrate --force
./laravel-go-admin
```

---

## Project Structure

```text
├── adminauth/             # Isolated admin Session/Cookie guard, multi-device sessions & RBAC resolver
├── bootstrap/app.go       # Application wiring (drivers, routes, middleware, migrations, seeders, commands)
├── commands/              # Custom console commands (e.g., admin:reset-password)
├── database/
│   ├── migrations/        # Forward-only database schema migrations
│   ├── seeders/           # Default super-admin, demo roles & RBAC menu/button permission tree seeders
│   └── factories/         # Model factories for testing
├── handlers/admin/        # Admin HTTP handlers (sessions, dashboard, users, roles, menus, profile)
├── models/                # ORM models, relationships & super-admin protection hooks
├── policies/              # Compile-time typed auth.Ability[models.AdminUser] authorization policies
├── queryutil/             # Safe pagination and column allow-list sorting helpers
├── resources/js/          # Inertia v3 + React 19 + Tailwind v4 (shadcn/ui style) frontend source
├── routes/admin.go        # /admin route group & permission middleware definitions
└── tests/feature/         # End-to-end HTTP feature tests
```

---

## License

Released under the [MIT License](./LICENSE).
