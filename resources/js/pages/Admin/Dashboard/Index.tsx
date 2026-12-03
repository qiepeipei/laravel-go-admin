import { Link } from '@inertiajs/react';
import {
    Activity,
    ArrowUpRight,
    Cpu,
    Database,
    FolderTree,
    Image,
    KeyRound,
    Laptop,
    MonitorCheck,
    ScrollText,
    Settings,
    ShieldCheck,
    Sparkles,
    Users,
} from 'lucide-react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

import {
    Badge,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    EmptyState,
} from '@/components/ui/primitives';
import { Can, useAdmin, useTheme } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { cn, formatDateTime } from '@/lib/utils';

interface OnlineSessionItem {
    id: number;
    admin_name: string;
    username: string;
    device_name: string;
    ip_address: string;
    last_active_at: string;
    is_current: boolean;
}

interface DailyTrendPoint {
    date: string;
    logins: number;
    operations: number;
}

interface RecentAuditItem {
    id: number;
    username: string;
    module: string;
    method: string;
    path: string;
    status_code: number;
    duration_ms: number;
    created_at: string;
}

interface DashboardProps {
    stats: {
        total_admins: number;
        active_admins: number;
        total_roles: number;
        total_menus: number;
        online_sessions: number;
        total_media: number;
        total_audit_logs: number;
        dir_count: number;
        page_menu_count: number;
        button_perm_count: number;
        dict_count: number;
        setting_count: number;
    };
    trendSeries: DailyTrendPoint[];
    recentAudits: RecentAuditItem[];
    recentSessions: OnlineSessionItem[];
    systemInfo: {
        laravel_version: string;
        go_version: string;
        database_driver: string;
        os_arch: string;
    };
}

