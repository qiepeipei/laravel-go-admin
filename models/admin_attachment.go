package models

import (
	"strings"
	"time"
)

type AdminAttachment struct {
	ID           int64     `json:"id"`
	AdminUserID  *int64    `json:"admin_user_id"`
	Disk         string    `json:"disk" db:",default"`
	Category     string    `json:"category" db:",default"`
	OriginalName string    `json:"original_name"`
	Path         string    `json:"path"`
	MimeType     string    `json:"mime_type"`
	Extension    string    `json:"extension"`
	SizeBytes    int64     `json:"size_bytes" db:",default"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	AdminUser *AdminUser `json:"admin_user,omitzero" model:"belongs_to,foreign_key=admin_user_id"`
}

func (a *AdminAttachment) IsImage() bool {
	return strings.HasPrefix(strings.ToLower(a.MimeType), "image/")
}
