package factories

import (
	"fmt"
	"strings"

	"go.laravel.com/factory"

	"app/models"
)

var AdminUser = factory.New(func(fake *factory.Faker) models.AdminUser {
	email := fake.Unique().Email()
	username, _, _ := strings.Cut(email, "@")
	return models.AdminUser{
		Username: strings.ToLower(username),
		Name:     fake.Name(),
		Email:    strings.ToLower(email),
		Password: fake.Password(),
		Status:   models.AdminStatusActive,
	}
})

func DisabledAdmin(_ *factory.Faker, u *models.AdminUser) {
	u.Status = models.AdminStatusDisabled
}

var AdminRole = factory.New(func(fake *factory.Faker) models.AdminRole {
	word := strings.ToLower(fake.Unique().Word())
	return models.AdminRole{
		Name:   "角色-" + word,
		Slug:   fmt.Sprintf("role-%s", word),
		Status: models.AdminStatusActive,
		Sort:   10,
	}
})

var AdminMenu = factory.New(func(fake *factory.Faker) models.AdminMenu {
	word := strings.ToLower(fake.Unique().Word())
	path := "/admin/" + word
	perm := "admin." + word + ".view"
	return models.AdminMenu{
		Type:       models.MenuTypeMenu,
		Title:      "菜单-" + word,
		Path:       &path,
		Permission: &perm,
		Sort:       10,
		Visible:    true,
		Status:     models.AdminStatusActive,
	}
})
