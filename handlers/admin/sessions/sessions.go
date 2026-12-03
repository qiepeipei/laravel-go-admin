package sessions

import (
	"errors"
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/adminauth"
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
	return inertia.Render("Admin/Auth/Login")
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[LoginForm]()
	if err != nil {
		return web.Fail(err)
	}

	limit := rate.PerMinute(5)
	key := "admin_login:" + strings.ToLower(form.Username) + "|" + r.IP()

	if _, err := rate.Check(r, key, limit); err != nil {
		if tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
			return web.Fail(tooMany.On("username", "登录尝试次数过多，请稍后再试。"))
		}
		return web.Fail(err)
	}

	result, failRes := adminauth.Attempt(r, form.Username, form.Password, form.Remember)
	if failRes != nil {
		_ = rate.Hit(r, key, limit)
		return failRes
	}

	_ = rate.Clear(r, key)
	inertia.Flash(r, "toast", "欢迎回来，"+result.User.Name+"！")

	res := adminauth.RedirectIntended(r, "/admin")
	if result.RememberCookie != nil {
		res = res.WithCookie(result.RememberCookie)
	}
	return res
}

func Destroy(r *web.Request) *web.Response {
	return adminauth.Logout(r, "/admin/login")
}
