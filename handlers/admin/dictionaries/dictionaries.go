package dictionaries

import (
	"cmp"
	"slices"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
)

func Index(r *web.Request) *web.Response {
	types, err := model.Query[models.AdminDictType]().
		With("items").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	for i := range types {
		slices.SortFunc(types[i].Items, func(a, b models.AdminDictItem) int {
			if c := cmp.Compare(a.Sort, b.Sort); c != 0 {
				return c
			}
			return cmp.Compare(a.ID, b.ID)
		})
	}

	return inertia.Render("Admin/Dictionaries/Index", inertia.Props{
		"dictTypes": types,
	})
}

type DictTypeForm struct {
	Name        string  `json:"name"`
	NameEn      *string `json:"name_en"`
	Code        string  `json:"code" transform:"lowercase"`
	Description *string `json:"description"`
	Status      string  `json:"status"`

	target *models.AdminDictType
}

func (f *DictTypeForm) Rules() validation.Rules {
	codeUnique := model.Unique[models.AdminDictType]()
	if f.target != nil {
		codeUnique = codeUnique.Ignore(*f.target)
	}
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.NameEn, rule.Max(100)),
		rule.Field(&f.Code, rule.Bail, rule.Required, rule.Max(100), rule.AlphaDash, codeUnique),
		rule.Field(&f.Description, rule.Max(255)),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
	)
}

func StoreType(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.create"); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[DictTypeForm]()
	if err != nil {
		return web.Fail(err)
	}

	dt := models.AdminDictType{
		Name:        form.Name,
		NameEn:      form.NameEn,
		Code:        form.Code,
		Description: form.Description,
		Status:      models.AdminStatus(form.Status),
	}
	if err := model.Create(r, &dt); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典类型创建成功。")
	return web.Back()
}

func UpdateType(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.update"); err != nil {
		return web.Fail(err)
	}

	dt, err := model.FromRoute[models.AdminDictType](r, "type")
	if err != nil {
		return web.Fail(err)
	}

	form := DictTypeForm{target: &dt}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &dt, db.Values{
		"name":        form.Name,
		"name_en":     form.NameEn,
		"code":        form.Code,
		"description": form.Description,
		"status":      models.AdminStatus(form.Status),
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典类型已更新。")
	return web.Back()
}

func DestroyType(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.delete"); err != nil {
		return web.Fail(err)
	}

	dt, err := model.FromRoute[models.AdminDictType](r, "type")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &dt); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典类型及其字典项已删除。")
	return web.Back()
}

type DictItemForm struct {
	DictTypeID int64   `json:"dict_type_id"`
	Label      string  `json:"label"`
	LabelEn    *string `json:"label_en"`
	Value      string  `json:"value"`
	Color      string  `json:"color"`
	Sort       int     `json:"sort"`
	Status     string  `json:"status"`

	target *models.AdminDictItem
}

func (f *DictItemForm) Rules() validation.Rules {
	valUnique := model.Unique[models.AdminDictItem]().Where("dict_type_id", f.DictTypeID)
	if f.target != nil {
		valUnique = valUnique.Ignore(*f.target)
	}
	return validation.For(f,
		rule.Field(&f.DictTypeID, rule.Required, model.Exists[models.AdminDictType]()),
		rule.Field(&f.Label, rule.Required, rule.Max(100)),
		rule.Field(&f.LabelEn, rule.Max(100)),
		rule.Field(&f.Value, rule.Bail, rule.Required, rule.Max(100), valUnique),
		rule.Field(&f.Color, rule.Required, rule.In("default", "secondary", "success", "warning", "destructive", "outline")),
		rule.Field(&f.Sort, rule.Between(0, 9999)),
		rule.Field(&f.Status, rule.Required, rule.In("active", "disabled")),
	)
}

func StoreItem(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.create"); err != nil {
		return web.Fail(err)
	}

	var preBind struct {
		DictTypeID int64 `json:"dict_type_id"`
	}
	_ = r.BindInto(&preBind)

	form := DictItemForm{DictTypeID: preBind.DictTypeID}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	item := models.AdminDictItem{
		DictTypeID: form.DictTypeID,
		Label:      form.Label,
		LabelEn:    form.LabelEn,
		Value:      form.Value,
		Color:      form.Color,
		Sort:       form.Sort,
		Status:     models.AdminStatus(form.Status),
	}
	if err := model.Create(r, &item); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典项创建成功。")
	return web.Back()
}

func UpdateItem(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.update"); err != nil {
		return web.Fail(err)
	}

	item, err := model.FromRoute[models.AdminDictItem](r, "item")
	if err != nil {
		return web.Fail(err)
	}

	form := DictItemForm{DictTypeID: item.DictTypeID, target: &item}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &item, db.Values{
		"label":    form.Label,
		"label_en": form.LabelEn,
		"value":    form.Value,
		"color":    form.Color,
		"sort":     form.Sort,
		"status":   models.AdminStatus(form.Status),
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典项已更新。")
	return web.Back()
}

func DestroyItem(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.dicts.delete"); err != nil {
		return web.Fail(err)
	}

	item, err := model.FromRoute[models.AdminDictItem](r, "item")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &item); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "字典项已删除。")
	return web.Back()
}
