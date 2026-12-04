---
name: admin-panel
description: Guides building new admin modules, RBAC permissions, isolated adminauth handlers, and shadcn/ui Inertia pages in laravel-go-admin. Use when adding or modifying routes, handlers, models, or React pages under /admin.
---

# Developing Admin Modules in `laravel-go-admin`

## Architecture Essentials

1. **Physical Guard Isolation (`app/adminauth`)**
   - Foreground `models.User` uses Laravel's built-in `auth.Session[models.User]{}`.
   - Admin `models.AdminUser` uses `adminauth.Session{}` + `adminauth.Authenticate{}` mounted on `/admin` in `routes/admin.go`.
   - Read the signed-in admin via `adminauth.Current(r)` (never `models.CurrentUser(r)`, which returns the foreground user).
   - Shared Inertia props on `/admin/*` are available under `admin.user`, `admin.menus`, and `admin.permissions` via `useAdmin()` in `@/hooks/use-admin`.

2. **RBAC Menu & Button Permissions**
   - Permissions follow `<scope>.<resource>.<action>`, e.g. `admin.orders.view`, `admin.orders.create`, `admin.orders.update`, `admin.orders.delete`.
   - Protect `GET` index/show routes with `adminauth.RequirePermission{Permission: "admin.<resource>.view"}`.
   - Protect `POST`/`PUT`/`DELETE` handlers or form `Authorize(r *web.Request) error` methods with `adminauth.Authorize(r, "admin.<resource>.<action>")` or `policies.AuthorizeAdmin(r, ability)`.
   - On the frontend, wrap action buttons in `<Can permission="admin.<resource>.<action>">...</Can>`.

3. **Safe Sorting & Filtering (`app/queryutil`)**
   - `model.Query[T]()` panics if given an unknown column name. Always pass user-supplied sort fields through `queryutil.ResolveSort(sortField, sortDir, allowedColumns, defaultCol, defaultDesc)`.

4. **Audit Logging, Dynamic Settings, i18n & Media (`P0` Core)**
   - **Audit Logging**: `adminauth.AuditLogger("<module>")` middleware automatically records `POST`/`PUT`/`PATCH`/`DELETE` mutations into `admin_audit_logs` with recursive sensitive-field redaction (`password`, `secret`, `token`, `api_key`, etc.).
   - **System Settings**: Read runtime configuration via `settings.String(ctx, "key", fallback)`, `settings.Int(...)`, or `settings.Bool(...)` (`app/settings`). Secrets stored with `type = "secret"` are AES-256 encrypted at rest via `go.laravel.com/crypt` and cached via `cache.Remember`; call `settings.Invalidate(ctx)` after mutating `admin_settings`.
   - **Bilingual UI (`EN / 中文`)**: Use `const { locale, t } = useI18n()` from `@/lib/i18n` (`t('中文文案', 'English text')`), and populate both `title` (Chinese) and `title_en` (English) when creating `admin_menus` entries.
   - **Media & Universal S3/OSS Uploads (`app/filestore`)**: Always store uploaded files via `filestore.StoreUpload(r, upload, dir)`, resolve URLs via `filestore.ResolveURL(r, disk, path)`, and delete via `filestore.Delete(r, disk, path)` so all uploads automatically route through S3-compatible OSS (Cloudflare R2, Aliyun OSS, Tencent COS, AWS S3, MinIO) whenever `upload.driver = "s3"` is enabled in `/admin/settings`. On the frontend, reuse `<MediaPickerModal />` from `@/components/admin/MediaPickerModal`.

5. **Frontend Page Structure**
   - Place admin pages in `resources/js/pages/Admin/<Resource>/Index.tsx` and wrap them in `<AdminLayout title="..." breadcrumbs={[...]}>`.
   - Reuse UI primitives from `@/components/ui/primitives` (`Button`, `Input`, `Select`, `Badge`, `Card`, `Modal`, `FieldError`) and `@/components/admin/Pagination`.
