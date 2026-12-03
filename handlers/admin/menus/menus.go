package menus

import (
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
)

type ParentOption struct {
	ID      int64           `json:"id"`
	Title   string          `json:"title"`
	TitleEn *string         `json:"title_en"`
	Type    models.MenuType `json:"type"`
	Depth   int             `json:"depth"`
}

func flattenParentOptions(nodes []models.AdminMenuNode, depth int) []ParentOption {
	var out []ParentOption
	for _, n := range nodes {
		if n.Type == models.MenuTypeButton {
			continue
		}
		out = append(out, ParentOption{
			ID:      n.ID,
			Title:   n.Title,
			TitleEn: n.TitleEn,
			Type:    n.Type,
			Depth:   depth,
		})
		if len(n.Children) > 0 {
			out = append(out, flattenParentOptions(n.Children, depth+1)...)
		}
	}
	return out
}

func Index(r *web.Request) *web.Response {
	allMenus, err := model.Query[models.AdminMenu]().
		OrderBy("sort").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	tree := models.BuildMenuTree(allMenus, false)

	return inertia.Render("Admin/Menus/Index", inertia.Props{
		"menuTree":      tree,
		"parentOptions": flattenParentOptions(tree, 0),
	})
}

type MenuForm struct {
	ParentID   *int64  `json:"parent_id"`
	Type       string  `json:"type"`
	Title      string  `json:"title"`
	TitleEn    *string `json:"title_en"`
	Icon       *string `json:"icon"`
	Path       *string `json:"path"`
	Permission *string `json:"permission"`
	Sort       int     `json:"sort"`
	Visible    bool    `json:"visible"`
	Status     string  `json:"status"`
}

func (f *MenuForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ParentID, model.Exists[models.AdminMenu]()),
		rule.Field(&f.Type, rule.Required, rule.In("directory", "menu", "button")),
		rule.Field(&f.Title, rule.Required, rule.Max(100)),
		rule.Field(&f.TitleEn, rule.Max(100)),
		rule.Field(&f.Icon, rule.Max(64)),
		rule.Field(&f.Path, rule.Max(255)),
		rule.Field(&f.Permission, rule.Max(120)),
		rule.Field(&f.Sort, rule.Between(0, 9999)),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
	)
}

func Store(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.menus.create"); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[MenuForm]()
	if err != nil {
		return web.Fail(err)
	}

	if form.ParentID != nil {
		parent, err := model.Query[models.AdminMenu]().WhereEq("id", *form.ParentID).First(r)
		if err != nil {
			return web.Fail(err)
		}
		if parent.Type == models.MenuTypeButton {
			return web.Invalid("parent_id", "按钮权限节点不能作为上级父节点。")
		}
	}

	if form.Type == string(models.MenuTypeMenu) && (form.Path == nil || *form.Path == "") {
		return web.Invalid("path", "页面菜单必须填写前端访问路径（如 /admin/users）。")
	}
	if form.Type == string(models.MenuTypeButton) && (form.Permission == nil || *form.Permission == "") {
		return web.Invalid("permission", "按钮权限节点必须填写权限标识码。")
	}

	visible := form.Visible
	if form.Type == string(models.MenuTypeButton) {
		visible = false
	}

	menu := models.AdminMenu{
		ParentID:   form.ParentID,
		Type:       models.MenuType(form.Type),
		Title:      form.Title,
		TitleEn:    form.TitleEn,
		Icon:       form.Icon,
		Path:       form.Path,
		Permission: form.Permission,
		Sort:       form.Sort,
		Visible:    visible,
		Status:     models.AdminStatus(form.Status),
	}
	if err := model.Create(r, &menu); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "菜单节点创建成功。")
	return web.Back()
}

func Update(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.menus.update"); err != nil {
		return web.Fail(err)
	}

	target, err := model.FromRoute[models.AdminMenu](r, "menu")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[MenuForm]()
	if err != nil {
		return web.Fail(err)
	}

	if form.ParentID != nil {
		if *form.ParentID == target.ID {
			return web.Invalid("parent_id", "不能将当前节点自身设为上级节点。")
		}
		allMenus, err := model.Query[models.AdminMenu]().Get(r)
		if err != nil {
			return web.Fail(err)
		}
		menuMap := make(map[int64]models.AdminMenu, len(allMenus))
		for _, m := range allMenus {
			menuMap[m.ID] = m
		}
		if parent, ok := menuMap[*form.ParentID]; ok && parent.Type == models.MenuTypeButton {
			return web.Invalid("parent_id", "按钮权限节点不能作为上级父节点。")
		}
		curr := form.ParentID
		for curr != nil {
			if *curr == target.ID {
				return web.Invalid("parent_id", "不能将当前节点的子孙节点设为上级节点。")
			}
			if node, ok := menuMap[*curr]; ok {
				curr = node.ParentID
			} else {
				curr = nil
			}
		}
	}

	if form.Type == string(models.MenuTypeMenu) && (form.Path == nil || *form.Path == "") {
		return web.Invalid("path", "页面菜单必须填写前端访问路径（如 /admin/users）。")
	}
	if form.Type == string(models.MenuTypeButton) && (form.Permission == nil || *form.Permission == "") {
		return web.Invalid("permission", "按钮权限节点必须填写权限标识码。")
	}

	visible := form.Visible
	if form.Type == string(models.MenuTypeButton) {
		visible = false
	}

	if err := model.Update(r, &target, db.Values{
		"parent_id":  form.ParentID,
		"type":       models.MenuType(form.Type),
		"title":      form.Title,
		"title_en":   form.TitleEn,
		"icon":       form.Icon,
		"path":       form.Path,
		"permission": form.Permission,
		"sort":       form.Sort,
		"visible":    visible,
		"status":     models.AdminStatus(form.Status),
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "菜单节点已更新。")
	return web.Back()
}

type menuHasChildrenError struct{}

func (menuHasChildrenError) Error() string {
	return "请先删除该节点下的子菜单或按钮权限。"
}
func (menuHasChildrenError) StatusCode() int { return http.StatusUnprocessableEntity }

func Destroy(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.menus.delete"); err != nil {
		return web.Fail(err)
	}

	target, err := model.FromRoute[models.AdminMenu](r, "menu")
	if err != nil {
		return web.Fail(err)
	}

	hasChildren, err := model.Query[models.AdminMenu]().WhereEq("parent_id", target.ID).Exists(r)
	if err != nil {
		return web.Fail(err)
	}
	if hasChildren {
		if r.ExpectsJSON() {
			return web.Fail(menuHasChildrenError{})
		}
		inertia.Flash(r, "error", "请先删除该节点下的子菜单或按钮权限。")
		return web.Back()
	}

	if err := model.Delete(r, &target); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "菜单节点已删除。")
	return web.Back()
}
