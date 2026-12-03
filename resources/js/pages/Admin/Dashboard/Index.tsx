import { Link } from '@inertiajs/react';
import { ArrowUpRight, KeyRound, Laptop, Menu, MonitorCheck, Server, Users } from 'lucide-react';

import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives';
import { Can, useAdmin } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { formatDateTime } from '@/lib/utils';

interface OnlineSessionItem {
    id: number;
    admin_name: string;
    username: string;
    device_name: string;
    ip_address: string;
    last_active_at: string;
    is_current: boolean;
}

interface DashboardProps {
    stats: {
        total_admins: number;
        active_admins: number;
        total_roles: number;
        total_menus: number;
        online_sessions: number;
    };
    recentSessions: OnlineSessionItem[];
    systemInfo: {
        laravel_version: string;
        go_version: string;
        database_driver: string;
        os_arch: string;
    };
}

export default function DashboardIndex({ stats, recentSessions, systemInfo }: DashboardProps) {
    const { user } = useAdmin();

    const statCards = [
        {
            title: '后台管理员',
            value: stats.total_admins,
            sub: `当前启用 ${stats.active_admins} 人`,
            icon: Users,
            href: '/admin/users',
            perm: 'admin.users.view',
        },
        {
            title: 'RBAC 角色组',
            value: stats.total_roles,
            sub: '支持细粒度菜单与按钮级授权',
            icon: KeyRound,
            href: '/admin/roles',
            perm: 'admin.roles.view',
        },
        {
            title: '菜单与权限节点',
            value: stats.total_menus,
            sub: '目录 · 页面路由 · 按钮标识三合一',
            icon: Menu,
            href: '/admin/menus',
            perm: 'admin.menus.view',
        },
        {
            title: '活跃登录设备',
            value: stats.online_sessions,
            sub: '实时追踪并支持单点/全局踢出',
            icon: MonitorCheck,
            href: '/admin/profile',
            perm: '',
        },
    ];

    return (
        <AdminLayout title="工作台" breadcrumbs={[{ label: '工作台' }]}>
            {/* Welcome Banner */}
            <Card className="bg-gradient-to-r from-zinc-900 to-zinc-800 text-zinc-50 dark:from-zinc-900 dark:to-zinc-900/60">
                <CardContent className="flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                        <h2 className="text-lg font-semibold">
                            你好，{user?.name}（@{user?.username}）
                        </h2>
                        <p className="text-xs text-zinc-300">
                            欢迎回到 Laravel Go Admin
                            管理系统。前后台认证表已物理隔离，所有敏感操作均受服务端编译期策略保护。
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/admin/profile"
                            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white/15 px-3 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-white/25"
                        >
                            管理我的在线设备
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </div>
                </CardContent>
            </Card>

            {/* Metric Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    const inner = (
                        <Card className="h-full transition hover:border-zinc-300 dark:hover:border-zinc-700">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    {card.title}
                                </span>
                                <div className="rounded-md bg-zinc-100 p-2 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                    <Icon className="size-4" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold tracking-tight">{card.value}</div>
                                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{card.sub}</p>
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

            {/* Bottom Grid: Active Sessions & Runtime Info */}
            <div className="grid gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>最近活跃后台会话</CardTitle>
                        <CardDescription>实时展示近期访问管理后台的终端设备与连接来源</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="pb-2.5 font-medium">管理员</th>
                                        <th className="pb-2.5 font-medium">终端设备</th>
                                        <th className="pb-2.5 font-medium">IP 地址</th>
                                        <th className="pb-2.5 text-right font-medium">最后活跃</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {recentSessions.map((sess) => (
                                        <tr key={sess.id} className="text-xs">
                                            <td className="py-3 font-medium">
                                                {sess.admin_name}{' '}
                                                <span className="text-zinc-400">(@{sess.username})</span>
                                            </td>
                                            <td className="py-3">
                                                <div className="flex items-center gap-1.5">
                                                    <Laptop className="size-3.5 text-zinc-400" />
                                                    <span>{sess.device_name}</span>
                                                    {sess.is_current && <Badge variant="success">当前设备</Badge>}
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
                                    {recentSessions.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="py-8 text-center text-xs text-zinc-400">
                                                暂无活跃会话记录
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>运行环境信息</CardTitle>
                            <CardDescription>单文件二进制全栈架构</CardDescription>
                        </div>
                        <Server className="size-4 text-zinc-400" />
                    </CardHeader>
                    <CardContent>
                        <dl className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                            <div className="flex items-center justify-between py-2.5">
                                <dt className="text-zinc-500 dark:text-zinc-400">Laravel Go 版本</dt>
                                <dd className="font-mono font-medium">v{systemInfo.laravel_version}</dd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                                <dt className="text-zinc-500 dark:text-zinc-400">Go 编译器版本</dt>
                                <dd className="font-mono font-medium">{systemInfo.go_version}</dd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                                <dt className="text-zinc-500 dark:text-zinc-400">当前数据库驱动</dt>
                                <dd>
                                    <Badge variant="secondary">{systemInfo.database_driver}</Badge>
                                </dd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                                <dt className="text-zinc-500 dark:text-zinc-400">系统平台架构</dt>
                                <dd className="font-mono text-zinc-700 dark:text-zinc-300">{systemInfo.os_arch}</dd>
                            </div>
                            <div className="flex items-center justify-between py-2.5">
                                <dt className="text-zinc-500 dark:text-zinc-400">前端渲染栈</dt>
                                <dd className="font-medium">Inertia v3 + React 19 + Tailwind v4</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </AdminLayout>
    );
}
