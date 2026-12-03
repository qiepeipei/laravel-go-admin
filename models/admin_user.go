package models

import (
	"context"
	"net/http"
	"time"

	"go.laravel.com/db"
)

type AdminStatus string

const (
	AdminStatusActive   AdminStatus = "active"
	AdminStatusDisabled AdminStatus = "disabled"
)

type ProtectedRecordError struct {
	Message string
}

func (e ProtectedRecordError) Error() string   { return e.Message }
func (e ProtectedRecordError) StatusCode() int { return http.StatusForbidden }

type AdminUser struct {
	ID            int64       `json:"id"`
	Username      string      `json:"username"`
	Name          string      `json:"name"`
	Email         string      `json:"email"`
	Avatar        *string     `json:"avatar"`
	Password      string      `json:"-"`
	RememberToken *string     `json:"-"`
	Status        AdminStatus `json:"status" db:",default"`
	LastLoginAt   *time.Time  `json:"last_login_at"`
	LastLoginIP   *string     `json:"last_login_ip"`
	CreatedAt     time.Time   `json:"created_at"`
	UpdatedAt     time.Time   `json:"updated_at"`

	Roles    []AdminRole    `json:"roles,omitzero" model:"belongs_to_many,table=admin_role_user,parent_column=admin_user_id,related_column=admin_role_id"`
	Sessions []AdminSession `json:"sessions,omitzero" model:"has_many,foreign_key=admin_user_id"`
}

func (u *AdminUser) IsSuperAdmin() bool {
	if u.ID == 1 {
		return true
	}
	for _, r := range u.Roles {
		if r.Slug == SuperAdminRoleSlug && r.Status == AdminStatusActive {
			return true
		}
	}
	return false
}

func (u *AdminUser) Updating(_ context.Context, values db.Values) error {
	if u.ID != 1 {
		return nil
	}
	if status, ok := values["status"]; ok {
		switch s := status.(type) {
		case AdminStatus:
			if s != AdminStatusActive {
				return ProtectedRecordError{Message: "初始超级管理员账号不可被禁用。"}
			}
		case string:
			if s != string(AdminStatusActive) {
				return ProtectedRecordError{Message: "初始超级管理员账号不可被禁用。"}
			}
		}
	}
	return nil
}

func (u *AdminUser) Deleting(_ context.Context) error {
	if u.ID == 1 {
		return ProtectedRecordError{Message: "初始超级管理员账号不可被删除。"}
	}
	return nil
}
