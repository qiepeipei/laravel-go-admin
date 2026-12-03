package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/tests"
)

func TestRBACPermissionsAndSuperAdminProtection(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	// Login as operator (has admin.users.view, admin.users.create, admin.users.update; lacks delete & role write)
	operator := client.NewBrowser()
	operator.Post("/admin/login", url.Values{
		"username": {"operator"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	operator.Get("/admin/users").AssertOK().AssertInertia("Admin/Users/Index")

	// Operator can create a new admin user
	operator.From("/admin/users").PostJSON("/admin/users", map[string]any{
		"username": "newstaff",
		"name":     "New Staff",
		"email":    "newstaff@example.com",
		"password": "password123",
		"status":   "active",
		"role_ids": []int64{},
	}).AssertRedirect("/admin/users")

	created, err := model.Query[models.AdminUser]().WhereEq("username", "newstaff").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	// Operator is forbidden from deleting admin users (missing admin.users.delete)
	operator.DeleteJSON(fmt.Sprintf("/admin/users/%d", created.ID)).AssertForbidden()

	// Operator is forbidden from creating roles (missing admin.roles.create)
	operator.PostJSON("/admin/roles", map[string]any{
		"name":     "Unauthorized Role",
		"slug":     "unauth-role",
		"status":   "active",
		"sort":     10,
		"menu_ids": []int64{},
	}).AssertForbidden()

	// Super-admin can create roles, menus, and delete ordinary admin users, but CANNOT delete ID=1 or super-admin role
	superClient := client.NewBrowser()
	superClient.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	// Super-admin cannot delete initial super-admin ID 1
	superClient.DeleteJSON("/admin/users/1").AssertForbidden()

	// Super-admin cannot delete built-in super-admin role
	superRole, err := model.Query[models.AdminRole]().WhereEq("slug", models.SuperAdminRoleSlug).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	superClient.DeleteJSON(fmt.Sprintf("/admin/roles/%d", superRole.ID)).AssertForbidden()

	// Super-admin can create a new menu node and delete the ordinary admin user
	superClient.From("/admin/menus").PostJSON("/admin/menus", map[string]any{
		"parent_id":  nil,
		"type":       "menu",
		"title":      "审计日志",
		"icon":       "Activity",
		"path":       "/admin/audits",
		"permission": "admin.audits.view",
		"sort":       50,
		"visible":    true,
		"status":     "active",
	}).AssertRedirect("/admin/menus")

	client.AssertDatabaseHas("admin_menus", db.Values{"permission": "admin.audits.view"})

	superClient.From("/admin/users").
		Delete(fmt.Sprintf("/admin/users/%d", created.ID)).
		AssertRedirect("/admin/users")

	client.AssertDatabaseMissing("admin_users", db.Values{"username": "newstaff"})
}

func TestUnknownSortColumnFallsBackSafelyWithoutPanic(t *testing.T) {
	client := tests.New(t)
	client.Seed("admin")

	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	// Passing an invalid SQL column name in ?sort= must not panic model.Query
	client.Get("/admin/users?sort=non_existent_column&direction=desc").
		AssertOK().
		AssertInertia("Admin/Users/Index")
}
