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

	opDesc := "日常运营管理员，可管理内容、字典、媒体及查看审计日志，无高危删除权限"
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

	auditorDesc := "只读安全审计角色，可浏览全部后台配置与安全审计记录"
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

	var allMenuIDs []int64
	var operatorMenuIDs []int64
	var auditorMenuIDs []int64

	upsertMenu := func(
		parentID *int64,
		menuType models.MenuType,
		title, titleEn string,
		icon, path, perm *string,
		sort int,
		grantOperator, grantAuditor bool,
	) (models.AdminMenu, error) {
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
			"title_en":   &titleEn,
			"icon":       icon,
			"path":       path,
			"permission": perm,
			"sort":       sort,
			"visible":    menuType != models.MenuTypeButton,
			"status":     models.AdminStatusActive,
		})
		if err != nil {
			return m, err
		}
		allMenuIDs = append(allMenuIDs, m.ID)
		if grantOperator {
			operatorMenuIDs = append(operatorMenuIDs, m.ID)
		}
		if grantAuditor {
			auditorMenuIDs = append(auditorMenuIDs, m.ID)
		}
		return m, nil
	}

	// 1. Dashboard
	if _, err := upsertMenu(nil, models.MenuTypeMenu, "工作台", "Dashboard", strPtr("LayoutDashboard"), strPtr("/admin"), strPtr("admin.dashboard.view"), 1, true, true); err != nil {
		return err
	}

	// 2. Access Control Directory
	sysDir, err := upsertMenu(nil, models.MenuTypeDirectory, "系统权限", "Access Control", strPtr("ShieldCheck"), nil, nil, 10, true, true)
	if err != nil {
		return err
	}

	usersMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "管理员管理", "Admin Users", strPtr("Users"), strPtr("/admin/users"), strPtr("admin.users.view"), 1, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "新增管理员", "Create Admin", nil, nil, strPtr("admin.users.create"), 1, true, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "编辑管理员", "Edit Admin", nil, nil, strPtr("admin.users.update"), 2, true, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "删除管理员", "Delete Admin", nil, nil, strPtr("admin.users.delete"), 3, false, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&usersMenu.ID, models.MenuTypeButton, "强制下线会话", "Kick Sessions", nil, nil, strPtr("admin.users.kick"), 4, false, false); err != nil {
		return err
	}

	rolesMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "角色管理", "Roles", strPtr("KeyRound"), strPtr("/admin/roles"), strPtr("admin.roles.view"), 2, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "新增角色", "Create Role", nil, nil, strPtr("admin.roles.create"), 1, false, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "编辑与授权", "Edit Role", nil, nil, strPtr("admin.roles.update"), 2, false, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&rolesMenu.ID, models.MenuTypeButton, "删除角色", "Delete Role", nil, nil, strPtr("admin.roles.delete"), 3, false, false); err != nil {
		return err
	}

	menusMenu, err := upsertMenu(&sysDir.ID, models.MenuTypeMenu, "菜单与权限", "Menus & Permissions", strPtr("Menu"), strPtr("/admin/menus"), strPtr("admin.menus.view"), 3, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "新增菜单", "Create Menu", nil, nil, strPtr("admin.menus.create"), 1, false, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "编辑菜单", "Edit Menu", nil, nil, strPtr("admin.menus.update"), 2, false, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&menusMenu.ID, models.MenuTypeButton, "删除菜单", "Delete Menu", nil, nil, strPtr("admin.menus.delete"), 3, false, false); err != nil {
		return err
	}

	// 3. System Management Directory (Settings, Dictionaries, Media)
	cfgDir, err := upsertMenu(nil, models.MenuTypeDirectory, "系统管理", "System", strPtr("Sliders"), nil, nil, 20, true, true)
	if err != nil {
		return err
	}

	settingsMenu, err := upsertMenu(&cfgDir.ID, models.MenuTypeMenu, "系统配置", "System Settings", strPtr("Settings"), strPtr("/admin/settings"), strPtr("admin.settings.view"), 1, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&settingsMenu.ID, models.MenuTypeButton, "修改系统配置", "Update Settings", nil, nil, strPtr("admin.settings.update"), 1, false, false); err != nil {
		return err
	}

	dictMenu, err := upsertMenu(&cfgDir.ID, models.MenuTypeMenu, "数据字典", "Dictionaries", strPtr("BookOpen"), strPtr("/admin/dictionaries"), strPtr("admin.dicts.view"), 2, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&dictMenu.ID, models.MenuTypeButton, "新增字典", "Create Dictionary", nil, nil, strPtr("admin.dicts.create"), 1, true, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&dictMenu.ID, models.MenuTypeButton, "编辑字典", "Edit Dictionary", nil, nil, strPtr("admin.dicts.update"), 2, true, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&dictMenu.ID, models.MenuTypeButton, "删除字典", "Delete Dictionary", nil, nil, strPtr("admin.dicts.delete"), 3, false, false); err != nil {
		return err
	}

	mediaMenu, err := upsertMenu(&cfgDir.ID, models.MenuTypeMenu, "媒体文件库", "Media Library", strPtr("Image"), strPtr("/admin/media"), strPtr("admin.media.view"), 3, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&mediaMenu.ID, models.MenuTypeButton, "上传媒体文件", "Upload Media", nil, nil, strPtr("admin.media.upload"), 1, true, false); err != nil {
		return err
	}
	if _, err := upsertMenu(&mediaMenu.ID, models.MenuTypeButton, "删除媒体文件", "Delete Media", nil, nil, strPtr("admin.media.delete"), 2, false, false); err != nil {
		return err
	}

	// 4. Security Audit Directory (Operation Logs & Login Logs)
	auditDir, err := upsertMenu(nil, models.MenuTypeDirectory, "安全审计", "Security Audit", strPtr("ScrollText"), nil, nil, 30, true, true)
	if err != nil {
		return err
	}

	opLogMenu, err := upsertMenu(&auditDir.ID, models.MenuTypeMenu, "操作审计", "Operation Logs", strPtr("Activity"), strPtr("/admin/audit-logs"), strPtr("admin.audits.view"), 1, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&opLogMenu.ID, models.MenuTypeButton, "清理操作日志", "Prune Operation Logs", nil, nil, strPtr("admin.audits.prune"), 1, false, false); err != nil {
		return err
	}

	loginLogMenu, err := upsertMenu(&auditDir.ID, models.MenuTypeMenu, "登录日志", "Login Logs", strPtr("History"), strPtr("/admin/login-logs"), strPtr("admin.login_logs.view"), 2, true, true)
	if err != nil {
		return err
	}
	if _, err := upsertMenu(&loginLogMenu.ID, models.MenuTypeButton, "清理登录日志", "Prune Login Logs", nil, nil, strPtr("admin.login_logs.prune"), 1, false, false); err != nil {
		return err
	}

	if _, err := model.Sync(ctx, &superRole, "menus", allMenuIDs); err != nil {
		return err
	}
	if _, err := model.Sync(ctx, &operatorRole, "menus", operatorMenuIDs); err != nil {
		return err
	}
	if _, err := model.Sync(ctx, &auditorRole, "menus", auditorMenuIDs); err != nil {
		return err
	}

	// Seed Built-in Dynamic Settings
	if err := seedDefaultSettings(ctx); err != nil {
		return err
	}

	// Seed Built-in Data Dictionaries
	if err := seedDefaultDictionaries(ctx); err != nil {
		return err
	}

	// Seed Default Admin Accounts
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

