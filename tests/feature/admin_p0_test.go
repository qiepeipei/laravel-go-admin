package feature_test

import (
	"fmt"
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/settings"
	"app/tests"
)

func TestLoginLogsAndAutomaticRedactedAuditLogs(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	// Failed login creates a failed login log
	client.From("/admin/login").Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"wrong-pass"},
	}).AssertInvalid("username")

	client.AssertDatabaseHas("admin_login_logs", db.Values{
		"username": "admin",
		"status":   "failed",
	})

	// Successful login creates a success login log
	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	client.AssertDatabaseHas("admin_login_logs", db.Values{
		"username": "admin",
		"status":   "success",
	})

	// Mutating request triggers AuditLogger and redacts password
	client.From("/admin/users").PostJSON("/admin/users", map[string]any{
		"username": "audit_target",
		"name":     "Audit Target",
		"email":    "audit@example.com",
		"password": "super-secret-password",
		"status":   "active",
		"role_ids": []int64{},
	}).AssertRedirect("/admin/users")

	auditLog, err := model.Query[models.AdminAuditLog]().
		WhereEq("action", "admin.users.store").
		Latest("id").
		First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if auditLog.RequestPayload == nil {
		t.Fatal("expected request_payload to be recorded")
	}
	if strings.Contains(*auditLog.RequestPayload, "super-secret-password") {
		t.Fatalf("expected password to be redacted in audit payload, got: %s", *auditLog.RequestPayload)
	}
	if !strings.Contains(*auditLog.RequestPayload, "[REDACTED]") {
		t.Fatalf("expected [REDACTED] marker in audit payload, got: %s", *auditLog.RequestPayload)
	}

	client.Get("/admin/audit-logs").AssertOK().AssertInertia("Admin/Audits/Operations")
	client.Get("/admin/login-logs").AssertOK().AssertInertia("Admin/Audits/Logins")
}

func TestDynamicSettingsEncryptionCacheAndProtection(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	client.From("/admin/settings").PutJSON("/admin/settings", map[string]any{
		"values": map[string]string{
			"site.name":               "Acme Enterprise Console",
			"security.webhook_secret": "whsec_live_987654321",
		},
	}).AssertRedirect("/admin/settings")

	// Transparent decryption via settings package
	if got := settings.String(client.Context(), "site.name", ""); got != "Acme Enterprise Console" {
		t.Fatalf("expected site.name 'Acme Enterprise Console', got %q", got)
	}
	if got := settings.String(client.Context(), "security.webhook_secret", ""); got != "whsec_live_987654321" {
		t.Fatalf("expected decrypted secret 'whsec_live_987654321', got %q", got)
	}

	// Stored ciphertext in DB must not match plaintext
	secRow, err := model.Query[models.AdminSetting]().WhereEq("key", "security.webhook_secret").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if secRow.Value == nil || *secRow.Value == "whsec_live_987654321" {
		t.Fatal("expected webhook_secret to be encrypted at rest in database")
	}

	// Builtin setting cannot be deleted
	client.DeleteJSON(fmt.Sprintf("/admin/settings/%d", secRow.ID)).AssertForbidden()

	// Custom setting can be created and deleted
	client.From("/admin/settings").PostJSON("/admin/settings", map[string]any{
		"group_key": "custom",
		"key":       "custom.banner_text",
		"label":     "顶部公告",
		"label_en":  "Banner Text",
		"type":      "text",
		"value":     "Hello Laravel Go",
		"sort":      10,
	}).AssertRedirect("/admin/settings")

	customRow, err := model.Query[models.AdminSetting]().WhereEq("key", "custom.banner_text").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	client.From("/admin/settings").
		Delete(fmt.Sprintf("/admin/settings/%d", customRow.ID)).
		AssertRedirect("/admin/settings")
	client.AssertDatabaseMissing("admin_settings", db.Values{"key": "custom.banner_text"})
}

