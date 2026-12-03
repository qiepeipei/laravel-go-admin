package users

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
	"app/policies"
	"app/queryutil"
)

type UserFilters struct {
	Search    string `json:"search"`
	Status    string `json:"status"`
	Sort      string `json:"sort"`
	Direction string `json:"direction"`
	PerPage   int    `json:"per_page"`
}

type RoleOption struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	Slug string `json:"slug"`
}

type AdminUserItem struct {
	ID                  int64              `json:"id"`
	Username            string             `json:"username"`
	Name                string             `json:"name"`
	Email               string             `json:"email"`
	AvatarURL           *string            `json:"avatar_url"`
	Status              models.AdminStatus `json:"status"`
	IsSuperAdmin        bool               `json:"is_super_admin"`
	Roles               []RoleOption       `json:"roles"`
	RoleIDs             []int64            `json:"role_ids"`
	ActiveSessionsCount int                `json:"active_sessions_count"`
	LastLoginAt         *time.Time         `json:"last_login_at"`
	LastLoginIP         *string            `json:"last_login_ip"`
	CreatedAt           time.Time          `json:"created_at"`
}

var allowedSortColumns = []string{"id", "username", "name", "email", "last_login_at", "created_at"}

func Index(r *web.Request) *web.Response {
	var filters UserFilters
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	sortCol, sortDesc := queryutil.ResolveSort(filters.Sort, filters.Direction, allowedSortColumns, "id", false)
	perPage := queryutil.ClampPerPage(filters.PerPage, 10, 100)

	q := model.Query[models.AdminUser]().
		With("roles").
		When(filters.Search != "", func(q *model.Builder[models.AdminUser]) *model.Builder[models.AdminUser] {
			pattern := "%" + filters.Search + "%"
			return q.WhereGroup(func(g *model.Builder[models.AdminUser]) *model.Builder[models.AdminUser] {
				return g.WhereLike("username", pattern, false).
					OrWhereLike("name", pattern, false).
					OrWhereLike("email", pattern, false)
			})
		}).
		When(filters.Status == string(models.AdminStatusActive) || filters.Status == string(models.AdminStatusDisabled),
			func(q *model.Builder[models.AdminUser]) *model.Builder[models.AdminUser] {
				return q.WhereEq("status", filters.Status)
			})

	if sortDesc {
		q = q.OrderByDesc(sortCol)
	} else {
		q = q.OrderBy(sortCol)
	}

	paginator, err := q.Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}

	userIDs := model.Keys(paginator.Items())
	sessionCountByUser := make(map[int64]int)
	if len(userIDs) > 0 {
		now := date.Now(r)
		activeSessions, err := model.Query[models.AdminSession]().
			WhereIn("admin_user_id", userIDs).
			WhereGt("expires_at", now).
			Get(r)
		if err != nil {
			return web.Fail(err)
		}
		for _, s := range activeSessions {
			sessionCountByUser[s.AdminUserID]++
		}
	}

	mapped := paginator.Map(func(u models.AdminUser) AdminUserItem {
		roleOpts := make([]RoleOption, 0, len(u.Roles))
		roleIDs := make([]int64, 0, len(u.Roles))
		for _, role := range u.Roles {
			roleOpts = append(roleOpts, RoleOption{ID: role.ID, Name: role.Name, Slug: role.Slug})
			roleIDs = append(roleIDs, role.ID)
		}
		return AdminUserItem{
			ID:                  u.ID,
			Username:            u.Username,
			Name:                u.Name,
			Email:               u.Email,
			AvatarURL:           adminauth.AvatarPublicURL(r, u.Avatar),
			Status:              u.Status,
			IsSuperAdmin:        u.IsSuperAdmin(),
			Roles:               roleOpts,
			RoleIDs:             roleIDs,
			ActiveSessionsCount: sessionCountByUser[u.ID],
			LastLoginAt:         u.LastLoginAt,
			LastLoginIP:         u.LastLoginIP,
			CreatedAt:           u.CreatedAt,
		}
	}).WithQueryString()

	roles, err := model.Query[models.AdminRole]().
		WhereEq("status", models.AdminStatusActive).
		OrderBy("sort").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	roleOptions := make([]RoleOption, 0, len(roles))
	for _, role := range roles {
		roleOptions = append(roleOptions, RoleOption{ID: role.ID, Name: role.Name, Slug: role.Slug})
	}

	return inertia.Render("Admin/Users/Index", inertia.Props{
		"users": mapped,
		"roles": roleOptions,
		"filters": map[string]any{
			"search":    filters.Search,
			"status":    filters.Status,
			"sort":      sortCol,
			"direction": map[bool]string{true: "desc", false: "asc"}[sortDesc],
		},
	})
}

