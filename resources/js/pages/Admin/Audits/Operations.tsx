import { Link, router } from '@inertiajs/react';
import { Eye, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Pagination } from '@/components/admin/Pagination';
import { Badge, Button, Card, CardContent, Input, Modal, Select } from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/utils';
import type { Paginated } from '@/types/admin';

interface AuditLogRow {
    id: number;
    admin_user_id: number | null;
    username: string;
    module: string;
    action: string;
    method: string;
    path: string;
    ip_address: string | null;
    user_agent: string | null;
    status_code: number;
    duration_ms: number;
    request_payload: string | null;
    created_at: string;
}

function formatPayload(raw: string | null): string {
    if (!raw) {
        return '{}';
    }
    try {
        return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
        return raw;
    }
}

export default function AuditOperations({
    logs,
    filters,
}: {
    logs: Paginated<AuditLogRow>;
    filters: { search: string; method: string; module: string };
}) {
    const { t } = useI18n();
    const [search, setSearch] = useState(filters.search || '');
    const [method, setMethod] = useState(filters.method || '');
    const [inspecting, setInspecting] = useState<AuditLogRow | null>(null);
    const [pruneOpen, setPruneOpen] = useState(false);

    const applyFilters = (nextMethod?: string, nextSearch?: string) => {
        router.get(
            '/admin/audit-logs',
            {
                search: nextSearch ?? search,
                method: nextMethod ?? method,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handlePrune = (keepDays: number) => {
        router.post(
            '/admin/audit-logs/prune',
            { keep_days: keepDays },
            {
                preserveScroll: true,
                onFinish: () => setPruneOpen(false),
            },
        );
    };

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
        <AdminLayout
            title={t('操作审计日志', 'Operation Audit Logs')}
            breadcrumbs={[{ label: t('安全审计', 'Security Audit') }, { label: t('操作审计', 'Operation Logs') }]}
            actions={
                <div className="flex items-center gap-2">
                    <Link href="/admin/login-logs">
                        <Button variant="outline" size="sm">
                            {t('查看登录日志', 'Login Logs')}
                        </Button>
                    </Link>
                    <Can permission="admin.audits.prune">
                        <Button variant="outline" size="sm" onClick={() => setPruneOpen(true)}>
                            <Trash2 className="size-3.5 text-red-600" />
                            {t('清理日志', 'Prune')}
                        </Button>
                    </Can>
                </div>
            }
        >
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
                                placeholder={t('搜索操作人、路由或动作名...', 'Search actor, route, or path...')}
                                className="pl-9"
                            />
                        </div>
                        <Select
                            value={method}
                            onChange={(e) => {
                                setMethod(e.target.value);
                                applyFilters(e.target.value);
                            }}
                            className="sm:w-36"
                        >
                            <option value="">{t('全部方法', 'All Methods')}</option>
                            <option value="POST">POST</option>
                            <option value="PUT">PUT</option>
                            <option value="DELETE">DELETE</option>
                        </Select>
                        <div className="flex items-center gap-2">
                            <Button type="submit" variant="secondary">
                                {t('查询', 'Filter')}
                            </Button>
                            {(search || method) && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setSearch('');
                                        setMethod('');
                                        applyFilters('', '');
                                    }}
                                >
                                    {t('重置', 'Reset')}
                                </Button>
                            )}
                        </div>
                    </form>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                    <th className="py-3 pr-3 font-medium">ID</th>
                                    <th className="px-3 py-3 font-medium">{t('操作人', 'Operator')}</th>
                                    <th className="px-3 py-3 font-medium">{t('模块 / 动作', 'Module / Action')}</th>
                                    <th className="px-3 py-3 font-medium">{t('请求路径', 'Request')}</th>
                                    <th className="px-3 py-3 font-medium">{t('状态 / 耗时', 'Status / Latency')}</th>
                                    <th className="px-3 py-3 font-medium">IP</th>
                                    <th className="px-3 py-3 font-medium">{t('操作时间', 'Time')}</th>
                                    <th className="py-3 pl-3 text-right font-medium">{t('详情', 'Payload')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                {logs.data.map((row) => (
                                    <tr key={row.id} className="text-xs hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                                        <td className="py-3 pr-3 font-mono text-zinc-500">#{row.id}</td>
                                        <td className="px-3 py-3 font-medium">@{row.username}</td>
                                        <td className="px-3 py-3">
                                            <div className="flex items-center gap-1.5">
                                                <Badge variant="secondary">{row.module}</Badge>
                                                <code className="text-[11px] text-zinc-600 dark:text-zinc-300">
                                                    {row.action}
                                                </code>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3">
                                            <div className="flex items-center gap-1.5">
                                                <Badge variant={methodVariant(row.method)}>{row.method}</Badge>
                                                <span className="max-w-52 truncate font-mono text-zinc-600 dark:text-zinc-400">
                                                    {row.path}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3">
                                            <span
                                                className={
                                                    row.status_code >= 400
                                                        ? 'font-semibold text-red-600 dark:text-red-400'
                                                        : 'font-medium text-emerald-600 dark:text-emerald-400'
                                                }
                                            >
                                                {row.status_code}
                                            </span>{' '}
                                            <span className="text-zinc-400">· {row.duration_ms}ms</span>
                                        </td>
                                        <td className="px-3 py-3 font-mono text-zinc-500">{row.ip_address || '-'}</td>
                                        <td className="px-3 py-3 text-zinc-500">{formatDateTime(row.created_at)}</td>
                                        <td className="py-3 pl-3 text-right">
                                            <Button size="sm" variant="ghost" onClick={() => setInspecting(row)}>
                                                <Eye className="size-3.5" />
                                                {t('快照', 'Inspect')}
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {logs.data.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="py-10 text-center text-xs text-zinc-400">
                                            {t('暂无操作审计记录', 'No operation logs recorded yet')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination meta={logs} />
                </CardContent>
            </Card>

            {/* Inspect Payload Modal */}
            <Modal
                open={Boolean(inspecting)}
                onClose={() => setInspecting(null)}
                title={t(`审计详情 #${inspecting?.id ?? ''}`, `Audit Snapshot #${inspecting?.id ?? ''}`)}
                description={`${inspecting?.method ?? ''} ${inspecting?.path ?? ''} · @${inspecting?.username ?? ''}`}
                maxWidth="max-w-xl"
            >
                {inspecting && (
                    <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                            <div>
                                <span className="text-zinc-400">Action: </span>
                                <code className="font-medium">{inspecting.action}</code>
                            </div>
                            <div>
                                <span className="text-zinc-400">Status / Time: </span>
                                <span className="font-medium">
                                    {inspecting.status_code} ({inspecting.duration_ms}ms)
                                </span>
                            </div>
                            <div className="col-span-2 truncate">
                                <span className="text-zinc-400">User-Agent: </span>
                                <span>{inspecting.user_agent || '-'}</span>
                            </div>
                        </div>

                        <div>
                            <p className="mb-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                                {t('脱敏请求载荷 (Redacted Payload)', 'Redacted Request Payload')}
                            </p>
                            <pre className="max-h-72 overflow-auto rounded-lg border border-zinc-200 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100 dark:border-zinc-800">
                                {formatPayload(inspecting.request_payload)}
                            </pre>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Prune Modal */}
            <Modal
                open={pruneOpen}
                onClose={() => setPruneOpen(false)}
                title={t('清理操作审计日志', 'Prune Operation Logs')}
                description={t(
                    '选择需要保留的时间范围，历史记录清理后不可恢复。',
                    'Choose how many days of recent logs to retain.',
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
