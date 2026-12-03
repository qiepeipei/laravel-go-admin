package roles

import (
	"context"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
	"app/policies"
)

type RoleItem struct {
	ID          int64              `json:"id"`
	Name        string             `json:"name"`
	Slug        string             `json:"slug"`
	Description *string            `json:"description"`
	Status      models.AdminStatus `json:"status"`
	Sort        int                `json:"sort"`
	IsProtected bool               `json:"is_protected"`
	UsersCount  int                `json:"users_count"`
	MenuIDs     []int64            `json:"menu_ids"`
	CreatedAt   time.Time          `json:"created_at"`
}

func Index(r *web.Request) *web.Response {
	roles, err := model.Query[models.AdminRole]().
		With("menus", "users").
		OrderBy("sort").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	items := make([]RoleItem, 0, len(roles))
	for _, role := range roles {
		menuIDs := make([]int64, 0, len(role.Menus))
		for _, m := range role.Menus {
			menuIDs = append(menuIDs, m.ID)
		}
		items = append(items, RoleItem{
			ID:          role.ID,
			Name:        role.Name,
			Slug:        role.Slug,
			Description: role.Description,
			Status:      role.Status,
			Sort:        role.Sort,
			IsProtected: role.Slug == models.SuperAdminRoleSlug,
			UsersCount:  len(role.Users),
			MenuIDs:     menuIDs,
			CreatedAt:   role.CreatedAt,
		})
	}

	allMenus, err := model.Query[models.AdminMenu]().
		OrderBy("sort").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Admin/Roles/Index", inertia.Props{
		"roles":    items,
		"menuTree": models.BuildMenuTree(allMenus, false),
	})
}

type StoreRoleForm struct {
	Name        string  `json:"name"`
	Slug        string  `json:"slug" transform:"lowercase"`
	Description *string `json:"description"`
	Status      string  `json:"status"`
	Sort        int     `json:"sort"`
	MenuIDs     []int64 `json:"menu_ids"`
}

func (StoreRoleForm) Authorize(r *web.Request) error {
	return adminauth.Authorize(r, "admin.roles.create")
}

func (f *StoreRoleForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Slug, rule.Bail, rule.Required, rule.Max(100), rule.AlphaDash, model.Unique[models.AdminRole]()),
		rule.Field(&f.Description, rule.Max(255)),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
		rule.Field(&f.Sort, rule.Between(0, 9999)),
		rule.Field(&f.MenuIDs, rule.Each(model.Exists[models.AdminMenu]())),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreRoleForm]()
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		role := models.AdminRole{
			Name:        form.Name,
			Slug:        form.Slug,
			Description: form.Description,
			Status:      models.AdminStatus(form.Status),
			Sort:        form.Sort,
		}
		if err := model.Create(ctx, &role); err != nil {
			return err
		}
		if role.Slug != models.SuperAdminRoleSlug {
			if _, err := model.Sync(ctx, &role, "menus", form.MenuIDs); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "角色创建成功。")
	return web.Back()
}

type UpdateRoleForm struct {
	Name        string  `json:"name"`
	Slug        string  `json:"slug" transform:"lowercase"`
	Description *string `json:"description"`
	Status      string  `json:"status"`
	Sort        int     `json:"sort"`
	MenuIDs     []int64 `json:"menu_ids"`

	target models.AdminRole
}

func (UpdateRoleForm) Authorize(r *web.Request) error {
	return adminauth.Authorize(r, "admin.roles.update")
}

func (f *UpdateRoleForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Slug, rule.Bail, rule.Required, rule.Max(100), rule.AlphaDash, model.Unique[models.AdminRole]().Ignore(f.target)),
		rule.Field(&f.Description, rule.Max(255)),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
		rule.Field(&f.Sort, rule.Between(0, 9999)),
		rule.Field(&f.MenuIDs, rule.Each(model.Exists[models.AdminMenu]())),
	)
}

func Update(r *web.Request) *web.Response {
	role, err := model.FromRoute[models.AdminRole](r, "role")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateRoleForm{target: role}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if role.Slug == models.SuperAdminRoleSlug {
		if form.Slug != models.SuperAdminRoleSlug {
			return web.Invalid("slug", "内置超级管理员角色标识不可修改。")
		}
		if form.Status != string(models.AdminStatusActive) {
			return web.Invalid("status", "内置超级管理员角色不可被禁用。")
		}
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Update(ctx, &role, db.Values{
			"name":        form.Name,
			"slug":        form.Slug,
			"description": form.Description,
			"status":      models.AdminStatus(form.Status),
			"sort":        form.Sort,
		}); err != nil {
			return err
		}
		if role.Slug != models.SuperAdminRoleSlug {
			if _, err := model.Sync(ctx, &role, "menus", form.MenuIDs); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "角色与菜单权限已保存。")
	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	role, err := model.FromRoute[models.AdminRole](r, "role")
	if err != nil {
		return web.Fail(err)
	}

	if err := policies.AuthorizeAdmin(r, policies.DeleteAdminRole(r, &role)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &role); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "角色已删除。")
	return web.Back()
}
