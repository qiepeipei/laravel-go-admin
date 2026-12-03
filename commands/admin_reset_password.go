package commands

import (
	"context"
	"errors"
	"flag"
	"strings"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"

	"app/adminauth"
	"app/models"
)

// ResetAdminPassword resets an AdminUser's password from the terminal and revokes active sessions.
type ResetAdminPassword struct {
	username string
	password string
}

func (*ResetAdminPassword) Name() string { return "admin:reset-password" }
func (*ResetAdminPassword) Description() string {
	return "Reset an admin user's password and revoke all active sessions"
}

func (cmd *ResetAdminPassword) Flags(flags *flag.FlagSet) {
	flags.StringVar(&cmd.username, "username", "", "Admin username or email address")
	flags.StringVar(&cmd.password, "password", "", "New password (min 8 characters)")
}

func (cmd *ResetAdminPassword) Run(ctx context.Context, c *console.Console) error {
	identifier := strings.ToLower(strings.TrimSpace(cmd.username))
	if identifier == "" {
		ans, err := c.Ask(ctx, "请输入管理员账号 (username) 或邮箱", console.Default("admin"), console.Required())
		if err != nil {
			return err
		}
		identifier = strings.ToLower(strings.TrimSpace(ans))
	}

	admin, err := model.Query[models.AdminUser]().
		WhereGroup(func(q *model.Builder[models.AdminUser]) *model.Builder[models.AdminUser] {
			return q.WhereEq("username", identifier).OrWhereEq("email", identifier)
		}).
		First(ctx)
	if err != nil {
		if db.IsNotFound(err) {
			c.Errorf("未找到管理员账号：%s", identifier)
			return console.Exit(1)
		}
		return err
	}

	plain := cmd.password
	if plain == "" {
		ans, err := c.Secret(ctx, "请输入新密码（至少 8 位）",
			console.Required(),
			console.Validate(func(s string) error {
				if len(s) < 8 {
					return errors.New("密码长度不能少于 8 位")
				}
				if len(s) > 72 {
					return errors.New("密码字节长度不能超过 72 字节")
				}
				return nil
			}),
		)
		if err != nil {
			return err
		}
		plain = ans
	} else if len(plain) < 8 || len(plain) > 72 {
		return errors.New("密码长度需在 8 到 72 字节之间")
	}

	hashed, err := hash.Make(ctx, plain)
	if err != nil {
		return err
	}

	if err := model.Update(ctx, &admin, db.Values{"password": hashed}); err != nil {
		return err
	}
	if err := adminauth.ForceLogoutAll(ctx, &admin); err != nil {
		return err
	}

	c.Successf("管理员 [%s] 密码已重置，并已强制下线所有历史会话。", admin.Username)
	return nil
}