export default function DashboardIndex({
    stats,
    trendSeries,
    recentAudits,
    recentSessions,
    systemInfo,
}: DashboardProps) {
    const { user } = useAdmin();
    const { theme } = useTheme();
    const { t } = useI18n();

    const isDark = theme === 'dark';
    const gridStroke = isDark ? 'rgba(63, 63, 70, 0.45)' : 'rgba(228, 228, 231, 0.8)';
    const axisTickColor = isDark ? '#a1a1aa' : '#71717a';

    const statCards = [
        {
            title: t('后台管理员', 'Admin Accounts'),
            value: stats.total_admins,
            badge: t(`${stats.active_admins} 启用中`, `${stats.active_admins} Active`),
            sub: t('物理隔离认证卫士保护', 'Physically isolated guard'),
            icon: Users,
            iconTone: 'bg-indigo-500/12 text-indigo-600 ring-indigo-500/20 dark:bg-indigo-500/20 dark:text-indigo-300',
            glow: 'from-indigo-500/10 via-transparent to-transparent',
            href: '/admin/users',
            perm: 'admin.users.view',
        },
        {
            title: t('RBAC 角色与权限节点', 'Roles & RBAC Nodes'),
            value: stats.total_menus,
            badge: t(`${stats.total_roles} 角色组`, `${stats.total_roles} Roles`),
            sub: t(
                `含 ${stats.page_menu_count} 页面菜单 · ${stats.button_perm_count} 按钮码`,
                `${stats.page_menu_count} menus · ${stats.button_perm_count} actions`,
            ),
            icon: KeyRound,
            iconTone: 'bg-violet-500/12 text-violet-600 ring-violet-500/20 dark:bg-violet-500/20 dark:text-violet-300',
            glow: 'from-violet-500/10 via-transparent to-transparent',
            href: '/admin/roles',
            perm: 'admin.roles.view',
        },
        {
            title: t('安全审计与媒体资产', 'Audits & Media Assets'),
            value: stats.total_audit_logs,
            badge: t(`${stats.total_media} 媒体文件`, `${stats.total_media} Media`),
            sub: t('敏感字段自动 AES / 脱敏归档', 'Auto-redacted write trail'),
            icon: stats.total_audit_logs > 0 ? ScrollText : Image,
            iconTone:
                'bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-300',
            glow: 'from-emerald-500/10 via-transparent to-transparent',
            href: '/admin/audit-logs',
            perm: 'admin.audits.view',
        },
        {
            title: t('实时在线终端', 'Online Devices'),
            value: stats.online_sessions,
            badge: t('实时在线', 'Live'),
            sub: t('支持多设备追踪与单点强制踢出', 'Multi-device session revocation'),
            icon: MonitorCheck,
            iconTone: 'bg-cyan-500/12 text-cyan-600 ring-cyan-500/20 dark:bg-cyan-500/20 dark:text-cyan-300',
            glow: 'from-cyan-500/10 via-transparent to-transparent',
            href: '/admin/profile',
            perm: '',
        },
    ];

    const compositionData = [
        { name: t('页面菜单', 'Menus'), count: stats.page_menu_count, color: 'var(--brand-primary)' },
        { name: t('按钮权限', 'Buttons'), count: stats.button_perm_count, color: '#8b5cf6' },
        { name: t('字典枚举', 'Dict Items'), count: stats.dict_count, color: '#06b6d4' },
        { name: t('系统参数', 'Settings'), count: stats.setting_count, color: '#10b981' },
        { name: t('角色分组', 'Roles'), count: stats.total_roles, color: '#f59e0b' },
    ];

    const methodVariant = (m: string) => {
        switch (m.toUpperCase()) {
            case 'POST':
                return 'success' as const;
            case 'PUT':
            case 'PATCH':
                return 'warning' as const;
            case 'DELETE':
                return 'destructive' as const;
            default:
                return 'secondary' as const;
        }
    };

    return (
        <AdminLayout title={t('工作台概览', 'Dashboard Overview')} breadcrumbs={[{ label: t('工作台', 'Dashboard') }]}>
            {/* Ambient Mesh Hero Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 p-6 text-white shadow-lg dark:border-zinc-800">
                <div
                    className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full opacity-35 blur-3xl"
                    style={{ background: 'radial-gradient(circle, var(--brand-primary) 0%, transparent 70%)' }}
                />
                <div
                    className="pointer-events-none absolute -bottom-24 left-1/4 size-64 rounded-full opacity-20 blur-3xl"
                    style={{ background: 'radial-gradient(circle, var(--brand-chart-2) 0%, transparent 70%)' }}
                />

                <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur-xs">
                            <Sparkles className="size-3 text-amber-300" />
                            <span>Laravel Go v{systemInfo.laravel_version}</span>
                            <span className="opacity-40">·</span>
                            <span>{systemInfo.database_driver}</span>
                        </div>
                        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                            {t(
                                `欢迎回来，${user?.name}（@${user?.username}）`,
                                `Welcome back, ${user?.name} (@${user?.username})`,
                            )}
                        </h2>
                        <p className="max-w-2xl text-xs leading-relaxed text-zinc-300/90 sm:text-sm">
                            {t(
                                '前后台会话已物理隔离，AES-256 动态配置、附件媒体中心与全链路脱敏审计正在实时运行。随时按下 Ctrl/⌘ + K 呼出全局命令面板。',
                                'Physically isolated admin guard, AES-256 dynamic settings, media hub, and redacted audit trail are active. Press Ctrl/⌘ + K anywhere to launch commands.',
                            )}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Can permission="admin.settings.view">
                            <Link
                                href="/admin/settings"
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-white/20"
                            >
                                <Settings className="size-3.5" />
                                {t('系统配置', 'Settings')}
                            </Link>
                        </Can>
                        <Link
                            href="/admin/profile"
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg shadow-md transition hover:bg-brand-hover"
                        >
                            {t('在线设备管控', 'Manage Devices')}
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </div>
                </div>
            </div>

            {/* 4 KPI Stat Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    const inner = (
                        <Card className="group relative h-full overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-border hover:shadow-md">
                            <div
                                className={cn(
                                    'pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80',
                                    card.glow,
                                )}
                            />
                            <CardContent className="relative p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                            {card.title}
                                        </span>
                                        <div className="flex items-baseline gap-2.5 pt-1">
                                            <span className="font-mono text-3xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                                                {card.value}
                                            </span>
                                            <span className="rounded-full border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-300">
                                                {card.badge}
                                            </span>
                                        </div>
                                    </div>
                                    <div
                                        className={cn(
                                            'flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-200 group-hover:scale-105',
                                            card.iconTone,
                                        )}
                                    >
                                        <Icon className="size-5" />
                                    </div>
                                </div>
                                <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 text-[11px] text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
                                    <span>{card.sub}</span>
                                    <ArrowUpRight className="size-3.5 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" />
                                </div>
                            </CardContent>
                        </Card>
                    );

                    if (!card.perm) {
                        return (
                            <Link key={card.title} href={card.href}>
                                {inner}
                            </Link>
                        );
                    }

                    return (
                        <Can key={card.title} permission={card.perm} fallback={<div>{inner}</div>}>
                            <Link href={card.href}>{inner}</Link>
                        </Can>
                    );
                })}
            </div>

            {/* Interactive Charts Row */}
            <div className="grid gap-4 lg:grid-cols-12">
                {/* 7-Day Activity Smooth Area Chart */}
                <Card className="min-w-0 lg:col-span-7">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Activity className="size-4 text-brand" />
                                {t('近 7 日安全登录与写操作趋势', '7-Day Logins & Mutating Operations')}
                            </CardTitle>
                            <CardDescription>
                                {t(
                                    '实时聚合自 admin_login_logs 与 admin_audit_logs 数据表',
                                    'Live telemetry aggregated from login and operation audit tables',
                                )}
                            </CardDescription>
                        </div>
                        <div className="hidden items-center gap-3 text-xs sm:flex">
                            <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                                <span className="size-2.5 rounded-full bg-brand" />
                                {t('写操作审计', 'Operations')}
                            </span>
                            <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                                <span
                                    className="size-2.5 rounded-full"
                                    style={{ backgroundColor: 'var(--brand-chart-2)' }}
                                />
                                {t('后台登录', 'Logins')}
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-3">
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={trendSeries} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="gradOps" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.34} />
                                            <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0.01} />
                                        </linearGradient>
                                        <linearGradient id="gradLogins" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--brand-chart-2)" stopOpacity={0.28} />
                                            <stop offset="95%" stopColor="var(--brand-chart-2)" stopOpacity={0.01} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                                    <XAxis
                                        dataKey="date"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: axisTickColor, fontSize: 11 }}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: axisTickColor, fontSize: 11 }}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: isDark
                                                ? 'rgba(24, 24, 27, 0.96)'
                                                : 'rgba(255, 255, 255, 0.97)',
                                            borderColor: isDark ? '#27272a' : '#e4e4e7',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.18)',
                                        }}
                                        labelStyle={{
                                            color: isDark ? '#f4f4f5' : '#18181b',
                                            fontWeight: 600,
                                            marginBottom: 4,
                                        }}
                                        itemStyle={{
                                            color: isDark ? '#e4e4e7' : '#3f3f46',
                                        }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="operations"
                                        name={t('写操作审计', 'Operations')}
                                        stroke="var(--brand-primary)"
                                        strokeWidth={2.5}
                                        fillOpacity={1}
                                        fill="url(#gradOps)"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="logins"
                                        name={t('登录次数', 'Logins')}
                                        stroke="var(--brand-chart-2)"
                                        strokeWidth={2.2}
                                        fillOpacity={1}
                                        fill="url(#gradLogins)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* System Resource & RBAC Composition Bar Chart */}
                <Card className="min-w-0 lg:col-span-5">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2">
                            <FolderTree className="size-4 text-brand" />
                            {t('治理模型规模分布', 'Governance & Metadata Scale')}
                        </CardTitle>
                        <CardDescription>
                            {t(
                                '菜单路由、按钮级权限码、字典键值与动态参数全景统计',
                                'Breakdown of RBAC nodes, dictionary enums, and runtime settings',
                            )}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-3">
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={compositionData}
                                    layout="vertical"
                                    margin={{ top: 4, right: 18, left: 8, bottom: 0 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                                    <XAxis
                                        type="number"
                                        allowDecimals={false}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: axisTickColor, fontSize: 11 }}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="name"
                                        width={70}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: axisTickColor, fontSize: 11 }}
                                    />
                                    <Tooltip
                                        cursor={{
                                            fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                                        }}
                                        contentStyle={{
                                            backgroundColor: isDark
                                                ? 'rgba(24, 24, 27, 0.96)'
                                                : 'rgba(255, 255, 255, 0.97)',
                                            borderColor: isDark ? '#27272a' : '#e4e4e7',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.18)',
                                        }}
                                        labelStyle={{
                                            color: isDark ? '#f4f4f5' : '#18181b',
                                            fontWeight: 600,
                                            marginBottom: 4,
                                        }}
                                        itemStyle={{
                                            color: isDark ? '#e4e4e7' : '#3f3f46',
                                        }}
                                    />
                                    <Bar dataKey="count" name={t('数量', 'Count')} radius={[0, 8, 8, 0]} barSize={20}>
                                        {compositionData.map((entry, idx) => (
                                            <Cell key={idx} fill={entry.color} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Bottom Row: Active Sessions + Recent Audit Stream & Stack */}
            <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>{t('最近活跃后台终端', 'Active Admin Sessions')}</CardTitle>
                            <CardDescription>
                                {t(
                                    '实时展示近期访问管理后台的终端设备与连接来源',
                                    'Live overview of authenticated devices accessing the console',
                                )}
                            </CardDescription>
                        </div>
                        <Link
                            href="/admin/profile"
                            className="text-xs font-medium text-brand transition hover:underline"
                        >
                            {t('全部会话 →', 'All sessions →')}
                        </Link>
                    </CardHeader>
                    <CardContent>
                        {recentSessions.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                            <th className="pb-2.5 font-medium">{t('管理员', 'Admin')}</th>
                                            <th className="pb-2.5 font-medium">{t('终端设备', 'Device')}</th>
                                            <th className="pb-2.5 font-medium">{t('IP 地址', 'IP Address')}</th>
                                            <th className="pb-2.5 text-right font-medium">
                                                {t('最后活跃', 'Last Active')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                        {recentSessions.map((sess) => (
                                            <tr
                                                key={sess.id}
                                                className="text-xs transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35"
                                            >
                                                <td className="py-3 font-medium">
                                                    <div className="flex items-center gap-2">
                                                        <span className="flex size-6 items-center justify-center rounded-md bg-brand-soft text-[11px] font-bold text-brand">
                                                            {sess.admin_name.slice(0, 1).toUpperCase()}
                                                        </span>
                                                        <span>{sess.admin_name}</span>
                                                        <span className="text-zinc-400">@{sess.username}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <Laptop className="size-3.5 text-zinc-400" />
                                                        <span>{sess.device_name}</span>
                                                        {sess.is_current && (
                                                            <Badge variant="success" dot>
                                                                {t('当前设备', 'Current')}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3 font-mono text-zinc-500 dark:text-zinc-400">
                                                    {sess.ip_address}
                                                </td>
                                                <td className="py-3 text-right text-zinc-500 dark:text-zinc-400">
                                                    {formatDateTime(sess.last_active_at)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <EmptyState icon={Laptop} title={t('暂无活跃会话记录', 'No active sessions')} />
                        )}
                    </CardContent>
                </Card>

                <div className="space-y-4 lg:col-span-5">
                    {/* Recent Audit Feed */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <div>
                                <CardTitle>{t('最新写操作审计流', 'Recent Mutating Operations')}</CardTitle>
                                <CardDescription>
                                    {t('最近 5 条后台变更快照', 'Latest 5 audited admin mutations')}
                                </CardDescription>
                            </div>
                            <Can permission="admin.audits.view">
                                <Link
                                    href="/admin/audit-logs"
                                    className="text-xs font-medium text-brand hover:underline"
                                >
                                    {t('查看全部 →', 'View all →')}
                                </Link>
                            </Can>
                        </CardHeader>
                        <CardContent>
                            {recentAudits.length > 0 ? (
                                <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {recentAudits.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between gap-2 py-2.5 text-xs"
                                        >
                                            <div className="flex min-w-0 items-center gap-2">
                                                <Badge variant={methodVariant(item.method)}>{item.method}</Badge>
                                                <span className="truncate font-mono text-zinc-700 dark:text-zinc-300">
                                                    {item.path}
                                                </span>
                                            </div>
                                            <div className="shrink-0 text-right text-[11px] text-zinc-400">
                                                @{item.username} · {item.duration_ms}ms
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="py-6 text-center text-xs text-zinc-400">
                                    {t(
                                        '执行任意保存或修改后将在此实时呈现审计轨迹',
                                        'Mutating actions appear here automatically',
                                    )}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    {/* Compact Runtime Stack Card */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <div>
                                <CardTitle>{t('全栈运行底座', 'Runtime Architecture')}</CardTitle>
                                <CardDescription>
                                    {t('单文件二进制极速运行时', 'Single-binary high-throughput stack')}
                                </CardDescription>
                            </div>
                            <Cpu className="size-4 text-brand" />
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                                <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                                    <div className="flex items-center gap-1.5 text-zinc-400">
                                        <ShieldCheck className="size-3.5 text-brand" />
                                        <span>Framework</span>
                                    </div>
                                    <p className="mt-1 font-mono font-semibold">
                                        Laravel Go v{systemInfo.laravel_version}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                                    <div className="flex items-center gap-1.5 text-zinc-400">
                                        <Database className="size-3.5 text-emerald-500" />
                                        <span>Database</span>
                                    </div>
                                    <p className="mt-1 font-semibold">
                                        {systemInfo.database_driver}{' '}
                                        <span className="font-mono text-[11px] font-normal text-zinc-400">
                                            ({systemInfo.go_version})
                                        </span>
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AdminLayout>
    );
}
