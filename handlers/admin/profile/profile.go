package profile

import (
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/filestore"
	"app/models"
)

type DeviceSessionView struct {
	ID           int64     `json:"id"`
	DeviceName   string    `json:"device_name"`
	IPAddress    string    `json:"ip_address"`
	UserAgent    string    `json:"user_agent"`
	LastActiveAt time.Time `json:"last_active_at"`
	CreatedAt    time.Time `json:"created_at"`
	IsCurrent    bool      `json:"is_current"`
}

func Edit(r *web.Request) *web.Response {
	admin := adminauth.Current(r)
	now := date.Now(r)

	sessions, err := model.Query[models.AdminSession]().
		WhereEq("admin_user_id", admin.ID).
		WhereGt("expires_at", now).
		Latest("last_active_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	var currentID int64
	if curr := adminauth.CurrentSession(r); curr != nil {
		currentID = curr.ID
	}

	deviceList := make([]DeviceSessionView, 0, len(sessions))
	for _, s := range sessions {
		ip := "-"
		if s.IPAddress != nil && *s.IPAddress != "" {
			ip = *s.IPAddress
		}
		ua := ""
		if s.UserAgent != nil {
			ua = *s.UserAgent
		}
		deviceList = append(deviceList, DeviceSessionView{
			ID:           s.ID,
			DeviceName:   s.DeviceName,
			IPAddress:    ip,
			UserAgent:    ua,
			LastActiveAt: s.LastActiveAt,
			CreatedAt:    s.CreatedAt,
			IsCurrent:    s.ID == currentID,
		})
	}

	return inertia.Render("Admin/Profile/Edit", inertia.Props{
		"sessions": deviceList,
	})
}

type UpdateProfileForm struct {
	Name  string `json:"name"`
	Email string `json:"email" transform:"lowercase"`

	self models.AdminUser
}

func (f *UpdateProfileForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Email, rule.Bail, rule.Required, rule.Email, rule.Max(255), model.Unique[models.AdminUser]().Ignore(f.self)),
	)
}

func Update(r *web.Request) *web.Response {
	admin := adminauth.Current(r)

	form := UpdateProfileForm{self: *admin}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, admin, db.Values{
		"name":  form.Name,
		"email": form.Email,
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "个人资料已更新。")
	return web.Back()
}

type UpdateAvatarForm struct {
	Avatar *web.Upload `json:"avatar"`
}

func (f *UpdateAvatarForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
	)
}

func UpdateAvatar(r *web.Request) *web.Response {
	admin := adminauth.Current(r)

	form, err := r.Validate[UpdateAvatarForm]()
	if err != nil {
		return web.Fail(err)
	}

	diskName, path, _, err := filestore.StoreUpload(r, form.Avatar, "admin-avatars")
	if err != nil {
		return web.Fail(err)
	}
	storedRef := filestore.EncodeAvatarRef(diskName, path)

	oldAvatar := admin.Avatar
	if err := model.Update(r, admin, db.Values{"avatar": storedRef}); err != nil {
		_ = filestore.Delete(r, diskName, path)
		return web.Fail(err)
	}

	if oldAvatar != nil && *oldAvatar != "" && *oldAvatar != storedRef {
		oldDisk, oldPath := filestore.DecodeAvatarRef(*oldAvatar)
		_ = filestore.Delete(r, oldDisk, oldPath)
	}

	inertia.Flash(r, "toast", "头像上传成功。")
	return web.Back()
}

type UpdatePasswordForm struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (f *UpdatePasswordForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func UpdatePassword(r *web.Request) *web.Response {
	admin := adminauth.Current(r)

	form, err := r.Validate[UpdatePasswordForm]()
	if err != nil {
		return web.Fail(err)
	}

	if !hash.Check(form.CurrentPassword, admin.Password) {
		return web.Invalid("current_password", "当前密码不正确。")
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, admin, db.Values{"password": hashed}); err != nil {
		return web.Fail(err)
	}
	admin.Password = hashed

	if err := adminauth.LogoutOtherDevices(r, admin); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "密码修改成功，其他登录设备已自动下线。")
	return web.Back()
}

func DestroySession(r *web.Request) *web.Response {
	admin := adminauth.Current(r)

	sessionID, err := r.PathInt("session")
	if err != nil {
		return web.Fail(err)
	}

	if curr := adminauth.CurrentSession(r); curr != nil && curr.ID == sessionID {
		inertia.Flash(r, "error", "当前设备会话请通过右上角「退出登录」下线。")
		return web.Back()
	}

	removed, err := adminauth.RevokeSession(r, admin.ID, sessionID)
	if err != nil {
		return web.Fail(err)
	}
	if removed == 0 {
		inertia.Flash(r, "error", "未找到该登录设备或会话已过期。")
		return web.Back()
	}

	inertia.Flash(r, "toast", "该登录设备已被踢出下线。")
	return web.Back()
}

type LogoutOthersForm struct {
	LogoutPassword string `json:"logout_password"`
}

func (f *LogoutOthersForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.LogoutPassword, rule.Required),
	)
}

func DestroyOtherSessions(r *web.Request) *web.Response {
	admin := adminauth.Current(r)

	form, err := r.Validate[LogoutOthersForm]()
	if err != nil {
		return web.Fail(err)
	}

	if !hash.Check(form.LogoutPassword, admin.Password) {
		return web.Invalid("logout_password", "密码验证失败，无法踢出其他设备。")
	}

	if err := adminauth.LogoutOtherDevices(r, admin); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "除当前浏览器外的其他所有登录设备均已安全下线。")
	return web.Back()
}
