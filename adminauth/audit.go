package adminauth

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/settings"
)

func RecordLoginLog(r *web.Request, adminUserID *int64, username string, status models.LoginLogStatus, reason string) {
	ip := r.IP()
	ua := r.UserAgent()
	var reasonPtr *string
	if reason != "" {
		reasonPtr = &reason
	}
	entry := models.AdminLoginLog{
		AdminUserID: adminUserID,
		Username:    strings.ToLower(strings.TrimSpace(username)),
		Status:      status,
		Reason:      reasonPtr,
		IPAddress:   &ip,
		DeviceName:  models.SummarizeUserAgent(ua),
		UserAgent:   &ua,
	}
	_ = model.Create(r, &entry)
}

// AuditLogger automatically records mutating admin operations with redacted request payloads.
type AuditLogger struct{}

func (AuditLogger) Handle(r *web.Request, next web.Next) *web.Response {
	if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions {
		return next(r)
	}

	adminBefore := Current(r)
	start := time.Now()
	res := next(r)
	durationMs := time.Since(start).Milliseconds()

	admin := Current(r)
	if admin == nil {
		admin = adminBefore
	}

	var adminID *int64
	username := "guest"
	if admin != nil {
		id := admin.ID
		adminID = &id
		username = admin.Username
	}

	routeName := r.Route().Name
	if routeName == "" {
		routeName = r.Method + " " + r.URL.Path
	}

	module := inferModule(routeName, r.URL.Path)
	payload := extractRedactedPayload(r)

	ip := r.IP()
	ua := r.UserAgent()
	statusCode := res.Status
	if statusCode == 0 {
		statusCode = http.StatusOK
	}

	entry := models.AdminAuditLog{
		AdminUserID:    adminID,
		Username:       username,
		Module:         module,
		Action:         routeName,
		Method:         r.Method,
		Path:           r.URL.RequestURI(),
		IPAddress:      &ip,
		UserAgent:      &ua,
		StatusCode:     statusCode,
		DurationMs:     durationMs,
		RequestPayload: payload,
	}
	_ = model.Create(r, &entry)

	return res
}

func inferModule(routeName, path string) string {
	trimmed := strings.TrimPrefix(routeName, "admin.")
	if module, _, ok := strings.Cut(trimmed, "."); ok && module != "" && !strings.Contains(module, " ") {
		return module
	}
	parts := strings.Split(strings.Trim(path, "/"), "/")
	if len(parts) >= 2 && parts[0] == "admin" {
		return parts[1]
	}
	return "system"
}

func extractRedactedPayload(r *web.Request) *string {
	ct := strings.ToLower(r.Header.Get("Content-Type"))
	if strings.HasPrefix(ct, "multipart/form-data") {
		note := `{"_multipart":"file_upload_omitted"}`
		return &note
	}

	var raw map[string]any
	if err := r.BindInto(&raw); err != nil || len(raw) == 0 {
		return nil
	}

	encKeys := settings.EncryptedKeys(r)
	// When creating a new secret setting, redact its initial "value" field as well.
	isCreatingSecret := false
	if typVal, ok := raw["type"].(string); ok && strings.EqualFold(typVal, string(models.SettingTypeSecret)) {
		isCreatingSecret = true
	}

	sanitized := redactMap(raw, encKeys, isCreatingSecret)
	encoded, err := json.Marshal(sanitized)
	if err != nil {
		return nil
	}
	str := string(encoded)
	if utf8.RuneCountInString(str) > 4096 {
		runes := []rune(str)
		str = string(runes[:4096]) + "...(truncated)"
	}
	return &str
}

func isSensitiveKey(k string, encryptedKeys map[string]bool, isCreatingSecret bool) bool {
	lower := strings.ToLower(k)
	if isCreatingSecret && lower == "value" {
		return true
	}
	if encryptedKeys != nil && encryptedKeys[lower] {
		return true
	}
	return strings.Contains(lower, "password") ||
		strings.Contains(lower, "secret") ||
		strings.Contains(lower, "token") ||
		strings.Contains(lower, "api_key") ||
		strings.Contains(lower, "apikey") ||
		strings.Contains(lower, "private_key") ||
		strings.Contains(lower, "access_key") ||
		strings.Contains(lower, "credential")
}

func redactMap(in map[string]any, encryptedKeys map[string]bool, isCreatingSecret bool) map[string]any {
	out := make(map[string]any, len(in))
	for k, v := range in {
		if isSensitiveKey(k, encryptedKeys, isCreatingSecret) {
			out[k] = "[REDACTED]"
			continue
		}
		out[k] = redactAny(v, encryptedKeys)
	}
	return out
}

func redactAny(v any, encryptedKeys map[string]bool) any {
	switch typed := v.(type) {
	case map[string]any:
		return redactMap(typed, encryptedKeys, false)
	case []any:
		arr := make([]any, len(typed))
		for i, elem := range typed {
			arr[i] = redactAny(elem, encryptedKeys)
		}
		return arr
	default:
		return v
	}
}
