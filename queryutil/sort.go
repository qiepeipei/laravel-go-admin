package queryutil

import (
	"slices"
	"strings"
)

// ResolveSort validates a user-supplied sort column against an allow-list so model.Query never panics on unknown columns.
func ResolveSort(field, direction string, allowed []string, defaultField string, defaultDesc bool) (string, bool) {
	col := strings.TrimSpace(field)
	if col == "" || !slices.Contains(allowed, col) {
		return defaultField, defaultDesc
	}
	dir := strings.ToLower(strings.TrimSpace(direction))
	switch dir {
	case "asc":
		return col, false
	case "desc":
		return col, true
	default:
		return col, defaultDesc
	}
}

func ClampPerPage(perPage, defaultSize, maxSize int) int {
	if perPage <= 0 {
		return defaultSize
	}
	if perPage > maxSize {
		return maxSize
	}
	return perPage
}
