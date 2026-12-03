package seeders

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"

	"app/models"
)

func strPtr(v string) *string { return &v }

func seedAdmin(ctx context.Context) error {
	superDesc := "拥有后台全部系统与业务权限的内置超级管理员角色"
	superRole, _, err := model.FirstOrCreate[models.AdminRole](ctx,
		db.Values{"slug": models.SuperAdminRoleSlug},
		db.Values{
			"name":        "超级管理员",
			"description": &superDesc,
			"status":      models.AdminStatusActive,
			"sort":        1,
		},
	)
	if err != nil {
		return err
	}

	opDesc := "日常运营管理员，可查看与编辑管理员及角色信息，无高危删除权限"
	operatorRole, _, err := model.FirstOrCreate[models.AdminRole](ctx,
		db.Values{"slug": "operator"},
		db.Values{
			"name":        "系统运营",
			"description": &opDesc,
			"status":      models.AdminStatusActive,
			"sort":        10,
		},
	)
	if err != nil {
		return err
	}

	auditorDesc := "只读安全审计角色，仅可浏览仪表盘与权限配置列表"
	auditorRole, _, err := model.FirstOrCreate[models.AdminRole](ctx,
		db.Values{"slug": "auditor"},
		db.Values{
			"name":        "只读审计员",
			"description": &auditorDesc,
			"status":      models.AdminStatusActive,
			"sort":        20,
		},
	)
	if err != nil {
		return err
	}

	upsertMenu := func(parentID *int64, menuType models.MenuType, title string, icon, path, perm *string, sort int) (models.AdminMenu, error) {
		lookup := db.Values{"title": title, "type": menuType}
		if perm != nil {
			lookup = db.Values{"permission": *perm}
		} else if path != nil {
			lookup = db.Values{"path": *path}
		}
		m, _, err := model.UpdateOrCreate[models.AdminMenu](ctx, lookup, db.Values{
			"parent_id":  parentID,
			"type":       menuType,
			"title":      title,
			"icon":       icon,
			"path":       path,
			"permission": perm,
			"sort":       sort,
			"visible":    menuType != models.MenuTypeButton,
			"status":     models.AdminStatusActive,
		})
		return m, err
	}

	dashboardMenu, err := upsertMenu(nil, models.MenuTypeMenu, "工作台", strPtr("LayoutDashboard"), strPtr("/admin"), strPtr("admin.dashboard.view"), 1)
	if err != nil {
		return err
	}

	sysDir, err := upsertMenu(nil, models.MenuTypeDirectory, "系统权限", strPtr("ShieldCheck"), nil, nil, 10)
	if err != nil {
		return err
	}

	usersMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "管理员管理", strPtr("Users"), strPtr("/admin/users"), strPtr("admin.users.view"), 1)
	if err != nil {
		return err
	}
	userCreateBtn, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "新增管理员", nil, nil, strPtr("admin.users.create"), 1)
	if err != nil {
		return err
	}
	userUpdateBtn, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "编辑管理员", nil, nil, strPtr("admin.users.update"), 2)
	if err != nil {
		return err
	}
	userDeleteBtn, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "删除管理员", nil, nil, strPtr("admin.users.delete"), 3)
	if err != nil {
		return err
	}
	userKickBtn, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "强制下线会话", nil, nil, strPtr("admin.users.kick"), 4)
	if err != nil {
		return err
	}

	rolesMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "角色管理", strPtr("KeyRound"), strPtr("/admin/roles"), strPtr("admin.roles.view"), 2)
	if err != nil {
		return err
	}
	roleCreateBtn, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "新增角色", nil, nil, strPtr("admin.roles.create"), 1)
	if err != nil {
		return err
	}
	roleUpdateBtn, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "编辑与授权", nil, nil, strPtr("admin.roles.update"), 2)
	if err != nil {
		return err
	}
	roleDeleteBtn, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "删除角色", nil, nil, strPtr("admin.roles.delete"), 3)
	if err != nil {
		return err
	}

	menusMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "菜单与权限", strPtr("Menu"), strPtr("/admin/menus"), strPtr("admin.menus.view"), 3)
	if err != nil {
		return err
	}
	menuCreateBtn, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "新增菜单", nil, nil, strPtr("admin.menus.create"), 1)
	if err != nil {
		return err
	}
	menuUpdateBtn, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "编辑菜单", nil, nil, strPtr("admin.menus.update"), 2)
	if err != nil {
		return err
	}
	menuDeleteBtn, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "删除菜单", nil, nil, strPtr("admin.menus.delete"), 3)
	if err != nil {
		return err
	}

	allMenuIDs := []int64{
		dashboardMenu.ID,
		sysDir.ID,
		usersMenu.ID, userCreateBtn.ID, userUpdateBtn.ID, userDeleteBtn.ID, userKickBtn.ID,
		rolesMenu.ID, roleCreateBtn.ID, roleUpdateBtn.ID, roleDeleteBtn.ID,
		menusMenu.ID, menuCreateBtn.ID, menuUpdateBtn.ID, menuDeleteBtn.ID,
	}
	if _, err := model.Sync(ctx, &superRole, "menus", allMenuIDs); err != nil {
		return err
	}

	operatorMenuIDs := []int64{
		dashboardMenu.ID,
		sysDir.ID,
		usersMenu.ID, userCreateBtn.ID, userUpdateBtn.ID,
		rolesMenu.ID,
		menusMenu.ID,
	}
	if _, err := model.Sync(ctx, &operatorRole, "menus", operatorMenuIDs); err != nil {
		return err
	}

	auditorMenuIDs := []int64{
		dashboardMenu.ID,
		sysDir.ID,
		usersMenu.ID,
		rolesMenu.ID,
		menusMenu.ID,
	}
	if _, err := model.Sync(ctx, &auditorRole, "menus", auditorMenuIDs); err != nil {
		return err
	}

	hashed, err := hash.Make(ctx, "password")
	if err != nil {
		return err
	}

	superAdmin, _, err := model.FirstOrCreate[models.AdminUser](ctx,
		db.Values{"username": "admin"},
		db.Values{
			"name":     "超级管理员",
			"email":    "admin@example.com",
			"password": hashed,
			"status":   models.AdminStatusActive,
		},
	)
	if err != nil {
		return err
	}
	if _, err := model.Sync(ctx, &superAdmin, "roles", []int64{superRole.ID}); err != nil {
		return err
	}

	operatorUser, _, err := model.FirstOrCreate[models.AdminUser](ctx,
		db.Values{"username": "operator"},
		db.Values{
			"name":     "运营专员",
			"email":    "operator@example.com",
			"password": hashed,
			"status":   models.AdminStatusActive,
		},
	)
	if err != nil {
		return err
	}
	if _, err := model.Sync(ctx, &operatorUser, "roles", []int64{operatorRole.ID}); err != nil {
		return err
	}

	return nil
}