type StoreUserForm struct {
	Username string  `json:"username" transform:"lowercase"`
	Name     string  `json:"name"`
	Email    string  `json:"email" transform:"lowercase"`
	Password string  `json:"password"`
	Status   string  `json:"status"`
	RoleIDs  []int64 `json:"role_ids"`
}

func (StoreUserForm) Authorize(r *web.Request) error {
	return adminauth.Authorize(r, "admin.users.create")
}

func (f *StoreUserForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Username, rule.Bail, rule.Required, rule.Min(3), rule.Max(64), rule.AlphaDash, model.Unique[models.AdminUser]()),
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Email, rule.Bail, rule.Required, rule.Email, rule.Max(255), model.Unique[models.AdminUser]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
		rule.Field(&f.RoleIDs, rule.Each(model.Exists[models.AdminRole]())),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreUserForm]()
	if err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		user := models.AdminUser{
			Username: form.Username,
			Name:     form.Name,
			Email:    form.Email,
			Password: hashed,
			Status:   models.AdminStatus(form.Status),
		}
		if err := model.Create(ctx, &user); err != nil {
			return err
		}
		_, err := model.Sync(ctx, &user, "roles", form.RoleIDs)
		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "管理员创建成功。")
	return web.Back()
}

type UpdateUserForm struct {
	Username string  `json:"username" transform:"lowercase"`
	Name     string  `json:"name"`
	Email    string  `json:"email" transform:"lowercase"`
	Password *string `json:"password"`
	Status   string  `json:"status"`
	RoleIDs  []int64 `json:"role_ids"`

	target models.AdminUser
}

func (UpdateUserForm) Authorize(r *web.Request) error {
	return adminauth.Authorize(r, "admin.users.update")
}

func (f *UpdateUserForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Username, rule.Bail, rule.Required, rule.Min(3), rule.Max(64), rule.AlphaDash, model.Unique[models.AdminUser]().Ignore(f.target)),
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Email, rule.Bail, rule.Required, rule.Email, rule.Max(255), model.Unique[models.AdminUser]().Ignore(f.target)),
		rule.Field(&f.Password, rule.Min(8), hash.Password),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
		rule.Field(&f.RoleIDs, rule.Each(model.Exists[models.AdminRole]())),
	)
}

func Update(r *web.Request) *web.Response {
	target, err := model.FromRoute[models.AdminUser](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateUserForm{target: target}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if target.ID == 1 && form.Status != string(models.AdminStatusActive) {
		return web.Invalid("status", "初始超级管理员账号不可被禁用。")
	}

	updates := db.Values{
		"username": form.Username,
		"name":     form.Name,
		"email":    form.Email,
		"status":   models.AdminStatus(form.Status),
	}

	var newPasswordHash string
	passwordChanged := false
	if form.Password != nil && *form.Password != "" {
		hashed, err := hash.Make(r, *form.Password)
		if err != nil {
			return web.Fail(err)
		}
		updates["password"] = hashed
		newPasswordHash = hashed
		passwordChanged = true
	}

	currAdmin := adminauth.Current(r)
	editingSelfActive := currAdmin != nil && currAdmin.ID == target.ID && form.Status == string(models.AdminStatusActive)

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Update(ctx, &target, updates); err != nil {
			return err
		}
		if passwordChanged {
			target.Password = newPasswordHash
		}
		if target.ID != 1 {
			if _, err := model.Sync(ctx, &target, "roles", form.RoleIDs); err != nil {
				return err
			}
		}
		if form.Status == string(models.AdminStatusDisabled) {
			if err := adminauth.ForceLogoutAll(ctx, &target); err != nil {
				return err
			}
		} else if passwordChanged && !editingSelfActive {
			if err := adminauth.ForceLogoutAll(ctx, &target); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	if passwordChanged && editingSelfActive {
		if err := adminauth.LogoutOtherDevices(r, &target); err != nil {
			return web.Fail(err)
		}
	}

	inertia.Flash(r, "toast", "管理员信息已更新。")
	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	target, err := model.FromRoute[models.AdminUser](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	if err := policies.AuthorizeAdmin(r, policies.DeleteAdminUser(r, &target)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &target); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "管理员账号已删除。")
	return web.Back()
}

func Kick(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.users.kick"); err != nil {
		return web.Fail(err)
	}

	target, err := model.FromRoute[models.AdminUser](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	if curr := adminauth.Current(r); curr != nil && curr.ID == target.ID {
		if err := adminauth.LogoutOtherDevices(r, &target); err != nil {
			return web.Fail(err)
		}
		inertia.Flash(r, "toast", "已强制下线您账号在其他设备上的全部会话。")
		return web.Back()
	}

	if err := adminauth.ForceLogoutAll(r, &target); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "已强制下线管理员 ["+target.Name+"] 的全部在线会话。")
	return web.Back()
}
