package routes

import (
	"go.laravel.com/head"
	"go.laravel.com/routing"

	"app/adminauth"
	"app/handlers/admin/audits"
	"app/handlers/admin/dashboard"
	"app/handlers/admin/dictionaries"
	"app/handlers/admin/media"
	"app/handlers/admin/menus"
	"app/handlers/admin/profile"
	"app/handlers/admin/roles"
	"app/handlers/admin/sessions"
	settingshandler "app/handlers/admin/settings"
	"app/handlers/admin/users"
)

func registerAdminRoutes(route *routing.Router) {
	admin := route.Prefix("/admin").
		Name("admin.").
		Middleware(adminauth.Session{}).
		WithHead(head.Head{Robots: "noindex, nofollow"})

	guest := admin.Middleware(adminauth.RedirectIfAuthenticated{})
	guest.Get("/login", sessions.Create).Name("login").WithHead(head.Head{Title: "Sign In"})
	guest.Post("/login", sessions.Store).Name("login.store")

	authed := admin.Middleware(adminauth.Authenticate{}, adminauth.AuditLogger{})
	authed.Post("/logout", sessions.Destroy).Name("logout")
	authed.Get("/", dashboard.Show).Name("dashboard").WithHead(head.Head{Title: "Dashboard"})

	// Profile & Multi-Device Session Management
	authed.Get("/profile", profile.Edit).Name("profile.edit").WithHead(head.Head{Title: "Profile"})
	authed.Put("/profile", profile.Update).Name("profile.update")
	authed.Post("/profile/avatar", profile.UpdateAvatar).Name("profile.avatar")
	authed.Put("/profile/password", profile.UpdatePassword).Name("profile.password")
	authed.Delete("/profile/sessions/{session}", profile.DestroySession).
		Where("session", routing.Number).
		Name("profile.sessions.destroy")
	authed.Post("/profile/sessions/logout-others", profile.DestroyOtherSessions).
		Name("profile.sessions.logout_others")

	// Admin Users RBAC CRUD
	authed.Get("/users", users.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.users.view"}).
		Name("users.index").
		WithHead(head.Head{Title: "Admin Users"})
	authed.Post("/users", users.Store).Name("users.store")
	authed.Put("/users/{user}", users.Update).Where("user", routing.Number).Name("users.update")
	authed.Delete("/users/{user}", users.Destroy).Where("user", routing.Number).Name("users.destroy")
	authed.Post("/users/{user}/kick", users.Kick).Where("user", routing.Number).Name("users.kick")

	// Admin Roles & Permission Assignment CRUD
	authed.Get("/roles", roles.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.roles.view"}).
		Name("roles.index").
		WithHead(head.Head{Title: "Roles"})
	authed.Post("/roles", roles.Store).Name("roles.store")
	authed.Put("/roles/{role}", roles.Update).Where("role", routing.Number).Name("roles.update")
	authed.Delete("/roles/{role}", roles.Destroy).Where("role", routing.Number).Name("roles.destroy")

	// Admin Menu & Button Permission Tree CRUD
	authed.Get("/menus", menus.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.menus.view"}).
		Name("menus.index").
		WithHead(head.Head{Title: "Menus & Permissions"})
	authed.Post("/menus", menus.Store).Name("menus.store")
	authed.Put("/menus/{menu}", menus.Update).Where("menu", routing.Number).Name("menus.update")
	authed.Delete("/menus/{menu}", menus.Destroy).Where("menu", routing.Number).Name("menus.destroy")

	// System Dynamic Settings
	authed.Get("/settings", settingshandler.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.settings.view"}).
		Name("settings.index").
		WithHead(head.Head{Title: "System Settings"})
	authed.Put("/settings", settingshandler.UpdateBatch).Name("settings.update")
	authed.Post("/settings/test-s3", settingshandler.TestS3).Name("settings.test_s3")
	authed.Post("/settings", settingshandler.Store).Name("settings.store")
	authed.Delete("/settings/{setting}", settingshandler.Destroy).
		Where("setting", routing.Number).
		Name("settings.destroy")

	// Data Dictionaries
	authed.Get("/dictionaries", dictionaries.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.dicts.view"}).
		Name("dicts.index").
		WithHead(head.Head{Title: "Dictionaries"})
	authed.Post("/dictionaries/types", dictionaries.StoreType).Name("dicts.types.store")
	authed.Put("/dictionaries/types/{type}", dictionaries.UpdateType).
		Where("type", routing.Number).
		Name("dicts.types.update")
	authed.Delete("/dictionaries/types/{type}", dictionaries.DestroyType).
		Where("type", routing.Number).
		Name("dicts.types.destroy")
	authed.Post("/dictionaries/items", dictionaries.StoreItem).Name("dicts.items.store")
	authed.Put("/dictionaries/items/{item}", dictionaries.UpdateItem).
		Where("item", routing.Number).
		Name("dicts.items.update")
	authed.Delete("/dictionaries/items/{item}", dictionaries.DestroyItem).
		Where("item", routing.Number).
		Name("dicts.items.destroy")

	// Media / Attachment Library
	authed.Get("/media", media.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.media.view"}).
		Name("media.index").
		WithHead(head.Head{Title: "Media Library"})
	authed.Post("/media", media.Store).Name("media.store")
	authed.Delete("/media/{attachment}", media.Destroy).
		Where("attachment", routing.Number).
		Name("media.destroy")

	// Security Audit Center (Operation Logs & Login Logs)
	authed.Get("/audit-logs", audits.OperationIndex).
		Middleware(adminauth.RequirePermission{Permission: "admin.audits.view"}).
		Name("audits.index").
		WithHead(head.Head{Title: "Operation Logs"})
	authed.Post("/audit-logs/prune", audits.PruneOperations).Name("audits.prune")

	authed.Get("/login-logs", audits.LoginIndex).
		Middleware(adminauth.RequirePermission{Permission: "admin.login_logs.view"}).
		Name("login_logs.index").
		WithHead(head.Head{Title: "Login Logs"})
	authed.Post("/login-logs/prune", audits.PruneLogins).Name("login_logs.prune")
}
