package models

import (
	"strings"
	"time"
)

type AdminSession struct {
	ID           int64     `json:"id"`
	AdminUserID  int64     `json:"admin_user_id"`
	TokenHash    string    `json:"-"`
	DeviceName   string    `json:"device_name" db:",default"`
	IPAddress    *string   `json:"ip_address"`
	UserAgent    *string   `json:"user_agent"`
	LastActiveAt time.Time `json:"last_active_at"`
	ExpiresAt    time.Time `json:"expires_at"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	AdminUser *AdminUser `json:"admin_user,omitzero" model:"belongs_to,foreign_key=admin_user_id"`
}

func SummarizeUserAgent(ua string) string {
	if ua == "" {
		return "未知设备"
	}
	lower := strings.ToLower(ua)

	browser := "Browser"
	switch {
	case strings.Contains(lower, "edg/"):
		browser = "Edge"
	case strings.Contains(lower, "chrome/") && !strings.Contains(lower, "edg/"):
		browser = "Chrome"
	case strings.Contains(lower, "firefox/"):
		browser = "Firefox"
	case strings.Contains(lower, "safari/") && !strings.Contains(lower, "chrome/"):
		browser = "Safari"
	case strings.Contains(lower, "curl/"):
		browser = "cURL"
	}

	osName := "Unknown OS"
	switch {
	case strings.Contains(lower, "windows"):
		osName = "Windows"
	case strings.Contains(lower, "iphone") || strings.Contains(lower, "ipad"):
		osName = "iOS"
	case strings.Contains(lower, "mac os x") || strings.Contains(lower, "macintosh"):
		osName = "macOS"
	case strings.Contains(lower, "android"):
		osName = "Android"
	case strings.Contains(lower, "linux"):
		osName = "Linux"
	}

	return browser + " · " + osName
}