func seedDefaultSettings(ctx context.Context) error {
	defaults := []struct {
		group       string
		key         string
		label       string
		labelEn     string
		typ         models.SettingType
		val         string
		isEncrypted bool
		sort        int
	}{
		{"basic", "site.name", "后台系统名称", "Console Name", models.SettingTypeText, "Laravel Go Admin", false, 1},
		{"basic", "site.copyright", "页脚版权声明", "Footer Copyright", models.SettingTypeText, "© 2026 Laravel Go Admin", false, 2},
		{"security", "security.login_rate_limit", "每分钟最大登录尝试次数", "Max Login Attempts / Min", models.SettingTypeNumber, "5", false, 1},
		{"security", "security.webhook_secret", "安全告警 Webhook 密钥", "Alert Webhook Secret", models.SettingTypeSecret, "", true, 2},
		{"upload", "upload.driver", "默认存储引擎 (local / s3)", "Storage Driver (local / s3)", models.SettingTypeText, "local", false, 0},
		{"upload", "upload.max_size_kb", "单文件最大上传限制 (KB)", "Max Upload File Size (KB)", models.SettingTypeNumber, "5120", false, 1},
		{"upload", "upload.allowed_extensions", "允许上传的文件后缀 (逗号分隔)", "Allowed File Extensions", models.SettingTypeText, "png,jpg,jpeg,webp,gif,ico,pdf,csv,txt,zip,doc,docx,xls,xlsx", false, 2},
		{"upload", "upload.s3_endpoint", "S3 API 服务端点 (Endpoint)", "S3 API Endpoint", models.SettingTypeText, "", false, 10},
		{"upload", "upload.s3_bucket", "S3 存储桶名称 (Bucket)", "Bucket Name", models.SettingTypeText, "", false, 11},
		{"upload", "upload.s3_region", "S3 区域标识 (Region)", "S3 Region", models.SettingTypeText, "auto", false, 12},
		{"upload", "upload.s3_access_key", "S3 Access Key ID", "Access Key ID", models.SettingTypeText, "", false, 13},
		{"upload", "upload.s3_secret_key", "S3 Secret Access Key", "Secret Access Key", models.SettingTypeSecret, "", true, 14},
		{"upload", "upload.s3_public_url", "公开访问域名 / CDN 域名", "Public Base / CDN URL", models.SettingTypeText, "", false, 15},
		{"upload", "upload.s3_path_style", "寻址风格 (auto / true / false)", "Path-Style Mode", models.SettingTypeText, "auto", false, 16},
		{"upload", "upload.s3_prefix", "存储目录前缀 (可选)", "Object Key Prefix", models.SettingTypeText, "", false, 17},
	}

	for _, item := range defaults {
		var valPtr *string
		if item.val != "" {
			v := item.val
			valPtr = &v
		}
		_, _, err := model.FirstOrCreate[models.AdminSetting](ctx,
			db.Values{"key": item.key},
			db.Values{
				"group_key":    item.group,
				"label":        item.label,
				"label_en":     strPtr(item.labelEn),
				"type":         item.typ,
				"value":        valPtr,
				"is_encrypted": item.isEncrypted,
				"is_builtin":   true,
				"sort":         item.sort,
			},
		)
		if err != nil {
			return err
		}
	}
	return nil
}

