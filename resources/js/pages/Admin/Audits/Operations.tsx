import { Link, router } from '@inertiajs/react';
import { Check, Copy, Eye, History, ScrollText, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Pagination } from '@/components/admin/Pagination';
import { Badge, Button, Card, CardContent, Drawer, EmptyState, Input, Modal, Select } from '@/components/ui/primitives';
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
    const [copied, setCopied] = useState(false);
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

    const copyPayload = async (raw: string | null) => {
        try {
            await navigator.clipboard.writeText(formatPayload(raw));
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        } catch {
            // ignore clipboard errors
        }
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
            title={t('安全审计中心', 'Security Audit Center')}
            breadcrumbs={[{ label: t('安全审计', 'Security Audit') }, { label: t('操作审计', 'Operation Logs') }]}
            actions={
                <Can permission="admin.audits.prune">
                    <Button variant="outline" size="sm" onClick={() => setPruneOpen(true)}>
                        <Trash2 className="size-3.5 text-red-600" />
                        {t('清理归档', 'Prune Logs')}
                    </Button>
                </Can>
            }
        >
            {/* Segmented Audit Switcher */}
            <div className="inline-flex rounded-2xl border border-zinc-200/80 bg-zinc-100/80 p-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                <span className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-1.5 text-xs font-semibold text-brand shadow-xs dark:bg-zinc-800 dark:text-white">
                    <ScrollText className="size-3.5 text-brand" />
                    {t('写操作审计日志', 'Operation Audit Logs')}
                </span>
                <Link
                    href="/admin/login-logs"
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                    <History className="size-3.5" />
                    {t('登录安全日志', 'Login Security Logs')}
                </Link>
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
                            className="sm:w-40"
                        >
                            <option value="">{t('全部 HTTP 方法', 'All HTTP Methods')}</option>
                            <option value="POST">POST</option>
                            <option value="PUT">PUT</option>
                            <option value="DELETE">DELETE</option>
                        </Select>
                        <div className="flex items-center gap-2">
                            <Button type="submit" variant="secondary">
                                {t('筛选', 'Filter')}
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

                    {logs.data.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="py-3 pr-3 font-medium">ID</th>
                                        <th className="px-3 py-3 font-medium">{t('操作人', 'Operator')}</th>
                                        <th className="px-3 py-3 font-medium">
                                            {t('模块 / 路由名', 'Module / Route')}
                                        </th>
                                        <th className="px-3 py-3 font-medium">{t('请求端点', 'Endpoint')}</th>
                                        <th className="px-3 py-3 font-medium">
                                            {t('响应 / 耗时', 'Status / Latency')}
                                        </th>
                                        <th className="px-3 py-3 font-medium">IP</th>
                                        <th className="px-3 py-3 font-medium">{t('记录时间', 'Time')}</th>
                                        <th className="py-3 pl-3 text-right font-medium">
                                            {t('请求快照', 'Snapshot')}
                                        </th>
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
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant="default">{row.module}</Badge>
                                                    <code className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                                        {row.action}
                                                    </code>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant={methodVariant(row.method)}>{row.method}</Badge>
                                                    <span className="max-w-52 truncate font-mono text-zinc-700 dark:text-zinc-300">
                                                        {row.path}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <span
                                                    className={
                                                        row.status_code >= 400
                                                            ? 'font-semibold text-red-600 dark:text-red-400'
                                                            : 'font-semibold text-emerald-600 dark:text-emerald-400'
                                                    }
                                                >
                                                    {row.status_code}
                                                </span>{' '}
                                                <span className="font-mono text-zinc-400">· {row.duration_ms}ms</span>
                                            </td>
                                            <td className="px-3 py-3.5 font-mono text-zinc-500">
                                                {row.ip_address || '-'}
                                            </td>
                                            <td className="px-3 py-3.5 text-zinc-500">
                                                {formatDateTime(row.created_at)}
                                            </td>
                                            <td className="py-3.5 pl-3 text-right">
                                                <Button size="sm" variant="soft" onClick={() => setInspecting(row)}>
                                                    <Eye className="size-3.5" />
                                                    {t('检视载荷', 'Inspect')}
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <EmptyState
                            icon={ScrollText}
                            title={t('暂无匹配的写操作审计记录', 'No operation audit logs found')}
                            description={t(
                                '在后台执行任意新增、修改或删除动作后，脱敏载荷快照会自动在此归档。',
                                'Any create, update, or delete action will automatically appear here.',
                            )}
                        />
                    )}

                    <Pagination meta={logs} />
                </CardContent>
            </Card>

            {/* Slide-Over Right Drawer for Inspecting JSON Payload */}
            <Drawer
                open={Boolean(inspecting)}
                onClose={() => setInspecting(null)}
                title={t(`操作审计快照 #${inspecting?.id ?? ''}`, `Operation Snapshot #${inspecting?.id ?? ''}`)}
                description={`${inspecting?.method ?? ''} ${inspecting?.path ?? ''} · @${inspecting?.username ?? ''}`}
            >
                {inspecting && (
                    <div className="space-y-5 text-xs">
                        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
                            <div>
                                <span className="text-[11px] text-zinc-400">{t('模块 / 路由', 'Module / Route')}</span>
                                <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                    {inspecting.module} · {inspecting.action}
                                </p>
                            </div>
                            <div>
                                <span className="text-[11px] text-zinc-400">
                                    {t('响应状态 / 耗时', 'Status / Latency')}
                                </span>
                                <p className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                    HTTP {inspecting.status_code} ({inspecting.duration_ms} ms)
                                </p>
                            </div>
                            <div>
                                <span className="text-[11px] text-zinc-400">{t('来源 IP', 'Client IP')}</span>
                                <p className="mt-0.5 font-mono text-zinc-700 dark:text-zinc-300">
                                    {inspecting.ip_address || '-'}
                                </p>
                            </div>
                            <div>
                                <span className="text-[11px] text-zinc-400">{t('发生时间', 'Timestamp')}</span>
                                <p className="mt-0.5 text-zinc-700 dark:text-zinc-300">
                                    {formatDateTime(inspecting.created_at)}
                                </p>
                            </div>
                            <div className="col-span-2">
                                <span className="text-[11px] text-zinc-400">User-Agent</span>
                                <p className="mt-0.5 break-all text-zinc-600 dark:text-zinc-400">
                                    {inspecting.user_agent || '-'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                                    {t('脱敏请求载荷 (Redacted JSON)', 'Redacted Request Payload')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => void copyPayload(inspecting.request_payload)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="size-3 text-emerald-500" />
                                            <span className="text-emerald-600">{t('已复制', 'Copied')}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="size-3" />
                                            <span>{t('复制 JSON', 'Copy JSON')}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                            <pre className="max-h-[52vh] overflow-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-300 shadow-inner">
                                {formatPayload(inspecting.request_payload)}
                            </pre>
                        </div>
                    </div>
                )}
            </Drawer>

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