func TestDictionariesAndMediaLibraryLifecycle(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))
	client.Seed("admin")

	// Operator can create dictionaries & upload media, but cannot delete them
	operator := client.NewBrowser()
	operator.Post("/admin/login", url.Values{
		"username": {"operator"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	operator.From("/admin/dictionaries").PostJSON("/admin/dictionaries/types", map[string]any{
		"name":    "支付渠道",
		"name_en": "Payment Channel",
		"code":    "pay_channel",
		"status":  "active",
	}).AssertRedirect("/admin/dictionaries")

	dt, err := model.Query[models.AdminDictType]().WhereEq("code", "pay_channel").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	operator.From("/admin/dictionaries").PostJSON("/admin/dictionaries/items", map[string]any{
		"dict_type_id": dt.ID,
		"label":        "微信支付",
		"label_en":     "WeChat Pay",
		"value":        "wechat",
		"color":        "success",
		"sort":         1,
		"status":       "active",
	}).AssertRedirect("/admin/dictionaries")

	// Operator lacks admin.dicts.delete
	operator.DeleteJSON(fmt.Sprintf("/admin/dictionaries/types/%d", dt.ID)).AssertForbidden()

	// Operator uploads an image via MediaPicker JSON endpoint
	uploadRes := operator.Upload(
		"/admin/media?picker=1",
		url.Values{"category": {"banner"}},
		webtest.FakeImage("file", "hero.png", 320, 180),
	).AssertOK()

	uploadRes.AssertJSONPath("original_name", "hero.png").AssertJSONPath("is_image", true)

	att, err := model.Query[models.AdminAttachment]().WhereEq("original_name", "hero.png").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	// Operator cannot delete media (missing admin.media.delete)
	operator.DeleteJSON(fmt.Sprintf("/admin/media/%d", att.ID)).AssertForbidden()

	// Super-admin deletes media cleanly
	super := client.NewBrowser()
	super.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	super.From("/admin/media").Delete(fmt.Sprintf("/admin/media/%d", att.ID)).AssertRedirect("/admin/media")
	client.AssertDatabaseMissing("admin_attachments", db.Values{"id": att.ID})
}

func TestEdgeCaseRegressionsForAuditSelfEditAndMenuTree(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))
	client.Seed("admin")

	browserA := client
	browserA.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	browserB := client.NewBrowser()
	browserB.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	// 1. Custom secret setting without "secret"/"password" in key name is still redacted in audit logs
	browserA.From("/admin/settings").PostJSON("/admin/settings", map[string]any{
		"group_key": "custom",
		"key":       "payment.cert_blob",
		"label":     "支付证书",
		"label_en":  "Payment Cert",
		"type":      "secret",
		"value":     "SUPER_SENSITIVE_CERT_111",
		"sort":      20,
	}).AssertRedirect("/admin/settings")

	browserA.From("/admin/settings").PutJSON("/admin/settings", map[string]any{
		"values": map[string]string{
			"payment.cert_blob": "SUPER_SENSITIVE_CERT_222",
		},
	}).AssertRedirect("/admin/settings")

	latestAudit, err := model.Query[models.AdminAuditLog]().
		WhereEq("action", "admin.settings.update").
		Latest("id").
		First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if latestAudit.RequestPayload == nil || strings.Contains(*latestAudit.RequestPayload, "SUPER_SENSITIVE_CERT_222") {
		t.Fatalf("expected encrypted custom setting value to be redacted in audit log, got: %v", latestAudit.RequestPayload)
	}

	// 2. Reject attaching a child menu under a button permission node
	btnNode, err := model.Query[models.AdminMenu]().WhereEq("type", models.MenuTypeButton).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	browserA.From("/admin/menus").PostJSON("/admin/menus", map[string]any{
		"parent_id": btnNode.ID,
		"type":      "menu",
		"title":     "非法子菜单",
		"path":      "/admin/illegal",
		"sort":      1,
		"visible":   true,
		"status":    "active",
	}).AssertInvalid("parent_id")

	// 3. Reject SVG uploads by default to prevent stored XSS
	browserA.From("/admin/media").Upload(
		"/admin/media",
		url.Values{"category": {"default"}},
		webtest.FakeFile("file", "xss.svg", 2),
	).AssertInvalid("file")

	// 4. Editing own password via Users CRUD keeps current browser signed in while revoking other browsers
	browserA.From("/admin/users").PutJSON("/admin/users/1", map[string]any{
		"username": "admin",
		"name":     "超级管理员",
		"email":    "admin@example.com",
		"password": "updated-self-pass-99",
		"status":   "active",
		"role_ids": []int64{},
	}).AssertRedirect("/admin/users")

	browserA.Get("/admin").AssertOK()
	browserB.Get("/admin").AssertRedirect("/admin/login")
}
