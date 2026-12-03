package sessions

import (
	"errors"
	"strings"

	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
	"app/models"
	"app/settings"
)

type LoginForm struct {
	Username string `json:"username" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (f *LoginForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Username, rule.Required, rule.Max(120)),
		rule.Field(&f.Password, rule.Required),
	)
}

func Create(r *web.Request) *web.Response {
	siteName := settings.String(r, "site.name", config.From(r).App.Name)
	copyright := settings.String(r, "site.copyright", "© 2026 Laravel Go Admin")
	return inertia.Render("Admin/Auth/Login", inertia.Props{
		"siteName":  siteName,
		"copyright": copyright,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[LoginForm]()
	if err != nil {
		return web.Fail(err)
	}

	maxAttempts := settings.Int(r, "security.login_rate_limit", 5)
	if maxAttempts < 3 {
		maxAttempts = 3
	} else if maxAttempts > 60 {
		maxAttempts = 60
	}

	limit := rate.PerMinute(maxAttempts)
	key := "admin_login:" + strings.ToLower(form.Username) + "|" + r.IP()

	if _, err := rate.Check(r, key, limit); err != nil {
		if tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
			adminauth.RecordLoginLog(r, nil, form.Username, models.LoginStatusThrottled, "登录频率超限拦截")
			return web.Fail(tooMany.On("username", "登录尝试次数过多，请稍后再试。"))
		}
		return web.Fail(err)
	}

	result, failRes := adminauth.Attempt(r, form.Username, form.Password, form.Remember)
	if failRes != nil {
		_ = rate.Hit(r, key, limit)
		adminauth.RecordLoginLog(r, nil, form.Username, models.LoginStatusFailed, "账号密码错误或账号已禁用")
		return failRes
	}

	_ = rate.Clear(r, key)
	uid := result.User.ID
	adminauth.RecordLoginLog(r, &uid, result.User.Username, models.LoginStatusSuccess, "登录成功")
	inertia.Flash(r, "toast", "欢迎回来，"+result.User.Name+"！")

	res := adminauth.RedirectIntended(r, "/admin")
	if result.RememberCookie != nil {
		res = res.WithCookie(result.RememberCookie)
	}
	return res
}

func Destroy(r *web.Request) *web.Response {
	if curr := adminauth.Current(r); curr != nil {
		uid := curr.ID
		adminauth.RecordLoginLog(r, &uid, curr.Username, models.LoginStatusSuccess, "主动安全退出")
	}
	return adminauth.Logout(r, "/admin/login")
}
