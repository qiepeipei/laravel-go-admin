import { Link, router } from '@inertiajs/react';
import { History, Laptop, ScrollText, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Pagination } from '@/components/admin/Pagination';
import { Badge, Button, Card, CardContent, EmptyState, Input, Modal, Select } from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/utils';
import type { Paginated } from '@/types/admin';

interface LoginLogRow {
    id: number;
    admin_user_id: number | null;
    username: string;
    status: 'success' | 'failed' | 'throttled';
    reason: string | null;
    ip_address: string | null;
    device_name: string;
    user_agent: string | null;
    created_at: string;
}

export default function AuditLogins({
    logs,
    filters,
}: {
    logs: Paginated<LoginLogRow>;
    filters: { search: string; status: string };
}) {
    const { t } = useI18n();
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [pruneOpen, setPruneOpen] = useState(false);

    const applyFilters = (nextStatus?: string, nextSearch?: string) => {
        router.get(
            '/admin/login-logs',
            {
                search: nextSearch ?? search,
                status: nextStatus ?? status,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handlePrune = (keepDays: number) => {
        router.post(
            '/admin/login-logs/prune',
            { keep_days: keepDays },
            {
                preserveScroll: true,
                onFinish: () => setPruneOpen(false),
            },
        );
    };

    return (
        <AdminLayout
            title={t('安全审计中心', 'Security Audit Center')}
            breadcrumbs={[{ label: t('安全审计', 'Security Audit') }, { label: t('登录日志', 'Login Logs') }]}
            actions={
                <Can permission="admin.login_logs.prune">
                    <Button variant="outline" size="sm" onClick={() => setPruneOpen(true)}>
                        <Trash2 className="size-3.5 text-red-600" />
                        {t('清理归档', 'Prune Logs')}
                    </Button>
                </Can>
            }
        >
            {/* Segmented Audit Switcher */}
            <div className="inline-flex rounded-2xl border border-zinc-200/80 bg-zinc-100/80 p-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                <Link
                    href="/admin/audit-logs"
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                    <ScrollText className="size-3.5" />
                    {t('写操作审计日志', 'Operation Audit Logs')}
                </Link>
                <span className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-1.5 text-xs font-semibold text-brand shadow-xs dark:bg-zinc-800 dark:text-white">
                    <History className="size-3.5 text-brand" />
                    {t('登录安全日志', 'Login Security Logs')}
                </span>
            </div>

            <Card>
                <CardContent className="pt-5">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters();
                        }}
                        className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center"
                    >
                        <div className="relative flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-400" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={t('搜索登录账号、IP 或设备...', 'Search username, IP, or device...')}
                                className="pl-9"
                            />
                        </div>
                        <Select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters(e.target.value);
                            }}
                            className="sm:w-40"
                        >
                            <option value="">{t('全部验证结果', 'All Results')}</option>
                            <option value="success">{t('登录成功', 'Success')}</option>
                            <option value="failed">{t('验证失败', 'Failed')}</option>
                            <option value="throttled">{t('限流拦截', 'Throttled')}</option>
                        </Select>
                        <div className="flex items-center gap-2">
                            <Button type="submit" variant="secondary">
                                {t('筛选', 'Filter')}
                            </Button>
                            {(search || status) && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setSearch('');
                                        setStatus('');
                                        applyFilters('', '');
                                    }}
                                >
                                    {t('重置', 'Reset')}
                                </Button>
                            )}
                        </div>
                    </form>

                    {logs.data.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="py-3 pr-3 font-medium">ID</th>
                                        <th className="px-3 py-3 font-medium">{t('尝试账号', 'Username')}</th>
                                        <th className="px-3 py-3 font-medium">{t('验证结果', 'Status')}</th>
                                        <th className="px-3 py-3 font-medium">{t('事件说明', 'Detail')}</th>
                                        <th className="px-3 py-3 font-medium">{t('终端设备', 'Device')}</th>
                                        <th className="px-3 py-3 font-medium">IP</th>
                                        <th className="py-3 pl-3 text-right font-medium">{t('发生时间', 'Time')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {logs.data.map((row) => (
                                        <tr
                                            key={row.id}
                                            className="text-xs transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35"
                                        >
                                            <td className="py-3.5 pr-3 font-mono text-zinc-400">#{row.id}</td>
                                            <td className="px-3 py-3.5 font-semibold text-zinc-900 dark:text-zinc-100">
                                                @{row.username}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <Badge
                                                    dot
                                                    variant={
                                                        row.status === 'success'
                                                            ? 'success'
                                                            : row.status === 'throttled'
                                                              ? 'warning'
                                                              : 'destructive'
                                                    }
                                                >
                                                    {row.status === 'success'
                                                        ? t('成功', 'Success')
                                                        : row.status === 'throttled'
                                                          ? t('限流', 'Throttled')
                                                          : t('失败', 'Failed')}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3.5 text-zinc-600 dark:text-zinc-400">
                                                {row.reason || '-'}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <div className="flex items-center gap-1.5">
                                                    <Laptop className="size-3.5 text-zinc-400" />
                                                    <span>{row.device_name}</span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5 font-mono text-zinc-500">
                                                {row.ip_address || '-'}
                                            </td>
                                            <td className="py-3.5 pl-3 text-right text-zinc-500">
                                                {formatDateTime(row.created_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <EmptyState icon={History} title={t('暂无登录日志记录', 'No login attempts recorded yet')} />
                    )}

                    <Pagination meta={logs} />
                </CardContent>
            </Card>

            <Modal
                open={pruneOpen}
                onClose={() => setPruneOpen(false)}
                title={t('清理登录日志', 'Prune Login Logs')}
                description={t(
                    '选择需要保留的时间范围，清理后不可恢复。',
                    'Choose how many days of recent login logs to retain.',
                )}
                maxWidth="max-w-md"
            >
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setPruneOpen(false)}>
                        {t('取消', 'Cancel')}
                    </Button>
                    <Button variant="secondary" onClick={() => handlePrune(30)}>
                        {t('仅清理 30 天前', 'Older than 30d')}
                    </Button>
                    <Button variant="destructive" onClick={() => handlePrune(0)}>
                        {t('清空全部日志', 'Clear All')}
                    </Button>
                </div>
            </Modal>
        </AdminLayout>
    );
}
