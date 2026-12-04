package media

import (
	"path/filepath"
	"strings"
	"time"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/filestore"
	"app/models"
	"app/queryutil"
	"app/settings"
)

type MediaFilters struct {
	Search   string `json:"search"`
	Category string `json:"category"`
	Kind     string `json:"kind"`
	PerPage  int    `json:"per_page"`
	JSON     string `json:"json"`
}

type AttachmentView struct {
	ID           int64     `json:"id"`
	Disk         string    `json:"disk"`
	Category     string    `json:"category"`
	OriginalName string    `json:"original_name"`
	Path         string    `json:"path"`
	URL          string    `json:"url"`
	MimeType     string    `json:"mime_type"`
	Extension    string    `json:"extension"`
	SizeBytes    int64     `json:"size_bytes"`
	IsImage      bool      `json:"is_image"`
	UploaderName string    `json:"uploader_name"`
	CreatedAt    time.Time `json:"created_at"`
}

func toAttachmentView(r *web.Request, a models.AdminAttachment) AttachmentView {
	u := filestore.ResolveURL(r, a.Disk, a.Path)
	uploader := "System"
	if a.AdminUser != nil {
		uploader = a.AdminUser.Name
	}
	return AttachmentView{
		ID:           a.ID,
		Disk:         a.Disk,
		Category:     a.Category,
		OriginalName: a.OriginalName,
		Path:         a.Path,
		URL:          u,
		MimeType:     a.MimeType,
		Extension:    a.Extension,
		SizeBytes:    a.SizeBytes,
		IsImage:      a.IsImage(),
		UploaderName: uploader,
		CreatedAt:    a.CreatedAt,
	}
}

func Index(r *web.Request) *web.Response {
	var filters MediaFilters
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	perPage := queryutil.ClampPerPage(filters.PerPage, 18, 60)

	q := model.Query[models.AdminAttachment]().
		With("admin_user").
		When(filters.Search != "", func(q *model.Builder[models.AdminAttachment]) *model.Builder[models.AdminAttachment] {
			return q.WhereLike("original_name", "%"+filters.Search+"%", false)
		}).
		When(filters.Category != "", func(q *model.Builder[models.AdminAttachment]) *model.Builder[models.AdminAttachment] {
			return q.WhereEq("category", filters.Category)
		}).
		When(filters.Kind == "image", func(q *model.Builder[models.AdminAttachment]) *model.Builder[models.AdminAttachment] {
			return q.WhereLike("mime_type", "image/%", false)
		}).
		When(filters.Kind == "document", func(q *model.Builder[models.AdminAttachment]) *model.Builder[models.AdminAttachment] {
			return q.WhereNotLike("mime_type", "image/%", false)
		}).
		Latest("id")

	paginator, err := q.Paginate(r, r.Page(perPage))
	if err != nil {
		return web.Fail(err)
	}

	mapped := paginator.Map(func(a models.AdminAttachment) AttachmentView {
		return toAttachmentView(r, a)
	}).WithQueryString()

	if filters.JSON == "1" {
		return web.JSON(mapped)
	}

	return inertia.Render("Admin/Media/Index", inertia.Props{
		"attachments":   mapped,
		"maxUploadKB":   settings.Int(r, "upload.max_size_kb", 5120),
		"storageDriver": filestore.ActiveDriver(r),
		"filters": map[string]string{
			"search":   filters.Search,
			"category": filters.Category,
			"kind":     filters.Kind,
		},
	})
}

type UploadMediaForm struct {
	File     *web.Upload `json:"file"`
	Category string      `json:"category"`
	maxKB    int
}

func (f *UploadMediaForm) Rules() validation.Rules {
	limitKB := f.maxKB
	if limitKB <= 0 {
		limitKB = 5120
	}
	return validation.For(f,
		rule.Field(&f.File, rule.Required, rule.Max(limitKB)),
		rule.Field(&f.Category, rule.In("default", "avatar", "banner", "document")),
	)
}

func Store(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.media.upload"); err != nil {
		return web.Fail(err)
	}

	maxKB := settings.Int(r, "upload.max_size_kb", 5120)
	form := UploadMediaForm{maxKB: maxKB}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	category := form.Category
	if category == "" {
		category = "default"
	}

	ext := strings.ToLower(form.File.Extension())
	if ext == "" {
		ext = strings.TrimPrefix(strings.ToLower(filepath.Ext(form.File.Name)), ".")
	}

	allowedRaw := settings.String(r, "upload.allowed_extensions", "png,jpg,jpeg,webp,gif,ico,pdf,csv,txt,zip,doc,docx,xls,xlsx")
	allowed := strings.Split(strings.ToLower(allowedRaw), ",")
	extAllowed := false
	for _, item := range allowed {
		if strings.TrimSpace(item) == ext && ext != "" {
			extAllowed = true
			break
		}
	}
	if !extAllowed {
		return web.Invalid("file", "不支持上传该格式文件（当前允许后缀："+allowedRaw+"）。")
	}

	diskName, storedPath, _, err := filestore.StoreUpload(r, form.File, "uploads/"+category)
	if err != nil {
		return web.Invalid("file", err.Error())
	}

	var adminID *int64
	if curr := adminauth.Current(r); curr != nil {
		id := curr.ID
		adminID = &id
	}

	att := models.AdminAttachment{
		AdminUserID:  adminID,
		Disk:         diskName,
		Category:     category,
		OriginalName: form.File.Name,
		Path:         storedPath,
		MimeType:     form.File.ContentType(),
		Extension:    ext,
		SizeBytes:    form.File.Size,
	}
	if err := model.Create(r, &att); err != nil {
		_ = filestore.Delete(r, diskName, storedPath)
		return web.Fail(err)
	}

	if r.URL.Query().Get("picker") == "1" {
		att.AdminUser = adminauth.Current(r)
		return web.JSON(toAttachmentView(r, att))
	}

	inertia.Flash(r, "toast", "文件上传成功。")
	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	if err := adminauth.Authorize(r, "admin.media.delete"); err != nil {
		return web.Fail(err)
	}

	att, err := model.FromRoute[models.AdminAttachment](r, "attachment")
	if err != nil {
		return web.Fail(err)
	}

	disk, path := att.Disk, att.Path
	if err := model.Delete(r, &att); err != nil {
		return web.Fail(err)
	}
	_ = filestore.Delete(r, disk, path)

	inertia.Flash(r, "toast", "文件已删除。")
	return web.Back()
}
