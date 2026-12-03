package settingshandler

import (
	"context"

	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
	"app/settings"
)

const secretMask = "••••••••"

type SettingView struct {
	ID          int64              `json:"id"`
	GroupKey    string             `json:"group_key"`
	Key         string             `json:"key"`
	Label       string             `json:"label"`
	LabelEn     *string            `json:"label_en"`
	Type        models.SettingType `json:"type"`
	Value       string             `json:"value"`
	IsEncrypted bool               `json:"is_encrypted"`
	IsBuiltin   bool               `json:"is_builtin"`
	HasSecret   bool               `json:"has_secret"`
	Sort        int                `json:"sort"`
}

func Index(r *web.Request) *web.Response {
	rows, err := model.Query[models.AdminSetting]().
		OrderBy("sort").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	items := make([]SettingView, 0, len(rows))
	for _, s := range rows {
		val := ""
		hasSecret := false
		if s.Value != nil && *s.Value != "" {
			if s.IsEncrypted {
				val = secretMask
				hasSecret = true
			} else {
				val = *s.Value
			}
		}
		items = append(items, SettingView{
			ID:          s.ID,
			GroupKey:    s.GroupKey,
			Key:         s.Key,
			Label:       s.Label,
			LabelEn:     s.LabelEn,
			Type:        s.Type,
			Value:       val,
			IsEncrypted: s.IsEncrypted,
			IsBuiltin:   s.IsBuiltin,
			HasSecret:   hasSecret,
			Sort:        s.Sort,
		})
	}

	return inertia.Render("Admin/Settings/Index", inertia.Props{
		"settings": items,
	})
}

type UpdateBatchForm struct {
	Values map[string]string `json:"values"`
}

func UpdateBatch(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.settings.update"); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[UpdateBatchForm]()
	if err != nil {
		return web.Fail(err)
	}

	rows, err := model.Query[models.AdminSetting]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		for _, row := range rows {
			incoming, ok := form.Values[row.Key]
			if !ok {
				continue
			}
			if row.IsEncrypted {
				if incoming == secretMask {
					continue
				}
				if incoming == "" {
					if err := model.Update(ctx, &row, db.Values{"value": nil}); err != nil {
						return err
					}
					continue
				}
				enc, err := crypt.EncryptString(ctx, incoming)
				if err != nil {
					return err
				}
				if err := model.Update(ctx, &row, db.Values{"value": enc}); err != nil {
					return err
				}
				continue
			}

			valCopy := incoming
			if err := model.Update(ctx, &row, db.Values{"value": &valCopy}); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	settings.Invalidate(r)
	inertia.Flash(r, "toast", "系统配置已保存并即时生效。")
	return web.Back()
}

type StoreSettingForm struct {
	GroupKey string  `json:"group_key"`
	Key      string  `json:"key" transform:"lowercase"`
	Label    string  `json:"label"`
	LabelEn  *string `json:"label_en"`
	Type     string  `json:"type"`
	Value    string  `json:"value"`
	Sort     int     `json:"sort"`
}

func (StoreSettingForm) Authorize(r *web.Request) error {
	return adminauth.Authorize(r, "admin.settings.update")
}

func (f *StoreSettingForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.GroupKey, rule.Required, rule.In("basic", "security", "upload", "custom")),
		rule.Field(&f.Key, rule.Bail, rule.Required, rule.Max(120), model.Unique[models.AdminSetting]()),
		rule.Field(&f.Label, rule.Required, rule.Max(120)),
		rule.Field(&f.LabelEn, rule.Max(120)),
		rule.Field(&f.Type, rule.Required, rule.In("text", "textarea", "number", "boolean", "secret")),
		rule.Field(&f.Sort, rule.Between(0, 9999)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreSettingForm]()
	if err != nil {
		return web.Fail(err)
	}

	isEncrypted := form.Type == string(models.SettingTypeSecret)
	var storedVal *string
	if form.Value != "" {
		if isEncrypted {
			enc, err := crypt.EncryptString(r, form.Value)
			if err != nil {
				return web.Fail(err)
			}
			storedVal = &enc
		} else {
			v := form.Value
			storedVal = &v
		}
	}

	item := models.AdminSetting{
		GroupKey:    form.GroupKey,
		Key:         form.Key,
		Label:       form.Label,
		LabelEn:     form.LabelEn,
		Type:        models.SettingType(form.Type),
		Value:       storedVal,
		IsEncrypted: isEncrypted,
		IsBuiltin:   false,
		Sort:        form.Sort,
	}
	if err := model.Create(r, &item); err != nil {
		return web.Fail(err)
	}

	settings.Invalidate(r)
	inertia.Flash(r, "toast", "自定义配置项已创建。")
	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.settings.update"); err != nil {
		return web.Fail(err)
	}

	target, err := model.FromRoute[models.AdminSetting](r, "setting")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &target); err != nil {
		return web.Fail(err)
	}

	settings.Invalidate(r)
	inertia.Flash(r, "toast", "配置项已删除。")
	return web.Back()
}
