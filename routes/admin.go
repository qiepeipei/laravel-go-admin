package routes

import (
	"go.laravel.com/head"
	"go.laravel.com/routing"

	"app/adminauth"
	"app/handlers/admin/dashboard"
	"app/handlers/admin/menus"
	"app/handlers/admin/profile"
	"app/handlers/admin/roles"
	"app/handlers/admin/sessions"
	"app/handlers/admin/users"
)

func registerAdminRoutes(route *routing.Router) {
	admin := route.Prefix("/admin").
		Name("admin.").
		Middleware(adminauth.Session{}).
		WithHead(head.Head{Robots: "noindex, nofollow"})

	guest := admin.Middleware(adminauth.RedirectIfAuthenticated{})
	guest.Get("/login", sessions.Create).Name("login").WithHead(head.Head{Title: "管理员登录"})
	guest.Post("/login", sessions.Store).Name("login.store")

	authed := admin.Middleware(adminauth.Authenticate{})
	authed.Post("/logout", sessions.Destroy).Name("logout")
	authed.Get("/", dashboard.Show).Name("dashboard").WithHead(head.Head{Title: "工作台"})

	// Profile & Multi-Device Session Management
	authed.Get("/profile", profile.Edit).Name("profile.edit").WithHead(head.Head{Title: "个人中心"})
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
		WithHead(head.Head{Title: "管理员管理"})
	authed.Post("/users", users.Store).Name("users.store")
	authed.Put("/users/{user}", users.Update).Where("user", routing.Number).Name("users.update")
	authed.Delete("/users/{user}", users.Destroy).Where("user", routing.Number).Name("users.destroy")
	authed.Post("/users/{user}/kick", users.Kick).Where("user", routing.Number).Name("users.kick")

	// Admin Roles & Permission Assignment CRUD
	authed.Get("/roles", roles.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.roles.view"}).
		Name("roles.index").
		WithHead(head.Head{Title: "角色管理"})
	authed.Post("/roles", roles.Store).Name("roles.store")
	authed.Put("/roles/{role}", roles.Update).Where("role", routing.Number).Name("roles.update")
	authed.Delete("/roles/{role}", roles.Destroy).Where("role", routing.Number).Name("roles.destroy")

	// Admin Menu & Button Permission Tree CRUD
	authed.Get("/menus", menus.Index).
		Middleware(adminauth.RequirePermission{Permission: "admin.menus.view"}).
		Name("menus.index").
		WithHead(head.Head{Title: "菜单与权限"})
	authed.Post("/menus", menus.Store).Name("menus.store")
	authed.Put("/menus/{menu}", menus.Update).Where("menu", routing.Number).Name("menus.update")
	authed.Delete("/menus/{menu}", menus.Destroy).Where("menu", routing.Number).Name("menus.destroy")
}
