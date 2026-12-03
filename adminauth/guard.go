package adminauth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net/http"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/cookie"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

const (
	SessionKeyAdminID    = "admin.user_id"
	SessionKeyToken      = "admin.session_token"
	SessionKeyPasswordFP = "admin.password_fp"
	SessionKeyIntended   = "admin.intended"

	RememberCookieName = "remember_admin"
	DefaultSessionTTL  = 7 * 24 * time.Hour
	RememberSessionTTL = 30 * 24 * time.Hour
)

// dummyBcryptHash prevents username enumeration timing leaks when an account does not exist.
const dummyBcryptHash = "$2a$04$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG"

func PasswordFingerprint(hashedPassword string) string {
	sum := sha256.Sum256([]byte("admin-pwd-fp:" + hashedPassword))
	return hex.EncodeToString(sum[:16])
}

func HashToken(rawToken string) string {
	sum := sha256.Sum256([]byte(rawToken))
	return hex.EncodeToString(sum[:])
}

func randomHex(bytesLen int) (string, error) {
	buf := make([]byte, bytesLen)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

func buildRememberCookie(value string) *http.Cookie {
	c := cookie.Forever(RememberCookieName, value)
	c.Path = "/admin"
	return c
}

func forgetRememberCookie() *http.Cookie {
	c := cookie.Forget(RememberCookieName)
	c.Path = "/admin"
	return c
}

type LoginResult struct {
	User           *models.AdminUser
	RememberCookie *http.Cookie
}

// Attempt validates credentials against admin_users (matching username or email) and starts an isolated admin session.
func Attempt(r *web.Request, identifier, password string, remember bool) (*LoginResult, *web.Response) {
	normalized := strings.ToLower(strings.TrimSpace(identifier))

	admin, err := model.Query[models.AdminUser]().
		WhereGroup(func(q *model.Builder[models.AdminUser]) *model.Builder[models.AdminUser] {
			return q.WhereEq("username", normalized).OrWhereEq("email", normalized)
		}).
		With("roles").
		First(r)
	if err != nil && !db.IsNotFound(err) {
		return nil, web.Fail(err)
	}

	if db.IsNotFound(err) {
		_ = hash.Check(password, dummyBcryptHash)
		return nil, web.Invalid("username", "账号或密码不正确。")
	}

	if !hash.Check(password, admin.Password) {
		return nil, web.Invalid("username", "账号或密码不正确。")
	}

	if admin.Status != models.AdminStatusActive {
		return nil, web.Invalid("username", "该管理员账号已被禁用，请联系超级管理员。")
	}

	if hash.NeedsRehash(r, admin.Password) {
		if rehashed, err := hash.Make(r, password); err == nil {
			if uErr := model.Update(r, &admin, db.Values{"password": rehashed}); uErr == nil {
				admin.Password = rehashed
			}
		}
	}

	res, err := StartSessionFor(r, &admin, remember)
	if err != nil {
		return nil, web.Fail(err)
	}
	return res, nil
}

// StartSessionFor creates an admin_sessions device record and binds the admin to r.Session().
func StartSessionFor(r *web.Request, admin *models.AdminUser, remember bool) (*LoginResult, error) {
	rawToken, err := randomHex(32)
	if err != nil {
		return nil, err
	}

	now := date.Now(r)
	ttl := DefaultSessionTTL
	if remember {
		ttl = RememberSessionTTL
	}

	ip := r.IP()
	ua := r.UserAgent()
	sess := models.AdminSession{
		AdminUserID:  admin.ID,
		TokenHash:    HashToken(rawToken),
		DeviceName:   models.SummarizeUserAgent(ua),
		IPAddress:    &ip,
		UserAgent:    &ua,
		LastActiveAt: now,
		ExpiresAt:    now.Add(ttl),
	}
	if err := model.Create(r, &sess); err != nil {
		return nil, err
	}

	_ = model.Update(r, admin, db.Values{
		"last_login_at": now,
		"last_login_ip": ip,
	})

	r.Session().Regenerate()
	r.Session().Put(SessionKeyAdminID, admin.ID)
	r.Session().Put(SessionKeyToken, rawToken)
	r.Session().Put(SessionKeyPasswordFP, PasswordFingerprint(admin.Password))

	res := &LoginResult{User: admin}

	if remember {
		remToken := ""
		if admin.RememberToken != nil && *admin.RememberToken != "" {
			remToken = *admin.RememberToken
		} else {
			remToken, err = randomHex(30)
			if err != nil {
				return nil, err
			}
			if err := model.Update(r, admin, db.Values{"remember_token": remToken}); err != nil {
				return nil, err
			}
			admin.RememberToken = &remToken
		}
		payload := strconv.FormatInt(admin.ID, 10) + "|" + remToken + "|" + PasswordFingerprint(admin.Password)
		res.RememberCookie = buildRememberCookie(payload)
	}

	return res, nil
}

// Logout terminates the current device session, clears admin session keys, and wipes Inertia history.
func Logout(r *web.Request, redirectTo string) *web.Response {
	if rawToken, ok := r.Session().Value[string](SessionKeyToken); ok && rawToken != "" {
		_, _ = model.Query[models.AdminSession]().
			WhereEq("token_hash", HashToken(rawToken)).
			Delete(r)
	}

	clearAdminSessionKeys(r)
	r.Session().Regenerate()
	inertia.ClearHistory(r)

	return web.Redirect(redirectTo).WithCookie(forgetRememberCookie())
}

func clearAdminSessionKeys(r *web.Request) {
	r.Session().Forget(SessionKeyAdminID)
	r.Session().Forget(SessionKeyToken)
	r.Session().Forget(SessionKeyPasswordFP)
}

// RedirectIntended redirects to the originally requested /admin URL before login, or falls back to /admin.
func RedirectIntended(r *web.Request, fallback string) *web.Response {
	if intended, ok := r.Session().Pull[string](SessionKeyIntended); ok {
		if intended == "/admin" || strings.HasPrefix(intended, "/admin/") || strings.HasPrefix(intended, "/admin?") {
			return web.Redirect(intended)
		}
	}
	return web.Redirect(fallback)
}

// RevokeSession removes a single device session owned by adminUserID.
func RevokeSession(ctx context.Context, adminUserID, sessionID int64) (int64, error) {
	return model.Query[models.AdminSession]().
		WhereEq("admin_user_id", adminUserID).
		WhereEq("id", sessionID).
		Delete(ctx)
}

// LogoutOtherDevices revokes every session of the current admin except the active browser session,
// and rotates remember_token so remembered devices cannot silently re-login.
func LogoutOtherDevices(r *web.Request, admin *models.AdminUser) error {
	newRemToken, err := randomHex(30)
	if err != nil {
		return err
	}
	if err := model.Update(r, admin, db.Values{"remember_token": newRemToken}); err != nil {
		return err
	}
	admin.RememberToken = &newRemToken

	q := model.Query[models.AdminSession]().WhereEq("admin_user_id", admin.ID)
	if currSess := CurrentSession(r); currSess != nil {
		q = q.WhereNe("id", currSess.ID)
	}
	_, err = q.Delete(r)
	if err != nil {
		return err
	}

	r.Session().Put(SessionKeyPasswordFP, PasswordFingerprint(admin.Password))
	return nil
}

// ForceLogoutAll revokes all active sessions and remember tokens of any target admin user.
func ForceLogoutAll(ctx context.Context, admin *models.AdminUser) error {
	if err := model.Update(ctx, admin, db.Values{"remember_token": nil}); err != nil {
		return err
	}
	_, err := model.Query[models.AdminSession]().
		WhereEq("admin_user_id", admin.ID).
		Delete(ctx)
	return err
}

func tryRestoreFromRememberCookie(r *web.Request) (*models.AdminUser, *models.AdminSession) {
	c, err := r.Cookie(RememberCookieName)
	if err != nil || c.Value == "" {
		return nil, nil
	}
	parts := strings.Split(c.Value, "|")
	if len(parts) != 3 {
		return nil, nil
	}
	adminID, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil || adminID <= 0 {
		return nil, nil
	}
	cookieToken, cookieFP := parts[1], parts[2]

	admin, err := model.Query[models.AdminUser]().
		WhereEq("id", adminID).
		WhereEq("status", models.AdminStatusActive).
		With("roles").
		First(r)
	if err != nil || admin.RememberToken == nil || *admin.RememberToken == "" {
		return nil, nil
	}

	if subtle.ConstantTimeCompare([]byte(*admin.RememberToken), []byte(cookieToken)) != 1 {
		return nil, nil
	}
	expectedFP := PasswordFingerprint(admin.Password)
	if subtle.ConstantTimeCompare([]byte(expectedFP), []byte(cookieFP)) != 1 {
		return nil, nil
	}

	rawToken, err := randomHex(32)
	if err != nil {
		return nil, nil
	}
	now := date.Now(r)
	ip := r.IP()
	ua := r.UserAgent()
	sess := models.AdminSession{
		AdminUserID:  admin.ID,
		TokenHash:    HashToken(rawToken),
		DeviceName:   models.SummarizeUserAgent(ua),
		IPAddress:    &ip,
		UserAgent:    &ua,
		LastActiveAt: now,
		ExpiresAt:    now.Add(RememberSessionTTL),
	}
	if err := model.Create(r, &sess); err != nil {
		return nil, nil
	}

	r.Session().Regenerate()
	r.Session().Put(SessionKeyAdminID, admin.ID)
	r.Session().Put(SessionKeyToken, rawToken)
	r.Session().Put(SessionKeyPasswordFP, expectedFP)

	return &admin, &sess
}
