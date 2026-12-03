package settings

import (
	"context"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/crypt"
	"go.laravel.com/model"

	"app/models"
)

const (
	CacheKeyAll       = "admin:settings:all"
	CacheKeyEncrypted = "admin:settings:encrypted_keys"
)

// All returns all key-value settings cached via cache.Remember, decrypting encrypted secrets transparently.
func All(ctx context.Context) (map[string]string, error) {
	return cache.Remember(
		ctx,
		CacheKeyAll,
		30*time.Minute,
		func(ctx context.Context) (map[string]string, error) {
			rows, err := model.Query[models.AdminSetting]().Get(ctx)
			if err != nil {
				return nil, err
			}
			out := make(map[string]string, len(rows))
			for _, row := range rows {
				if row.Value == nil || *row.Value == "" {
					out[row.Key] = ""
					continue
				}
				if row.IsEncrypted {
					plain, err := crypt.DecryptString(ctx, *row.Value)
					if err == nil {
						out[row.Key] = plain
					}
					continue
				}
				out[row.Key] = *row.Value
			}
			return out, nil
		},
	)
}

// EncryptedKeys returns the set of setting keys marked is_encrypted so audit logs can redact them regardless of key name.
func EncryptedKeys(ctx context.Context) map[string]bool {
	keys, err := cache.Remember(
		ctx,
		CacheKeyEncrypted,
		30*time.Minute,
		func(ctx context.Context) (map[string]bool, error) {
			rows, err := model.Query[models.AdminSetting]().WhereEq("is_encrypted", true).Get(ctx)
			if err != nil {
				return nil, err
			}
			out := make(map[string]bool, len(rows))
			for _, row := range rows {
				out[strings.ToLower(row.Key)] = true
			}
			return out, nil
		},
	)
	if err != nil {
		return nil
	}
	return keys
}

func Invalidate(ctx context.Context) {
	_ = cache.Forget(ctx, CacheKeyAll)
	_ = cache.Forget(ctx, CacheKeyEncrypted)
}

func String(ctx context.Context, key, fallback string) string {
	m, err := All(ctx)
	if err != nil {
		return fallback
	}
	if v, ok := m[key]; ok && strings.TrimSpace(v) != "" {
		return v
	}
	return fallback
}

func Int(ctx context.Context, key string, fallback int) int {
	raw := String(ctx, key, "")
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil {
		return fallback
	}
	return n
}

func Bool(ctx context.Context, key string, fallback bool) bool {
	raw := strings.ToLower(strings.TrimSpace(String(ctx, key, "")))
	switch raw {
	case "true", "1", "yes", "on":
		return true
	case "false", "0", "no", "off":
		return false
	default:
		return fallback
	}
}
