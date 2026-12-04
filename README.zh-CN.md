<div align="center">

# Laravel Go Admin

**基于官方 [Laravel for Go](https://laravel.com/go/docs) 构建的现代化开箱即用后台管理系统脚手架。**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Laravel Go](https://img.shields.io/badge/Laravel_Go-v0.1+-FF2D20?logo=laravel&logoColor=white)](https://laravel.com/go/docs)
[![Inertia v3](https://img.shields.io/badge/Inertia-v3-9553E9)](https://inertiajs.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

[English](./README.md) | **简体中文**

</div>

---

## 项目简介

**Laravel Go Admin** 是基于 **Go 1.27+**、**Inertia v3**、**React 19**、**TypeScript** 与 **Tailwind CSS v4**（`shadcn/ui` 设计语言）打造的全栈后台管理系统脚手架。支持单文件二进制编译部署、前后台账号物理隔离、多端活跃会话实时追踪与单点踢出、三合一 RBAC 菜单按钮权限树、深浅色主题切换，并内置 AI 编程代理规范（`AGENTS.md` 与 `.agents/skills/`）。

## 核心特性

- **原生全栈零冗余** — 直接构建在 Laravel Go 官方 `net/http` 基座之上，配合 Inertia v3 + React 19 + Vite Plus（Rolldown）实现毫秒级构建，无需重复编写前后端 JSON 胶水层。
- **前后台物理隔离认证 (`app/adminauth`)** — 独立 `admin_users` 表与专属 Session / Remember Cookie 守卫，完整保留框架默认 `users` 表与 `auth.Session[models.User]` 供前台 C 端与 API 业务自由扩展，前后台会话互不干扰。
- **可视化多端会话与精准踢出 (`admin_sessions`)**
  - 实时记录各登录终端的浏览器/操作系统、IP 地址与最后活跃时间；
  - 个人中心支持查看所有在线设备、**单设备精准踢出**与**一键下线其他所有设备**；
  - 修改密码或超管禁用账号后，密码哈希指纹自动轮换，其余在线终端下次请求秒级失效下线；
  - 默认开启 Inertia `EncryptHistory` 历史加密，退出后点击浏览器“后退”绝不泄露后台缓存页面。
- **三合一 RBAC 权限模型** — 统一树形结构管理「目录分组 · 页面路由 · 按钮级权限码」，配合 `model.Sync` 事务级关联同步、后端 `auth.Ability[models.AdminUser]` 编译期类型安全策略、超管防误删保护钩子与前端 `<Can permission="...">` 组件实现前后端双重权限闭环。
- **全链路安全审计中心 (`admin_audit_logs` & `admin_login_logs`)** — 无侵入 `AuditLogger` 中间件自动记录后台写操作模块、耗时、状态码及自动脱敏的 JSON 请求载荷快照，同时完整追踪登录成功、失败与限流拦截记录。
- **动态系统配置与数据字典** — 支持分组管理运行时参数（`app/settings` 自动联动 `cache` 缓存与 `crypt` **AES-256 敏感密钥加密落库**），并提供分栏式数据字典与徽标样式管理。
- **通用 S3 / OSS 对象存储动态切流与媒体库 (`app/filestore` & `admin_attachments`)** — 后台可视化配置并一键探测连通性，零重启无缝兼容 **Cloudflare R2**、**阿里云 OSS**、**腾讯云 COS**、**AWS S3**、**华为云 OBS** 与 **MinIO** 等全部 S3 协议存储（支持 R2 控制台带桶路径地址自动解析与密钥 AES-256 加密落盘）；启用后全站所有上传接口（媒体中心、管理员头像等）自动切流至 OSS，并内置可复用的 `<MediaPickerModal />` 组件。
- **多品牌色现代 SaaS 界面、双语切换 (`EN / 中文`) + `⌘K` 命令面板** — 采用悬浮内嵌工作区（Sidebar Inset）布局，内置 5 套实时品牌主题色切换、Recharts 可视化趋势图表、Radix UI 交互组件、零刷新中英文切换及 `Ctrl/⌘ + K` 全局命令搜索面板。
- **三数据库驱动开箱切换** — 同时内置纯 Go 版 **SQLite**（无需 CGO，Clone 即跑）、**PostgreSQL** 与 **MySQL / MariaDB** 驱动，一行 `.env` 切换开发与生产环境。
- **AI-Ready 架构** — 内置版本匹配的框架技能包与 `.agents/skills/admin-panel` 后台扩展指南，让 AI Agent 扩展业务模块时自动遵循项目的鉴权、白名单排序与 UI 规范。

---

## 环境要求

- **Go** `1.27+`
- **Node.js** `22.18+` / `24.11+` / `26+`
- **Laravel CLI** *(可选，所有命令亦可通过 `go run . <command>` 直接运行)*

```bash
# macOS / Linux 安装 Laravel CLI
curl -fsSL https://laravel.com/install.sh | sh

# Windows PowerShell 安装 Laravel CLI
powershell -ExecutionPolicy Bypass -c "irm https://laravel.com/install.ps1 | iex"
```

---

## 30 秒快速启动

默认配置使用零外部依赖的纯 Go **SQLite**（`storage/database.sqlite`），无需预先安装数据库服务即可直接运行：

```bash
# 1. 克隆仓库并安装前端依赖
git clone https://github.com/qiepeipei/laravel-go-admin.git
cd laravel-go-admin
cp .env.example .env
npm install

# 2. 生成应用加密密钥并执行迁移与初始 RBAC 种子
laravel key:generate
laravel migrate:fresh --seed

# 3. 启动全栈热重载开发服务（Go Web + Queue + Vite Plus）
laravel dev
```

打开浏览器访问 **`http://127.0.0.1:8000/admin`** 即可使用内置演示账号登录：

| 演示角色 | 登录账号 | 默认密码 | 权限范围 |
| :--- | :--- | :--- | :--- |
| **超级管理员** | `admin` | `password` | 拥有全量系统菜单与全部按钮权限（内置防误删保护） |
| **系统运营** | `operator` | `password` | 可浏览权限模块并新增/编辑管理员，无高危删除与角色变更权限 |

---

## 切换数据库（SQLite / PostgreSQL / MySQL）

项目已在 `bootstrap/app.go` 中同时挂载 `sqlite.Driver`、`postgres.Driver` 与 `mysql.Driver`，修改 `.env` 中的 `DATABASE_URL` 后重新执行 `laravel migrate --seed` 即可：

```dotenv
# SQLite（默认本地零配置体验）
DATABASE_URL=sqlite:storage/database.sqlite

# PostgreSQL（官方生产环境首选）
DATABASE_URL=postgres://postgres:secret@127.0.0.1:5432/laravel_go_admin

# MySQL 8+ / MariaDB
DATABASE_URL=mysql://root:secret@127.0.0.1:3306/laravel_go_admin
```

---

## 常用运维与质量检查命令

```bash
# 查看全部后台路由与中间件
laravel route:list --path=admin

# 命令行应急重置管理员密码并强制下线其所有历史会话
laravel admin:reset-password
laravel admin:reset-password --username=admin --password=new-password-123

# 运行全量 Go 自动化测试（含前后台隔离、登录限流、多端踢出、RBAC 越权拦截测试）
go test ./...
go vet ./...

# 前端 TypeScript 类型检查与 Vite Plus 代码规范校验
npm run types:check
npm run check
```

---

## 生产环境单二进制构建

视图模板与数据库 Schema 均通过 `//go:embed` 内嵌，构建前端静态资源后可直接编译为独立可执行文件：

```bash
npm run build
go build -o laravel-go-admin .

# 生产服务器执行数据库迁移并启动服务
./laravel-go-admin migrate --force
./laravel-go-admin
```

---

## 目录结构

```text
├── adminauth/             # 后台物理隔离 Session/Cookie 守卫、多端会话管理与权限解析
├── bootstrap/app.go       # 框架核心装配（驱动、路由、中间件、迁移、种子、命令）
├── commands/              # 自定义终端命令（如 admin:reset-password）
├── database/
│   ├── migrations/        # 前向数据库 Schema 迁移
│   ├── seeders/           # 超管账号、示范角色与 RBAC 菜单按钮权限树种子
│   └── factories/         # 测试模型工厂
├── handlers/admin/        # 后台业务处理器（sessions, dashboard, users, roles, menus, profile）
├── models/                # ORM 模型、多对多关联与内置超管保护 Hooks
├── policies/              # 基于泛型 auth.Ability[models.AdminUser] 的编译期授权策略
├── queryutil/             # 安全的分页与排序字段白名单工具
├── resources/js/          # Inertia v3 + React 19 + Tailwind v4 (shadcn/ui 风格) 前端源码
├── routes/admin.go        # /admin 路由组与权限中间件定义
└── tests/feature/         # 端到端 HTTP 特性测试套件
```

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
