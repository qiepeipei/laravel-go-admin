package audits

import (
	"time"

	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
	"app/queryutil"
)

type AuditFilters struct {
	Search  string `json:"search"`
	Method  string `json:"method"`
	Module  string `json:"module"`
	PerPage int    `json:"per_page"`
}

func OperationIndex(r *web.Request) *web.Response {
	var filters AuditFilters
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	perPage := queryutil.ClampPerPage(filters.PerPage, 15, 100)

	q := model.Query[models.AdminAuditLog]().
		When(filters.Search != "", func(q *model.Builder[models.AdminAuditLog]) *model.Builder[models.AdminAuditLog] {
			p := "%" + filters.Search + "%"
			return q.WhereGroup(func(g *model.Builder[models.AdminAuditLog]) *model.Builder[models.AdminAuditLog] {
				return g.WhereLike("username", p, false).
					OrWhereLike("action", p, false).
					OrWhereLike("path", p, false)
			})
		}).
		When(filters.Method != "", func(q *model.Builder[models.AdminAuditLog]) *model.Builder[models.AdminAuditLog] {
			return q.WhereEq("method", filters.Method)
		}).
		When(filters.Module != "", func(q *model.Builder[models.AdminAuditLog]) *model.Builder[models.AdminAuditLog] {
			return q.WhereEq("module", filters.Module)
		}).
		Latest("id")

	logs, err := q.Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Admin/Audits/Operations", inertia.Props{
		"logs": logs.WithQueryString(),
		"filters": map[string]string{
			"search": filters.Search,
			"method": filters.Method,
			"module": filters.Module,
		},
	})
}

type PruneForm struct {
	KeepDays int `json:"keep_days"`
}

func (f *PruneForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.KeepDays, rule.Between(0, 3650)),
	)
}

func PruneOperations(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.audits.prune"); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[PruneForm]()
	if err != nil {
		return web.Fail(err)
	}

	q := model.Query[models.AdminAuditLog]()
	if form.KeepDays > 0 {
		cutoff := date.Now(r).Add(-time.Duration(form.KeepDays) * 24 * time.Hour)
		q = q.WhereLt("created_at", cutoff)
	}
	if _, err := q.Delete(r); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "过期操作审计日志已清理。")
	return web.Back()
}

type LoginLogFilters struct {
	Search  string `json:"search"`
	Status  string `json:"status"`
	PerPage int    `json:"per_page"`
}

func LoginIndex(r *web.Request) *web.Response {
	var filters LoginLogFilters
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	perPage := queryutil.ClampPerPage(filters.PerPage, 15, 100)

	q := model.Query[models.AdminLoginLog]().
		When(filters.Search != "", func(q *model.Builder[models.AdminLoginLog]) *model.Builder[models.AdminLoginLog] {
			p := "%" + filters.Search + "%"
			return q.WhereGroup(func(g *model.Builder[models.AdminLoginLog]) *model.Builder[models.AdminLoginLog] {
				return g.WhereLike("username", p, false).
					OrWhereLike("ip_address", p, false).
					OrWhereLike("device_name", p, false)
			})
		}).
		When(filters.Status != "", func(q *model.Builder[models.AdminLoginLog]) *model.Builder[models.AdminLoginLog] {
			return q.WhereEq("status", filters.Status)
		}).
		Latest("id")

	logs, err := q.Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Admin/Audits/Logins", inertia.Props{
		"logs": logs.WithQueryString(),
		"filters": map[string]string{
			"search": filters.Search,
			"status": filters.Status,
		},
	})
}

func PruneLogins(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.login_logs.prune"); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[PruneForm]()
	if err != nil {
		return web.Fail(err)
	}

	q := model.Query[models.AdminLoginLog]()
	if form.KeepDays > 0 {
		cutoff := date.Now(r).Add(-time.Duration(form.KeepDays) * 24 * time.Hour)
		q = q.WhereLt("created_at", cutoff)
	}
	if _, err := q.Delete(r); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "过期登录日志已清理。")
	return web.Back()
}
