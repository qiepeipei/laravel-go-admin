package policies

import (
	"context"
	"slices"

	"go.laravel.com/auth"

	"app/adminauth"
	"app/models"
)

// OrSuperAdmin grants immediate access when the AdminUser holds super-admin privileges.
func OrSuperAdmin(ability auth.Ability[models.AdminUser]) auth.Ability[models.AdminUser] {
	return func(admin *models.AdminUser) error {
		if admin.IsSuperAdmin() {
			return nil
		}
		return ability(admin)
	}
}

// Permission builds a compile-time typed auth.Ability[models.AdminUser] checked against resolved RBAC codes.
func Permission(ctx context.Context, code string) auth.Ability[models.AdminUser] {
	return OrSuperAdmin(func(_ *models.AdminUser) error {
		access, err := adminauth.Access(ctx)
		if err != nil {
			return err
		}
		if slices.Contains(access.Permissions, "*") || slices.Contains(access.Permissions, code) {
			return nil
		}
		return auth.Deny("您没有执行该操作的权限（缺少权限码：" + code + "）。")
	})
}

// AuthorizeAdmin evaluates an auth.Ability[models.AdminUser] for the current request's AdminUser.
func AuthorizeAdmin(ctx context.Context, ability auth.Ability[models.AdminUser]) error {
	return auth.AuthorizeFor(adminauth.Current(ctx), ability)
}

func DeleteAdminUser(ctx context.Context, target *models.AdminUser) auth.Ability[models.AdminUser] {
	return func(actor *models.AdminUser) error {
		if target.ID == 1 {
			return auth.Deny("初始超级管理员账号不可被删除。")
		}
		if actor.ID == target.ID {
			return auth.Deny("不能删除当前正在登录的管理员账号。")
		}
		return Permission(ctx, "admin.users.delete")(actor)
	}
}

func DeleteAdminRole(ctx context.Context, role *models.AdminRole) auth.Ability[models.AdminUser] {
	return func(actor *models.AdminUser) error {
		if role.Slug == models.SuperAdminRoleSlug {
			return auth.Deny("内置超级管理员角色不可被删除。")
		}
		return Permission(ctx, "admin.roles.delete")(actor)
	}
}
