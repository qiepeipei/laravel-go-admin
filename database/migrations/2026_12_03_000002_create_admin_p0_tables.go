package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAdminP0Tables(ctx context.Context) error {
	if err := schema.Alter(ctx, "admin_menus", func(table *schema.Blueprint) {
		table.String("title_en").Length(100).Nullable()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_login_logs", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("admin_user_id").Nullable().References("admin_users").NullOnDelete()
		table.String("username").Length(120).Index()
		table.String("status").Length(20).Index()
		table.String("reason").Nullable()
		table.String("ip_address").Length(64).Nullable()
		table.String("device_name").Length(120).Default("Unknown Device")
		table.Text("user_agent").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_audit_logs", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("admin_user_id").Nullable().References("admin_users").NullOnDelete()
		table.String("username").Length(120).Index()
		table.String("module").Length(64).Index()
		table.String("action").Length(120).Index()
		table.String("method").Length(16)
		table.String("path")
		table.String("ip_address").Length(64).Nullable()
		table.Text("user_agent").Nullable()
		table.Integer("status_code").Default(200)
		table.BigInteger("duration_ms").Default(0)
		table.Text("request_payload").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_settings", func(table *schema.Blueprint) {
		table.ID()
		table.String("group_key").Length(64).Index()
		table.String("key").Length(120).Unique()
		table.String("label").Length(120)
		table.String("label_en").Length(120).Nullable()
		table.String("type").Length(20).Default("text")
		table.Text("value").Nullable()
		table.Boolean("is_encrypted").Default(false)
		table.Boolean("is_builtin").Default(false)
		table.Integer("sort").Default(0)
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_dict_types", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Length(100)
		table.String("name_en").Length(100).Nullable()
		table.String("code").Length(100).Unique()
		table.String("description").Nullable()
		table.String("status").Length(20).Default("active").Index()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "admin_dict_items", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("dict_type_id").References("admin_dict_types").CascadeOnDelete()
		table.String("label").Length(100)
		table.String("label_en").Length(100).Nullable()
		table.String("value").Length(100)
		table.String("color").Length(32).Default("secondary")
		table.Integer("sort").Default(0)
		table.String("status").Length(20).Default("active")
		table.Timestamps()
		table.Unique("dict_type_id", "value")
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "admin_attachments", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("admin_user_id").Nullable().References("admin_users").NullOnDelete()
		table.String("disk").Length(32).Default("public")
		table.String("category").Length(64).Default("default").Index()
		table.String("original_name")
		table.String("path").Unique()
		table.String("mime_type").Length(120)
		table.String("extension").Length(24)
		table.BigInteger("size_bytes").Default(0)
		table.Timestamps()
	})
}
