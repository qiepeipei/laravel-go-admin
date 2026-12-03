package models

import (
	"context"
	"time"

	"go.laravel.com/db"
)

const SuperAdminRoleSlug = "super-admin"

type AdminRole struct {
	ID          int64       `json:"id"`
	Name        string      `json:"name"`
	Slug        string      `json:"slug"`
	Description *string     `json:"description"`
	Status      AdminStatus `json:"status" db:",default"`
	Sort        int         `json:"sort" db:",default"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`

	Users []AdminUser `json:"users,omitzero" model:"belongs_to_many,table=admin_role_user,parent_column=admin_role_id,related_column=admin_user_id"`
	Menus []AdminMenu `json:"menus,omitzero" model:"belongs_to_many,table=admin_menu_role,parent_column=admin_role_id,related_column=admin_menu_id"`
}

func (r *AdminRole) Updating(_ context.Context, values db.Values) error {
	if r.Slug != SuperAdminRoleSlug {
		return nil
	}
	if slug, ok := values["slug"].(string); ok && slug != SuperAdminRoleSlug {
		return ProtectedRecordError{Message: "内置超级管理员角色标识不可修改。"}
	}
	if status, ok := values["status"]; ok {
		switch s := status.(type) {
		case AdminStatus:
			if s != AdminStatusActive {
				return ProtectedRecordError{Message: "内置超级管理员角色不可禁用。"}
			}
		case string:
			if s != string(AdminStatusActive) {
				return ProtectedRecordError{Message: "内置超级管理员角色不可禁用。"}
			}
		}
	}
	return nil
}

func (r *AdminRole) Deleting(_ context.Context) error {
	if r.Slug == SuperAdminRoleSlug {
		return ProtectedRecordError{Message: "内置超级管理员角色不可删除。"}
	}
	return nil
}
