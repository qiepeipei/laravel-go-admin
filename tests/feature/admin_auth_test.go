package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestForegroundUserCannotAccessAdminPanel(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	fgUser := client.Create(factories.User)

	// Physical isolation: an authenticated foreground User is still a guest on /admin
	client.ActingAs(&fgUser).Get("/admin").AssertRedirect("/admin/login")
}

func TestAdminLoginLogoutAndRateLimiting(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	client.Get("/admin/login").AssertOK().AssertInertia("Admin/Auth/Login")

	// Successful login as seeded admin
	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
		"remember": {"true"},
	}).AssertRedirect("/admin").AssertCookiePresent("remember_admin")

	client.Get("/admin").
		AssertOK().
		AssertInertia("Admin/Dashboard/Index").
		AssertProp("admin.user.username", "admin").
		AssertProp("admin.user.is_super_admin", true)

	// Logout clears session and revokes remember_admin
	client.Post("/admin/logout", nil).
		AssertRedirect("/admin/login").
		AssertCookieExpired("remember_admin")

	client.Get("/admin").AssertRedirect("/admin/login")

	// Rate limiting after 5 failed attempts from another IP
	attacker := client.NewBrowser().WithIP("203.0.113.99")
	for range 5 {
		attacker.From("/admin/login").Post("/admin/login", url.Values{
			"username": {"admin"},
			"password": {"wrong-password"},
		}).AssertInvalid("username")
	}
	attacker.From("/admin/login").Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertInvalid("username")
}

func TestDisabledAdminCannotLogin(t *testing.T) {
	client := tests.New(t)
	disabled := client.Create(factories.AdminUser.State(factories.DisabledAdmin), func(u *models.AdminUser) {
		u.Username = "locked_user"
	})

	client.From("/admin/login").Post("/admin/login", url.Values{
		"username": {disabled.Username},
		"password": {"password"},
	}).AssertInvalid("username")
}

func TestMultiDeviceSessionKickoutAndPasswordInvalidation(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	creds := url.Values{
		"username": {"admin"},
		"password": {"password"},
	}

	laptop := client
	laptop.Post("/admin/login", creds).AssertRedirect("/admin")

	phone := client.NewBrowser()
	phone.Post("/admin/login", creds).AssertRedirect("/admin")
	phone.Get("/admin").AssertOK()

	// Find phone's session record (the latest session for admin)
	sessions, err := model.Query[models.AdminSession]().OrderBy("id").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(sessions) != 2 {
		t.Fatalf("expected 2 active sessions, got %d", len(sessions))
	}
	phoneSessionID := sessions[1].ID

	// Laptop kicks out phone by session ID
	laptop.From("/admin/profile").
		Delete(fmt.Sprintf("/admin/profile/sessions/%d", phoneSessionID)).
		AssertRedirect("/admin/profile")

	// Laptop stays authenticated, phone is immediately kicked out
	laptop.Get("/admin").AssertOK()
	phone.Get("/admin").AssertRedirect("/admin/login")

	// Tablet logs in, then laptop changes password -> tablet is automatically logged out
	tablet := client.NewBrowser()
	tablet.Post("/admin/login", creds).AssertRedirect("/admin")
	tablet.Get("/admin").AssertOK()

	laptop.From("/admin/profile").Put("/admin/profile/password", url.Values{
		"current_password":      {"password"},
		"password":              {"new-secret-123"},
		"password_confirmation": {"new-secret-123"},
	}).AssertRedirect("/admin/profile")

	laptop.Get("/admin").AssertOK()
	tablet.Get("/admin").AssertRedirect("/admin/login")
}

func TestProfileAvatarUpload(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))
	client.Seed("admin")

	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	client.From("/admin/profile").
		Upload("/admin/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 128, 128)).
		AssertRedirect("/admin/profile")

	client.AssertDatabaseMissing("admin_users", db.Values{"username": "admin", "avatar": nil})
}

func TestResetAdminPasswordCommandRevokesSessions(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	client.Command("admin:reset-password --username=admin --password=reset-pass-888").
		AssertSuccessful()

	// Existing browser session is immediately invalidated
	client.Get("/admin").AssertRedirect("/admin/login")

	// New password logs in cleanly
	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"reset-pass-888"},
	}).AssertRedirect("/admin")
}
