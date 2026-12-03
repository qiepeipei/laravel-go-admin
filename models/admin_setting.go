package models

import (
	"context"
	"time"
)

type SettingType string

const (
	SettingTypeText     SettingType = "text"
	SettingTypeTextarea SettingType = "textarea"
	SettingTypeNumber   SettingType = "number"
	SettingTypeBoolean  SettingType = "boolean"
	SettingTypeSecret   SettingType = "secret"
)

type AdminSetting struct {
	ID          int64       `json:"id"`
	GroupKey    string      `json:"group_key"`
	Key         string      `json:"key"`
	Label       string      `json:"label"`
	LabelEn     *string     `json:"label_en"`
	Type        SettingType `json:"type" db:",default"`
	Value       *string     `json:"value"`
	IsEncrypted bool        `json:"is_encrypted" db:",default"`
	IsBuiltin   bool        `json:"is_builtin" db:",default"`
	Sort        int         `json:"sort" db:",default"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`
}

func (s *AdminSetting) Deleting(_ context.Context) error {
	if s.IsBuiltin {
		return ProtectedRecordError{Message: "系统内置配置项不可删除。"}
	}
	return nil
}
