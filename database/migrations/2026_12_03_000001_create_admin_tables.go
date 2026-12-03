package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAdminTables(ctx context.Context) error {
	if err := schema.Create(ctx, "admin_users", func(table *schema.Blueprint) {
		table.ID()
		table.String("username").Length(64).Unique()
		table.String("name").Length(100)
		table.String("email").Unique()
		table.String("avatar").Nullable()
		table.String("password")
		table.RememberToken()
		table.String("status").Length(20).Default("active").Index()
		table.Timestamp("last_login_at").Nullable()
		table.String("last_login_ip").Length(64).Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_roles", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Length(100)
		table.String("slug").Length(100).Unique()
		table.String("description").Nullable()
		table.String("status").Length(20).Default("active").Index()
		table.Integer("sort").Default(0)
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_menus", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("parent_id").Nullable().References("admin_menus").NullOnDelete()
		table.String("type").Length(20).Default("menu")
		table.String("title").Length(100)
		table.String("icon").Length(64).Nullable()
		table.String("path").Nullable()
		table.String("permission").Length(120).Nullable().Index()
		table.Integer("sort").Default(0)
		table.Boolean("visible").Default(true)
		table.String("status").Length(20).Default("active").Index()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_role_user", func(table *schema.Blueprint) {
		table.ForeignID("admin_user_id").Constrained().CascadeOnDelete()
		table.ForeignID("admin_role_id").Constrained().CascadeOnDelete()
		table.Unique("admin_user_id", "admin_role_id")
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_menu_role", func(table *schema.Blueprint) {
		table.ForeignID("admin_role_id").Constrained().CascadeOnDelete()
		table.ForeignID("admin_menu_id").Constrained().CascadeOnDelete()
		table.Unique("admin_role_id", "admin_menu_id")
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "admin_sessions", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("admin_user_id").Constrained().CascadeOnDelete()
		table.String("token_hash").Length(64).Unique()
		table.String("device_name").Length(120).Default("Unknown Device")
		table.String("ip_address").Length(64).Nullable()
		table.Text("user_agent").Nullable()
		table.Timestamp("last_active_at")
		table.Timestamp("expires_at").Index()
		table.Timestamps()
	})
}
