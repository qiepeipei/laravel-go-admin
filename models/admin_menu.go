package models

import (
	"cmp"
	"slices"
	"time"
)

type MenuType string

const (
	MenuTypeDirectory MenuType = "directory"
	MenuTypeMenu      MenuType = "menu"
	MenuTypeButton    MenuType = "button"
)

type AdminMenu struct {
	ID         int64       `json:"id"`
	ParentID   *int64      `json:"parent_id"`
	Type       MenuType    `json:"type" db:",default"`
	Title      string      `json:"title"`
	TitleEn    *string     `json:"title_en"`
	Icon       *string     `json:"icon"`
	Path       *string     `json:"path"`
	Permission *string     `json:"permission"`
	Sort       int         `json:"sort" db:",default"`
	Visible    bool        `json:"visible"`
	Status     AdminStatus `json:"status" db:",default"`
	CreatedAt  time.Time   `json:"created_at"`
	UpdatedAt  time.Time   `json:"updated_at"`

	Roles []AdminRole `json:"roles,omitzero" model:"belongs_to_many,table=admin_menu_role,parent_column=admin_menu_id,related_column=admin_role_id"`
}

type AdminMenuNode struct {
	ID         int64           `json:"id"`
	ParentID   *int64          `json:"parent_id"`
	Type       MenuType        `json:"type"`
	Title      string          `json:"title"`
	TitleEn    *string         `json:"title_en"`
	Icon       *string         `json:"icon"`
	Path       *string         `json:"path"`
	Permission *string         `json:"permission"`
	Sort       int             `json:"sort"`
	Visible    bool            `json:"visible"`
	Status     AdminStatus     `json:"status"`
	Children   []AdminMenuNode `json:"children"`
}

// BuildMenuTree converts a flat list of menus into a sorted hierarchical tree.
func BuildMenuTree(items []AdminMenu, sidebarOnly bool) []AdminMenuNode {
	filtered := make([]AdminMenu, 0, len(items))
	for _, item := range items {
		if sidebarOnly {
			if item.Status != AdminStatusActive || !item.Visible || item.Type == MenuTypeButton {
				continue
			}
		}
		filtered = append(filtered, item)
	}

	slices.SortFunc(filtered, func(a, b AdminMenu) int {
		if c := cmp.Compare(a.Sort, b.Sort); c != 0 {
			return c
		}
		return cmp.Compare(a.ID, b.ID)
	})

	byParent := make(map[int64][]AdminMenu)
	validIDs := make(map[int64]bool, len(filtered))
	for _, item := range filtered {
		validIDs[item.ID] = true
	}

	var roots []AdminMenu
	for _, item := range filtered {
		if item.ParentID == nil || !validIDs[*item.ParentID] {
			roots = append(roots, item)
		} else {
			byParent[*item.ParentID] = append(byParent[*item.ParentID], item)
		}
	}

	var build func(list []AdminMenu) []AdminMenuNode
	build = func(list []AdminMenu) []AdminMenuNode {
		nodes := make([]AdminMenuNode, 0, len(list))
		for _, m := range list {
			children := build(byParent[m.ID])
			if sidebarOnly && m.Type == MenuTypeDirectory && len(children) == 0 && (m.Path == nil || *m.Path == "") {
				continue
			}
			nodes = append(nodes, AdminMenuNode{
				ID:         m.ID,
				ParentID:   m.ParentID,
				Type:       m.Type,
				Title:      m.Title,
				TitleEn:    m.TitleEn,
				Icon:       m.Icon,
				Path:       m.Path,
				Permission: m.Permission,
				Sort:       m.Sort,
				Visible:    m.Visible,
				Status:     m.Status,
				Children:   children,
			})
		}
		return nodes
	}

	return build(roots)
}
