package adminauth

import (
	"context"
	"slices"

	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/model"

	"app/models"
)

type adminUserCtxKey struct{}
type adminSessionCtxKey struct{}

func WithAdmin(ctx context.Context, user *models.AdminUser, sess *models.AdminSession) context.Context {
	ctx = context.WithValue(ctx, adminUserCtxKey{}, user)
	if sess != nil {
		ctx = context.WithValue(ctx, adminSessionCtxKey{}, sess)
	}
	return ctx
}

func Current(ctx context.Context) *models.AdminUser {
	user, _ := ctx.Value(adminUserCtxKey{}).(*models.AdminUser)
	return user
}

func CurrentSession(ctx context.Context) *models.AdminSession {
	sess, _ := ctx.Value(adminSessionCtxKey{}).(*models.AdminSession)
	return sess
}

func Check(ctx context.Context) bool {
	return Current(ctx) != nil
}

type ResolvedAccess struct {
	Permissions []string               `json:"permissions"`
	Menus       []models.AdminMenuNode `json:"menus"`
}

var resolveAccessOnce = laravel.Once(func(ctx context.Context) (ResolvedAccess, error) {
	admin := Current(ctx)
	if admin == nil {
		return ResolvedAccess{
			Permissions: []string{},
			Menus:       []models.AdminMenuNode{},
		}, nil
	}

	allActiveMenus, err := model.Query[models.AdminMenu]().
		WhereEq("status", models.AdminStatusActive).
		OrderBy("sort").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return ResolvedAccess{}, err
	}

	if admin.IsSuperAdmin() {
		perms := []string{"*"}
		for _, m := range allActiveMenus {
			if m.Permission != nil && *m.Permission != "" && !slices.Contains(perms, *m.Permission) {
				perms = append(perms, *m.Permission)
			}
		}
		return ResolvedAccess{
			Permissions: perms,
			Menus:       models.BuildMenuTree(allActiveMenus, true),
		}, nil
	}

	var activeRoleIDs []int64
	for _, r := range admin.Roles {
		if r.Status == models.AdminStatusActive {
			activeRoleIDs = append(activeRoleIDs, r.ID)
		}
	}
	if len(activeRoleIDs) == 0 {
		return ResolvedAccess{
			Permissions: []string{},
			Menus:       []models.AdminMenuNode{},
		}, nil
	}

	rolesWithMenus, err := model.Query[models.AdminRole]().
		WhereIn("id", activeRoleIDs).
		With("menus").
		Get(ctx)
	if err != nil {
		return ResolvedAccess{}, err
	}

	allowedMenuIDs := make(map[int64]bool)
	for _, r := range rolesWithMenus {
		for _, m := range r.Menus {
			if m.Status == models.AdminStatusActive {
				allowedMenuIDs[m.ID] = true
			}
		}
	}

	menuByID := make(map[int64]models.AdminMenu, len(allActiveMenus))
	for _, m := range allActiveMenus {
		menuByID[m.ID] = m
	}

	// Ensure ancestor directories of granted menus are included so sidebar hierarchy stays intact.
	for id := range allowedMenuIDs {
		curr, ok := menuByID[id]
		for ok && curr.ParentID != nil {
			parentID := *curr.ParentID
			allowedMenuIDs[parentID] = true
			curr, ok = menuByID[parentID]
		}
	}

	perms := make([]string, 0)
	allowedMenus := make([]models.AdminMenu, 0, len(allowedMenuIDs))
	for _, m := range allActiveMenus {
		if !allowedMenuIDs[m.ID] {
			continue
		}
		allowedMenus = append(allowedMenus, m)
		if m.Permission != nil && *m.Permission != "" && !slices.Contains(perms, *m.Permission) {
			perms = append(perms, *m.Permission)
		}
	}

	return ResolvedAccess{
		Permissions: perms,
		Menus:       models.BuildMenuTree(allowedMenus, true),
	}, nil
})

func Access(ctx context.Context) (ResolvedAccess, error) {
	return resolveAccessOnce(ctx)
}

func Can(ctx context.Context, permission string) (bool, error) {
	admin := Current(ctx)
	if admin == nil {
		return false, nil
	}
	if permission == "" || admin.IsSuperAdmin() {
		return true, nil
	}
	access, err := Access(ctx)
	if err != nil {
		return false, err
	}
	return slices.Contains(access.Permissions, "*") || slices.Contains(access.Permissions, permission), nil
}

func Authorize(ctx context.Context, permission string) error {
	admin := Current(ctx)
	if admin == nil {
		return auth.ErrUnauthenticated
	}
	allowed, err := Can(ctx, permission)
	if err != nil {
		return err
	}
	if !allowed {
		return auth.Deny("您没有执行该操作的权限（缺少权限码：" + permission + "）。")
	}
	return nil
}
