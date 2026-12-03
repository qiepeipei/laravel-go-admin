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

type DailyTrendPoint struct {
	Date       string `json:"date"`
	Logins     int    `json:"logins"`
	Operations int    `json:"operations"`
}

type RecentAuditItem struct {
	ID         int64     `json:"id"`
	Username   string    `json:"username"`
	Module     string    `json:"module"`
	Method     string    `json:"method"`
	Path       string    `json:"path"`
	StatusCode int       `json:"status_code"`
	DurationMs int64     `json:"duration_ms"`
	CreatedAt  time.Time `json:"created_at"`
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
	allMenus, err := model.Query[models.AdminMenu]().Get(r)
	if err != nil {
		return web.Fail(err)
	}
	totalMenus := int64(len(allMenus))
	var dirCount, pageMenuCount, buttonPermCount int
	for _, m := range allMenus {
		switch m.Type {
		case models.MenuTypeDirectory:
			dirCount++
		case models.MenuTypeMenu:
			pageMenuCount++
		case models.MenuTypeButton:
			buttonPermCount++
		}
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
	dictCount, err := model.Query[models.AdminDictItem]().Count(r)
	if err != nil {
		return web.Fail(err)
	}
	settingCount, err := model.Query[models.AdminSetting]().Count(r)
	if err != nil {
		return web.Fail(err)
	}

	// Build 7-day trend series from real login & operation audit tables.
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	sevenDaysAgo := todayStart.AddDate(0, 0, -6)
	cutoff := sevenDaysAgo.Add(-time.Second)

	loginRows, err := model.Query[models.AdminLoginLog]().WhereGt("created_at", cutoff).Get(r)
	if err != nil {
		return web.Fail(err)
	}
	auditRows, err := model.Query[models.AdminAuditLog]().WhereGt("created_at", cutoff).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	loginBuckets := make(map[string]int, 7)
	for _, row := range loginRows {
		key := row.CreatedAt.In(now.Location()).Format("01-02")
		loginBuckets[key]++
	}
	auditBuckets := make(map[string]int, 7)
	for _, row := range auditRows {
		key := row.CreatedAt.In(now.Location()).Format("01-02")
		auditBuckets[key]++
	}

	trendSeries := make([]DailyTrendPoint, 0, 7)
	for i := 0; i < 7; i++ {
		day := sevenDaysAgo.AddDate(0, 0, i)
		key := day.Format("01-02")
		trendSeries = append(trendSeries, DailyTrendPoint{
			Date:       key,
			Logins:     loginBuckets[key],
			Operations: auditBuckets[key],
		})
	}

	recentAuditsRaw, err := model.Query[models.AdminAuditLog]().Latest("id").Limit(5).Get(r)
	if err != nil {
		return web.Fail(err)
	}
	recentAudits := make([]RecentAuditItem, 0, len(recentAuditsRaw))
	for _, a := range recentAuditsRaw {
		recentAudits = append(recentAudits, RecentAuditItem{
			ID:         a.ID,
			Username:   a.Username,
			Module:     a.Module,
			Method:     a.Method,
			Path:       a.Path,
			StatusCode: a.StatusCode,
			DurationMs: a.DurationMs,
			CreatedAt:  a.CreatedAt,
		})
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
			"total_admins":      totalAdmins,
			"active_admins":     activeAdmins,
			"total_roles":       totalRoles,
			"total_menus":       totalMenus,
			"online_sessions":   onlineCount,
			"total_media":       mediaCount,
			"total_audit_logs":  auditCount,
			"dir_count":         dirCount,
			"page_menu_count":   pageMenuCount,
			"button_perm_count": buttonPermCount,
			"dict_count":        dictCount,
			"setting_count":     settingCount,
		},
		"trendSeries":    trendSeries,
		"recentAudits":   recentAudits,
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
