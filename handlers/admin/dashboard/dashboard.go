package dashboard

import (
	"runtime"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
)

type OnlineSessionItem struct {
	ID           int64     `json:"id"`
	AdminName    string    `json:"admin_name"`
	Username     string    `json:"username"`
	DeviceName   string    `json:"device_name"`
	IPAddress    string    `json:"ip_address"`
	LastActiveAt time.Time `json:"last_active_at"`
	IsCurrent    bool      `json:"is_current"`
}

func Show(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dashboard.view"); err != nil {
		return web.Fail(err)
	}

	now := date.Now(r)

	totalAdmins, err := model.Query[models.AdminUser]().Count(r)
	if err != nil {
		return web.Fail(err)
	}
	activeAdmins, err := model.Query[models.AdminUser]().WhereEq("status", models.AdminStatusActive).Count(r)
	if err != nil {
		return web.Fail(err)
	}
	totalRoles, err := model.Query[models.AdminRole]().Count(r)
	if err != nil {
		return web.Fail(err)
	}
	totalMenus, err := model.Query[models.AdminMenu]().Count(r)
	if err != nil {
		return web.Fail(err)
	}
	onlineCount, err := model.Query[models.AdminSession]().WhereGt("expires_at", now).Count(r)
	if err != nil {
		return web.Fail(err)
	}
	mediaCount, err := model.Query[models.AdminAttachment]().Count(r)
	if err != nil {
		return web.Fail(err)
	}
	auditCount, err := model.Query[models.AdminAuditLog]().Count(r)
	if err != nil {
		return web.Fail(err)
	}

	recentSessions, err := model.Query[models.AdminSession]().
		WhereGt("expires_at", now).
		With("admin_user").
		Latest("last_active_at").
		Limit(6).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	var currentSessID int64
	if curr := adminauth.CurrentSession(r); curr != nil {
		currentSessID = curr.ID
	}

	items := make([]OnlineSessionItem, 0, len(recentSessions))
	for _, s := range recentSessions {
		ip := "-"
		if s.IPAddress != nil && *s.IPAddress != "" {
			ip = *s.IPAddress
		}
		adminName := "未知管理员"
		username := "-"
		if s.AdminUser != nil {
			adminName = s.AdminUser.Name
			username = s.AdminUser.Username
		}
		items = append(items, OnlineSessionItem{
			ID:           s.ID,
			AdminName:    adminName,
			Username:     username,
			DeviceName:   s.DeviceName,
			IPAddress:    ip,
			LastActiveAt: s.LastActiveAt,
			IsCurrent:    s.ID == currentSessID,
		})
	}

	return inertia.Render("Admin/Dashboard/Index", inertia.Props{
		"stats": map[string]any{
			"total_admins":     totalAdmins,
			"active_admins":    activeAdmins,
			"total_roles":      totalRoles,
			"total_menus":      totalMenus,
			"online_sessions":  onlineCount,
			"total_media":      mediaCount,
			"total_audit_logs": auditCount,
		},
		"recentSessions": items,
		"systemInfo": map[string]string{
			"laravel_version": laravel.Version,
			"go_version":      runtime.Version(),
			"database_driver": dialectLabel(db.From(r).Dialect()),
			"os_arch":         runtime.GOOS + "/" + runtime.GOARCH,
		},
	})
}

func dialectLabel(d db.Dialect) string {
	switch d {
	case db.SQLite:
		return "SQLite"
	case db.Postgres:
		return "PostgreSQL"
	case db.MySQL:
		return "MySQL"
	case db.MariaDB:
		return "MariaDB"
	default:
		return "SQL"
	}
}
