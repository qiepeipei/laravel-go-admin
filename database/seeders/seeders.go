package seeders

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"

	"app/models"
)

var All = []laravel.Seeder{
	{Name: "admin", Run: seedAdmin, WithoutEvents: true},
	{Name: "users", Run: seedUsers, WithoutEvents: true},
}

func seedUsers(ctx context.Context) error {
	password, err := hash.Make(ctx, "password")
	if err != nil {
		return err
	}

	_, _, err = model.FirstOrCreate[models.User](ctx,
		db.Values{"email": "test@example.com"},
		db.Values{
			"name":     "Test User",
			"password": password,
		},
	)
	return err
}
