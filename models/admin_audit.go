package models

import "time"

type LoginLogStatus string

const (
	LoginStatusSuccess   LoginLogStatus = "success"
	LoginStatusFailed    LoginLogStatus = "failed"
	LoginStatusThrottled LoginLogStatus = "throttled"
)

type AdminLoginLog struct {
	ID          int64          `json:"id"`
	AdminUserID *int64         `json:"admin_user_id"`
	Username    string         `json:"username"`
	Status      LoginLogStatus `json:"status"`
	Reason      *string        `json:"reason"`
	IPAddress   *string        `json:"ip_address"`
	DeviceName  string         `json:"device_name" db:",default"`
	UserAgent   *string        `json:"user_agent"`
	CreatedAt   time.Time      `json:"created_at"`
	UpdatedAt   time.Time      `json:"updated_at"`

	AdminUser *AdminUser `json:"admin_user,omitzero" model:"belongs_to,foreign_key=admin_user_id"`
}

type AdminAuditLog struct {
	ID             int64     `json:"id"`
	AdminUserID    *int64    `json:"admin_user_id"`
	Username       string    `json:"username"`
	Module         string    `json:"module"`
	Action         string    `json:"action"`
	Method         string    `json:"method"`
	Path           string    `json:"path"`
	IPAddress      *string   `json:"ip_address"`
	UserAgent      *string   `json:"user_agent"`
	StatusCode     int       `json:"status_code" db:",default"`
	DurationMs     int64     `json:"duration_ms" db:",default"`
	RequestPayload *string   `json:"request_payload"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`

	AdminUser *AdminUser `json:"admin_user,omitzero" model:"belongs_to,foreign_key=admin_user_id"`
}
