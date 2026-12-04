package adminauth

import (
	"crypto/subtle"
	"net/http"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/log"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/filestore"
	"app/models"
	"app/settings"
)

// Session resolves the authenticated AdminUser from r.Session() (or remember_admin cookie),
// verifies account status, password fingerprint, and device session validity, and shares admin Inertia props.
type Session struct{}

func (Session) Handle(r *web.Request, next web.Next) *web.Response {
	var resolvedAdmin *models.AdminUser
	var resolvedSess *models.AdminSession
	var clearBadCookie bool

	adminID, hasID := r.Session().Value[int64](SessionKeyAdminID)
	rawToken, hasToken := r.Session().Value[string](SessionKeyToken)
	storedFP, hasFP := r.Session().Value[string](SessionKeyPasswordFP)

	if hasID && hasToken && hasFP && adminID > 0 && rawToken != "" {
		now := date.Now(r)
		sess, err := model.Query[models.AdminSession]().
			WhereEq("admin_user_id", adminID).
			WhereEq("token_hash", HashToken(rawToken)).
			WhereGt("expires_at", now).
			First(r)
		if err == nil {
			admin, uErr := model.Query[models.AdminUser]().
				WhereEq("id", adminID).
				WhereEq("status", models.AdminStatusActive).
				With("roles").
				First(r)
			if uErr == nil {
				expectedFP := PasswordFingerprint(admin.Password)
				if subtle.ConstantTimeCompare([]byte(expectedFP), []byte(storedFP)) == 1 {
					resolvedAdmin = &admin
					resolvedSess = &sess

					if now.Sub(sess.LastActiveAt) > time.Minute {
						ip := r.IP()
						_ = model.Update(r, &sess, db.Values{
							"last_active_at": now,
							"ip_address":     ip,
						})
					}
				}
			}
		}

		if resolvedAdmin == nil {
			clearAdminSessionKeys(r)
			clearBadCookie = true
		}
	} else if !hasID {
		resolvedAdmin, resolvedSess = tryRestoreFromRememberCookie(r)
		if resolvedAdmin == nil {
			if _, err := r.Cookie(RememberCookieName); err == nil {
				clearBadCookie = true
			}
		}
	}

	if resolvedAdmin != nil {
		ctx := WithAdmin(r.Context(), resolvedAdmin, resolvedSess)
		ctx = log.With(ctx, "admin_user_id", resolvedAdmin.ID)
		r = r.WithContext(ctx)

		shareAdminProps(r, resolvedAdmin)
	} else {
		inertia.Share(r, "admin", nil)
	}

	res := next(r)
	if clearBadCookie {
		res = res.WithCookie(forgetRememberCookie())
	}
	return res
}

type SharedAdminUser struct {
	ID           int64      `json:"id"`
	Username     string     `json:"username"`
	Name         string     `json:"name"`
	Email        string     `json:"email"`
	AvatarURL    *string    `json:"avatar_url"`
	IsSuperAdmin bool       `json:"is_super_admin"`
	Roles        []string   `json:"roles"`
	LastLoginAt  *time.Time `json:"last_login_at"`
}

func AvatarPublicURL(r *web.Request, avatarPath *string) *string {
	if avatarPath == nil || *avatarPath == "" {
		return nil
	}
	diskName, relPath := filestore.DecodeAvatarRef(*avatarPath)
	u := filestore.ResolveURL(r, diskName, relPath)
	if u == "" {
		return nil
	}
	return &u
}

func shareAdminProps(r *web.Request, admin *models.AdminUser) {
	access, err := Access(r)
	if err != nil {
		access = ResolvedAccess{Permissions: []string{}, Menus: []models.AdminMenuNode{}}
	}

	roleNames := make([]string, 0, len(admin.Roles))
	for _, role := range admin.Roles {
		if role.Status == models.AdminStatusActive {
			roleNames = append(roleNames, role.Name)
		}
	}

	siteName := settings.String(r, "site.name", config.From(r).App.Name)
	copyright := settings.String(r, "site.copyright", "© 2026 Laravel Go Admin")
	inertia.Share(r, "name", siteName)

	inertia.Share(r, "admin", map[string]any{
		"user": SharedAdminUser{
			ID:           admin.ID,
			Username:     admin.Username,
			Name:         admin.Name,
			Email:        admin.Email,
			AvatarURL:    AvatarPublicURL(r, admin.Avatar),
			IsSuperAdmin: admin.IsSuperAdmin(),
			Roles:        roleNames,
			LastLoginAt:  admin.LastLoginAt,
		},
		"menus":       access.Menus,
		"permissions": access.Permissions,
		"copyright":   copyright,
	})
}

// Authenticate restricts routes to signed-in AdminUsers, redirecting guests to /admin/login.
type Authenticate struct{}

func (Authenticate) Handle(r *web.Request, next web.Next) *web.Response {
	if Current(r) == nil {
		if r.ExpectsJSON() {
			return web.Abort(http.StatusUnauthorized)
		}
		if r.Method == http.MethodGet {
			r.Session().Put(SessionKeyIntended, r.URL.RequestURI())
		}
		return web.RedirectRoute("admin.login")
	}
	return next(r)
}

// RedirectIfAuthenticated sends already signed-in admins away from the login page to /admin.
type RedirectIfAuthenticated struct{}

func (RedirectIfAuthenticated) Handle(r *web.Request, next web.Next) *web.Response {
	if Current(r) != nil {
		return web.RedirectRoute("admin.dashboard")
	}
	return next(r)
}

// RequirePermission checks that the signed-in AdminUser holds the given RBAC permission code.
type RequirePermission struct {
	Permission string
}

func (m RequirePermission) Handle(r *web.Request, next web.Next) *web.Response {
	if err := Authorize(r, m.Permission); err != nil {
		return web.Fail(err)
	}
	return next(r)
}
