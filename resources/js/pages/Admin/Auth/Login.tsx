import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, KeyRound, Languages, Moon, Shield, Sun } from 'lucide-react';
import type { FormEvent } from 'react';

import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    FieldError,
    Input,
    Label,
} from '@/components/ui/primitives';
import { useAdmin, useTheme } from '@/hooks/use-admin';
import { useI18n } from '@/lib/i18n';

export default function Login({ siteName }: { siteName?: string }) {
    const { appName } = useAdmin();
    const { theme, toggleTheme } = useTheme();
    const { locale, toggleLocale, t } = useI18n();

    const displaySiteName = siteName || appName;

    const { data, setData, post, processing, errors } = useForm({
        username: 'admin',
        password: 'password',
        remember: true,
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/admin/login');
    };

    const fillDemo = (username: string) => {
        setData((prev) => ({
            ...prev,
            username,
            password: 'password',
        }));
    };

    return (
        <>
            <Head title={t('管理员登录', 'Admin Sign In')} />
            <div className="relative flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
                <div className="absolute top-5 right-5 left-5 flex items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                        <ArrowLeft className="size-3.5" />
                        {t('返回站点首页', 'Back to Home')}
                    </Link>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleLocale}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-600 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                            <Languages className="size-3.5" />
                            <span>{locale === 'zh' ? 'EN' : '中文'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                            title={t('切换深浅色主题', 'Toggle theme')}
                        >
                            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        </button>
                    </div>
                </div>

                <div className="w-full max-w-sm space-y-6">
                    <div className="flex flex-col items-center text-center">
                        <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-zinc-900 text-zinc-50 shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
                            <Shield className="size-5" />
                        </div>
                        <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                            {displaySiteName}
                        </h1>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                            {t(
                                '物理隔离后台认证 · 多端会话实时管控',
                                'Isolated Admin Guard · Multi-Device Session Control',
                            )}
                        </p>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>{t('登录管理控制台', 'Sign in to Admin Console')}</CardTitle>
                            <CardDescription>
                                {t(
                                    '支持使用管理员账号 (username) 或绑定邮箱登录',
                                    'Enter your admin username or email address',
                                )}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="username">{t('管理员账号 / 邮箱', 'Username or Email')}</Label>
                                    <Input
                                        id="username"
                                        type="text"
                                        autoComplete="username"
                                        placeholder="admin"
                                        value={data.username}
                                        onChange={(e) => setData('username', e.target.value)}
                                    />
                                    <FieldError message={errors.username} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="password">{t('登录密码', 'Password')}</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="••••••••"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                    />
                                    <FieldError message={errors.password} />
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                                        <input
                                            type="checkbox"
                                            checked={data.remember}
                                            onChange={(e) => setData('remember', e.target.checked)}
                                            className="size-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                                        />
                                        {t('30 天内保持登录', 'Remember me for 30 days')}
                                    </label>
                                </div>

                                <Button type="submit" disabled={processing} className="w-full">
                                    <KeyRound className="size-4" />
                                    {processing ? t('正在安全验证...', 'Signing in...') : t('登 录', 'Sign In')}
                                </Button>
                            </form>

                            <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                                <p className="mb-2 text-[11px] text-zinc-400 dark:text-zinc-500">
                                    {t(
                                        '快速填充内置演示账号（默认密码均为 password）：',
                                        'Quick-fill seeded demo accounts (password: password):',
                                    )}
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fillDemo('admin')}
                                        className="text-xs"
                                    >
                                        {t('超管: admin', 'Super: admin')}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fillDemo('operator')}
                                        className="text-xs"
                                    >
                                        {t('运营: operator', 'Operator: operator')}
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}
