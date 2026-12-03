import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    KeyRound,
    Languages,
    Lock,
    MonitorCheck,
    Moon,
    ScrollText,
    Shield,
    Sun,
    UserCheck,
} from 'lucide-react';
import type { FormEvent } from 'react';

import { Button, FieldError, Input, Label, Switch } from '@/components/ui/primitives';
import { ACCENT_PRESETS, useAdmin, useTheme } from '@/hooks/use-admin';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export default function Login({ siteName, copyright }: { siteName?: string; copyright?: string }) {
    const { appName } = useAdmin();
    const { theme, toggleTheme, accent, setAccent } = useTheme();
    const { locale, toggleLocale, t } = useI18n();

    const displaySiteName = siteName || appName;
    const displayCopyright = copyright || '© 2026 Laravel Go Admin';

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

    const highlights = [
        {
            icon: Shield,
            title: t('前后台物理级会话隔离', 'Physically Isolated Admin Guard'),
            desc: t(
                '独立的 admin_users 与 admin_sessions 认证链路，杜绝前后台越权串号。',
                'Dedicated guard and session tables completely decoupled from foreground users.',
            ),
        },
        {
            icon: MonitorCheck,
            title: t('多端在线追踪与实时踢出', 'Multi-Device Session Control'),
            desc: t(
                '精确感知每一台登录终端 IP 与 UA，支持单设备吊销或改密全局下线。',
                'Track active devices in real time with instant single-session or global revocation.',
            ),
        },
        {
            icon: Lock,
            title: t('AES-256 动态加密配置', 'AES-256 Encrypted Settings'),
            desc: t(
                '敏感密钥在数据库层自动加密存储，配合内存缓存实现零重启热更新。',
                'Secrets encrypted at rest via Laravel Crypt with instant cache invalidation.',
            ),
        },
        {
            icon: ScrollText,
            title: t('全链路自动脱敏审计', 'Auto-Redacted Security Audit'),
            desc: t(
                '非侵入式记录后台所有写操作快照，密码与 Token 字段自动递归脱敏。',
                'Every mutating request is logged with automatic recursive secret redaction.',
            ),
        },
    ];

    return (
        <>
            <Head title={t('管理员登录', 'Admin Sign In')} />
            <div className="grid min-h-screen bg-white lg:grid-cols-12 dark:bg-zinc-950">
                {/* Left Brand Showcase Panel */}
                <div className="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
                    <div
                        className="pointer-events-none absolute -top-32 -left-24 size-112 rounded-full opacity-35 blur-3xl"
                        style={{ background: 'radial-gradient(circle, var(--brand-primary) 0%, transparent 70%)' }}
                    />
                    <div
                        className="pointer-events-none absolute right-0 -bottom-32 size-96 rounded-full opacity-25 blur-3xl"
                        style={{ background: 'radial-gradient(circle, var(--brand-chart-2) 0%, transparent 70%)' }}
                    />
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.07]"
                        style={{
                            backgroundImage:
                                'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
                            backgroundSize: '36px 36px',
                        }}
                    />

                    {/* Top Brand Header */}
                    <div className="relative flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 items-center justify-center rounded-xl bg-brand text-brand-fg shadow-lg">
                                <Shield className="size-5" />
                            </div>
                            <div>
                                <span className="text-base font-bold tracking-tight">{displaySiteName}</span>
                                <span className="ml-2 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                                    v0.2
                                </span>
                            </div>
                        </div>
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/12 hover:text-white"
                        >
                            <ArrowLeft className="size-3.5" />
                            {t('返回站点首页', 'Back to Home')}
                        </Link>
                    </div>

                    {/* Center Value Prop */}
                    <div className="relative my-auto max-w-xl space-y-8 py-12">
                        <div className="space-y-3">
                            <p className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-xs font-semibold text-white">
                                <CheckCircle2 className="size-3.5 text-emerald-400" />
                                {t('基于官方 Laravel for Go 构建', 'Powered by Official Laravel for Go')}
                            </p>
                            <h2 className="text-3xl leading-tight font-bold tracking-tight xl:text-4xl">
                                {t(
                                    '单文件二进制性能，现代全栈级开发体验。',
                                    'Single-binary Go speed with modern full-stack craft.',
                                )}
                            </h2>
                            <p className="text-sm leading-relaxed text-zinc-400">
                                {t(
                                    '融合 Go 高并发底座、Inertia v3 无缝同构协议与细粒度 RBAC 权限模型，开箱即享生产级安全治理能力。',
                                    'Combining Go concurrency, Inertia v3 seamless routing, and fine-grained RBAC governance out of the box.',
                                )}
                            </p>
                        </div>

                        <div className="grid gap-3.5 sm:grid-cols-2">
                            {highlights.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <div
                                        key={item.title}
                                        className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xs transition hover:border-white/20 hover:bg-white/[0.06]"
                                    >
                                        <div className="mb-2.5 inline-flex size-8 items-center justify-center rounded-lg bg-brand/25 text-white ring-1 ring-white/15">
                                            <Icon className="size-4" />
                                        </div>
                                        <h3 className="text-xs font-semibold text-zinc-100">{item.title}</h3>
                                        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{item.desc}</p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Footer Tech Stack */}
                    <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-zinc-400">
                        <span>{displayCopyright} · Go 1.27 + Inertia v3 + React 19</span>
                        <div className="flex items-center gap-1.5">
                            <span className="mr-1 text-[11px] text-zinc-500">{t('主题色:', 'Accent:')}</span>
                            {ACCENT_PRESETS.map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    onClick={() => setAccent(p.key)}
                                    title={p.labelEn}
                                    className={cn(
                                        'size-4 cursor-pointer rounded-full transition-transform',
                                        accent === p.key
                                            ? 'scale-125 ring-2 ring-white'
                                            : 'opacity-65 hover:opacity-100',
                                    )}
                                    style={{ backgroundColor: p.swatch }}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Login Form Panel */}
                <div className="relative flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-6 xl:col-span-5">
                    {/* Top Right Controls */}
                    <div className="absolute top-5 right-5 left-5 flex items-center justify-between lg:justify-end">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 lg:hidden dark:text-zinc-400 dark:hover:text-zinc-100"
                        >
                            <ArrowLeft className="size-3.5" />
                            {t('首页', 'Home')}
                        </Link>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={toggleLocale}
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:border-brand-border dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                            >
                                <Languages className="size-3.5 text-brand" />
                                <span>{locale === 'zh' ? 'EN' : '中文'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={toggleTheme}
                                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-600 shadow-2xs transition hover:border-brand-border dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                                title={t('切换深浅色主题', 'Toggle theme')}
                            >
                                {theme === 'dark' ? (
                                    <Sun className="size-4 text-amber-400" />
                                ) : (
                                    <Moon className="size-4" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="mx-auto w-full max-w-sm space-y-7">
                        <div className="space-y-2">
                            <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-md lg:hidden">
                                <Shield className="size-5" />
                            </div>
                            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                                {t('登录管理控制台', 'Sign in to Console')}
                            </h1>
                            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                {t(
                                    '请输入管理员用户名 (username) 或绑定邮箱以继续访问',
                                    'Enter your administrator username or email to continue',
                                )}
                            </p>
                        </div>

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
                                    className="h-10"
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
                                    className="h-10"
                                />
                                <FieldError message={errors.password} />
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center gap-2.5">
                                    <Switch
                                        id="remember-me"
                                        checked={data.remember}
                                        onCheckedChange={(checked) => setData('remember', checked)}
                                    />
                                    <label
                                        htmlFor="remember-me"
                                        className="cursor-pointer text-xs font-medium text-zinc-600 dark:text-zinc-400"
                                    >
                                        {t('30 天内保持安全登录', 'Keep me signed in for 30 days')}
                                    </label>
                                </div>
                            </div>

                            <Button type="submit" size="lg" disabled={processing} className="w-full">
                                <KeyRound className="size-4" />
                                <span>
                                    {processing ? t('正在安全验证...', 'Verifying...') : t('进入管理后台', 'Sign In')}
                                </span>
                                {!processing && <ArrowRight className="size-4 opacity-80" />}
                            </Button>
                        </form>

                        {/* Quick-fill Demo Role Cards */}
                        <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800/80 dark:bg-zinc-900/50">
                            <p className="mb-2.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                {t(
                                    '一键切换预置演示身份（默认密码均为 password）：',
                                    'Quick-fill seeded demo accounts (password: password):',
                                )}
                            </p>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => fillDemo('admin')}
                                    className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-left transition',
                                        data.username === 'admin'
                                            ? 'border-brand bg-brand-soft text-brand'
                                            : 'border-zinc-200/90 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
                                    )}
                                >
                                    <Shield className="size-4 shrink-0" />
                                    <div className="min-w-0">
                                        <div className="truncate text-xs font-semibold">admin</div>
                                        <div className="truncate text-[10px] opacity-75">
                                            {t('超级管理员', 'Super Admin')}
                                        </div>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fillDemo('operator')}
                                    className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-left transition',
                                        data.username === 'operator'
                                            ? 'border-brand bg-brand-soft text-brand'
                                            : 'border-zinc-200/90 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
                                    )}
                                >
                                    <UserCheck className="size-4 shrink-0" />
                                    <div className="min-w-0">
                                        <div className="truncate text-xs font-semibold">operator</div>
                                        <div className="truncate text-[10px] opacity-75">
                                            {t('受限运营角色', 'Operator')}
                                        </div>
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
