package settingshandler

import (
	"context"
	"net/http"
	"strings"

	"go.laravel.com/crypt"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/filestore"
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

func ensureBuiltinUploadSettings(ctx context.Context) error {
	strPtr := func(s string) *string { return &s }
	builtins := []struct {
		key         string
		label       string
		labelEn     string
		typ         models.SettingType
		val         string
		isEncrypted bool
		sort        int
	}{
		{"upload.driver", "默认存储引擎 (local / s3)", "Storage Driver (local / s3)", models.SettingTypeText, "local", false, 0},
		{"upload.max_size_kb", "单文件最大上传限制 (KB)", "Max Upload File Size (KB)", models.SettingTypeNumber, "5120", false, 1},
		{"upload.allowed_extensions", "允许上传的文件后缀 (逗号分隔)", "Allowed File Extensions", models.SettingTypeText, "png,jpg,jpeg,webp,gif,ico,pdf,csv,txt,zip,doc,docx,xls,xlsx", false, 2},
		{"upload.s3_endpoint", "S3 API 服务端点 (Endpoint)", "S3 API Endpoint", models.SettingTypeText, "", false, 10},
		{"upload.s3_bucket", "S3 存储桶名称 (Bucket)", "Bucket Name", models.SettingTypeText, "", false, 11},
		{"upload.s3_region", "S3 区域标识 (Region)", "S3 Region", models.SettingTypeText, "auto", false, 12},
		{"upload.s3_access_key", "S3 Access Key ID", "Access Key ID", models.SettingTypeText, "", false, 13},
		{"upload.s3_secret_key", "S3 Secret Access Key", "Secret Access Key", models.SettingTypeSecret, "", true, 14},
		{"upload.s3_public_url", "公开访问域名 / CDN 域名", "Public Base / CDN URL", models.SettingTypeText, "", false, 15},
		{"upload.s3_path_style", "寻址风格 (auto / true / false)", "Path-Style Mode", models.SettingTypeText, "auto", false, 16},
		{"upload.s3_prefix", "存储目录前缀 (可选)", "Object Key Prefix", models.SettingTypeText, "", false, 17},
	}

	createdAny := false
	for _, b := range builtins {
		var valPtr *string
		if b.val != "" {
			v := b.val
			valPtr = &v
		}
		_, created, err := model.FirstOrCreate[models.AdminSetting](ctx,
			db.Values{"key": b.key},
			db.Values{
				"group_key":    "upload",
				"label":        b.label,
				"label_en":     strPtr(b.labelEn),
				"type":         b.typ,
				"value":        valPtr,
				"is_encrypted": b.isEncrypted,
				"is_builtin":   true,
				"sort":         b.sort,
			},
		)
		if err != nil {
			return err
		}
		if created {
			createdAny = true
		}
	}
	if createdAny {
		settings.Invalidate(ctx)
	}
	return nil
}

func Index(r *web.Request) *web.Response {
	if err := ensureBuiltinUploadSettings(r); err != nil {
		return web.Fail(err)
	}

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
	Values map[string]*string `json:"values"`
}

func strVal(m map[string]*string, key string) (string, bool) {
	ptr, ok := m[key]
	if !ok || ptr == nil {
		return "", ok
	}
	return *ptr, true
}

func setStrVal(m map[string]*string, key, val string) {
	v := val
	m[key] = &v
}

func UpdateBatch(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.settings.update"); err != nil {
		return web.Fail(err)
	}
	if err := ensureBuiltinUploadSettings(r); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[UpdateBatchForm]()
	if err != nil {
		return web.Fail(err)
	}
	if form.Values == nil {
		form.Values = map[string]*string{}
	}

	// Smartly normalize S3 endpoint & bucket when saving S3 configuration
	// (e.g. stripping trailing "/wxwork" from Cloudflare R2 console URLs into upload.s3_bucket).
	rawDriver, _ := strVal(form.Values, "upload.driver")
	incomingDriver := strings.ToLower(strings.TrimSpace(rawDriver))
	rawEndpoint, hasEndpoint := strVal(form.Values, "upload.s3_endpoint")
	rawBucket, hasBucket := strVal(form.Values, "upload.s3_bucket")
	rawRegion, _ := strVal(form.Values, "upload.s3_region")
	rawPubURL, hasPubURL := strVal(form.Values, "upload.s3_public_url")
	rawPathStyle, _ := strVal(form.Values, "upload.s3_path_style")
	rawPrefix, hasPrefix := strVal(form.Values, "upload.s3_prefix")

	if hasEndpoint && strings.TrimSpace(rawEndpoint) != "" {
		norm, normErr := filestore.NormalizeS3(filestore.RawS3Input{
			Endpoint:  rawEndpoint,
			Bucket:    rawBucket,
			Region:    rawRegion,
			PublicURL: rawPubURL,
			PathStyle: rawPathStyle,
			Prefix:    rawPrefix,
		})
		if normErr == nil {
			setStrVal(form.Values, "upload.s3_endpoint", norm.S3Disk.Endpoint)
			if hasBucket || rawBucket == "" {
				setStrVal(form.Values, "upload.s3_bucket", norm.S3Disk.Bucket)
			}
			if hasPubURL {
				setStrVal(form.Values, "upload.s3_public_url", norm.PublicURL)
			}
			if hasPrefix {
				setStrVal(form.Values, "upload.s3_prefix", norm.Prefix)
			}
		} else if incomingDriver == filestore.DriverS3 {
			inertia.Flash(r, "error", normErr.Error())
			return web.Back()
		}
	}

	if incomingDriver == filestore.DriverS3 {
		bVal, _ := strVal(form.Values, "upload.s3_bucket")
		effBucket := strings.TrimSpace(bVal)
		if effBucket == "" {
			effBucket = settings.String(r, "upload.s3_bucket", "")
		}
		akVal, _ := strVal(form.Values, "upload.s3_access_key")
		effAK := strings.TrimSpace(akVal)
		if effAK == "" {
			effAK = settings.String(r, "upload.s3_access_key", "")
		}
		skVal, _ := strVal(form.Values, "upload.s3_secret_key")
		effSK := strings.TrimSpace(skVal)
		if effSK == "" || effSK == secretMask {
			effSK = settings.String(r, "upload.s3_secret_key", "")
		}
		if effBucket == "" || effAK == "" || effSK == "" {
			inertia.Flash(r, "error", "启用 S3 / OSS 存储前，请先完整填写 Bucket、Access Key ID 与 Secret Access Key。")
			return web.Back()
		}
	}

	rows, err := model.Query[models.AdminSetting]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		for _, row := range rows {
			incoming, ok := strVal(form.Values, row.Key)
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

type TestS3Form struct {
	Endpoint  string `json:"endpoint"`
	Bucket    string `json:"bucket"`
	Region    string `json:"region"`
	AccessKey string `json:"access_key"`
	SecretKey string `json:"secret_key"`
	PublicURL string `json:"public_url"`
	PathStyle string `json:"path_style"`
	Prefix    string `json:"prefix"`
}

func TestS3(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.settings.update"); err != nil {
		return web.Fail(err)
	}

	var form TestS3Form
	if err := r.BindInto(&form); err != nil {
		return web.JSON(map[string]any{
			"ok":      false,
			"message": "请求参数解析失败。",
		}).WithStatus(http.StatusBadRequest)
	}

	secretKey := strings.TrimSpace(form.SecretKey)
	if secretKey == "" || secretKey == secretMask {
		secretKey = settings.String(r, "upload.s3_secret_key", "")
	}

	probe, err := filestore.ProbeConnection(r, filestore.RawS3Input{
		Endpoint:  form.Endpoint,
		Bucket:    form.Bucket,
		Region:    form.Region,
		AccessKey: form.AccessKey,
		SecretKey: secretKey,
		PublicURL: form.PublicURL,
		PathStyle: form.PathStyle,
		Prefix:    form.Prefix,
	})
	if err != nil {
		return web.JSON(map[string]any{
			"ok":      false,
			"message": err.Error(),
		}).WithStatus(http.StatusUnprocessableEntity)
	}

	return web.JSON(map[string]any{
		"ok":      true,
		"message": "S3 / OSS 连通性与读写校验通过！",
		"result":  probe,
	})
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
