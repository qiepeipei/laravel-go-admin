package models

import "time"

type AdminDictType struct {
	ID          int64       `json:"id"`
	Name        string      `json:"name"`
	NameEn      *string     `json:"name_en"`
	Code        string      `json:"code"`
	Description *string     `json:"description"`
	Status      AdminStatus `json:"status" db:",default"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`

	Items []AdminDictItem `json:"items,omitzero" model:"has_many,foreign_key=dict_type_id"`
}

type AdminDictItem struct {
	ID         int64       `json:"id"`
	DictTypeID int64       `json:"dict_type_id"`
	Label      string      `json:"label"`
	LabelEn    *string     `json:"label_en"`
	Value      string      `json:"value"`
	Color      string      `json:"color" db:",default"`
	Sort       int         `json:"sort" db:",default"`
	Status     AdminStatus `json:"status" db:",default"`
	CreatedAt  time.Time   `json:"created_at"`
	UpdatedAt  time.Time   `json:"updated_at"`

	DictType *AdminDictType `json:"dict_type,omitzero" model:"belongs_to,foreign_key=dict_type_id"`
}