func seedDefaultDictionaries(ctx context.Context) error {
	statusDict, _, err := model.FirstOrCreate[models.AdminDictType](ctx,
		db.Values{"code": "common_status"},
		db.Values{
			"name":        "通用状态",
			"name_en":     strPtr("Common Status"),
			"description": strPtr("系统通用的启用/禁用状态枚举"),
			"status":      models.AdminStatusActive,
		},
	)
	if err != nil {
		return err
	}

	statusItems := []struct {
		label, labelEn, val, color string
		sort                       int
	}{
		{"正常启用", "Active", "active", "success", 1},
		{"已停用", "Disabled", "disabled", "destructive", 2},
	}
	for _, it := range statusItems {
		if _, _, err := model.FirstOrCreate[models.AdminDictItem](ctx,
			db.Values{"dict_type_id": statusDict.ID, "value": it.val},
			db.Values{
				"label":    it.label,
				"label_en": strPtr(it.labelEn),
				"color":    it.color,
				"sort":     it.sort,
				"status":   models.AdminStatusActive,
			},
		); err != nil {
			return err
		}
	}

	priorityDict, _, err := model.FirstOrCreate[models.AdminDictType](ctx,
		db.Values{"code": "notice_priority"},
		db.Values{
			"name":        "通知优先级",
			"name_en":     strPtr("Notice Priority"),
			"description": strPtr("系统工单与公告的重要程度分级"),
			"status":      models.AdminStatusActive,
		},
	)
	if err != nil {
		return err
	}

	priorityItems := []struct {
		label, labelEn, val, color string
		sort                       int
	}{
		{"普通通知", "Low", "low", "secondary", 1},
		{"重要提醒", "Medium", "medium", "warning", 2},
		{"紧急告警", "Urgent", "urgent", "destructive", 3},
	}
	for _, it := range priorityItems {
		if _, _, err := model.FirstOrCreate[models.AdminDictItem](ctx,
			db.Values{"dict_type_id": priorityDict.ID, "value": it.val},
			db.Values{
				"label":    it.label,
				"label_en": strPtr(it.labelEn),
				"color":    it.color,
				"sort":     it.sort,
				"status":   models.AdminStatusActive,
			},
		); err != nil {
			return err
		}
	}

	return nil
}
