import { router, useForm } from '@inertiajs/react';
import { ArrowUpDown, Check, LogOut, Pencil, Plus, Search, Trash2, Users as UsersIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Pagination } from '@/components/admin/Pagination';
import {
    Badge,
    Button,
    Card,
    CardContent,
    EmptyState,
    FieldError,
    Input,
    Label,
    Modal,
    Select,
} from '@/components/ui/primitives';
import { Can, useAdmin } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { cn, formatDateTime } from '@/lib/utils';
import type { AdminStatus, Paginated } from '@/types/admin';

interface RoleOption {
    id: number;
    name: string;
    slug: string;
}

interface AdminUserRow {
    id: number;
    username: string;
    name: string;
    email: string;
    avatar_url: string | null;
    status: AdminStatus;
    is_super_admin: boolean;
    roles: RoleOption[];
    role_ids: number[];
    active_sessions_count: number;
    last_login_at: string | null;
    last_login_ip: string | null;
    created_at: string;
}

interface UsersPageProps {
    users: Paginated<AdminUserRow>;
    roles: RoleOption[];
    filters: {
        search: string;
        status: string;
        sort: string;
        direction: 'asc' | 'desc';
    };
}

export default function UsersIndex({ users, roles, filters }: UsersPageProps) {
    const { user: currentUser } = useAdmin();
    const { t } = useI18n();
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<AdminUserRow | null>(null);
    const [deleting, setDeleting] = useState<AdminUserRow | null>(null);

    const form = useForm({
        username: '',
        name: '',
        email: '',
        password: '',
        status: 'active' as AdminStatus,
        role_ids: [] as number[],
    });

    const applyFilters = (nextOverrides?: Partial<typeof filters>) => {
        router.get(
            '/admin/users',
            {
                search: nextOverrides?.search ?? search,
                status: nextOverrides?.status ?? status,
                sort: nextOverrides?.sort ?? filters.sort,
                direction: nextOverrides?.direction ?? filters.direction,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const toggleSort = (col: string) => {
        const nextDir = filters.sort === col && filters.direction === 'asc' ? 'desc' : 'asc';
        applyFilters({ sort: col, direction: nextDir });
    };

    const openCreate = () => {
        setEditing(null);
        form.clearErrors();
        form.setData({
            username: '',
            name: '',
            email: '',
            password: '',
            status: 'active',
            role_ids: [],
        });
        setModalOpen(true);
    };

    const openEdit = (row: AdminUserRow) => {
        setEditing(row);
        form.clearErrors();
        form.setData({
            username: row.username,
            name: row.name,
            email: row.email,
            password: '',
            status: row.status,
            role_ids: row.role_ids,
        });
        setModalOpen(true);
    };

    const submitForm = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/admin/users/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post('/admin/users', {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const toggleRoleId = (id: number) => {
        const exists = form.data.role_ids.includes(id);
        form.setData('role_ids', exists ? form.data.role_ids.filter((r) => r !== id) : [...form.data.role_ids, id]);
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }
        router.delete(`/admin/users/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    const kickAllSessions = (row: AdminUserRow) => {
        router.post(`/admin/users/${row.id}/kick`, {}, { preserveScroll: true });
    };

    return (
        <AdminLayout
            title={t('管理员管理', 'Admin Users')}
            breadcrumbs={[{ label: t('系统权限', 'Access Control') }, { label: t('管理员管理', 'Admin Users') }]}
            actions={
                <Can permission="admin.users.create">
                    <Button onClick={openCreate}>
                        <Plus className="size-4" />
                        {t('新增管理员', 'New Admin')}
                    </Button>
                </Can>
            }
        >
            <Card>
                <CardContent className="pt-5">
                    {/* Search & Filter Bar */}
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
                                placeholder={t('搜索账号、姓名或邮箱...', 'Search username, name, or email...')}
                                className="pl-9"
                            />
                        </div>
                        <Select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters({ status: e.target.value });
                            }}
                            className="sm:w-40"
                        >
                            <option value="">{t('全部状态', 'All Statuses')}</option>
                            <option value="active">{t('正常启用', 'Active')}</option>
                            <option value="disabled">{t('已禁用', 'Disabled')}</option>
                        </Select>
                        <div className="flex items-center gap-2">
                            <Button type="submit" variant="secondary">
                                {t('查询', 'Search')}
                            </Button>
                            {(search || status) && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setSearch('');
                                        setStatus('');
                                        applyFilters({ search: '', status: '' });
                                    }}
                                >
                                    {t('重置', 'Reset')}
                                </Button>
                            )}
                        </div>
                    </form>

                    {/* Data Table */}
                    {users.data.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="py-3 pr-3 font-medium">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('id')}
                                                className="inline-flex cursor-pointer items-center gap-1 hover:text-brand"
                                            >
                                                ID <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-3 font-medium">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('username')}
                                                className="inline-flex cursor-pointer items-center gap-1 hover:text-brand"
                                            >
                                                {t('管理员身份', 'Administrator')} <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-3 font-medium">{t('绑定角色', 'Roles')}</th>
                                        <th className="px-3 py-3 font-medium">{t('在线终端', 'Devices')}</th>
                                        <th className="px-3 py-3 font-medium">{t('状态', 'Status')}</th>
                                        <th className="px-3 py-3 font-medium">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('last_login_at')}
                                                className="inline-flex cursor-pointer items-center gap-1 hover:text-brand"
                                            >
                                                {t('最后登录', 'Last Login')} <ArrowUpDown className="size-3" />
                                            </button>
                                        </th>
                                        <th className="py-3 pl-3 text-right font-medium">{t('操作', 'Actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {users.data.map((row) => (
                                        <tr
                                            key={row.id}
                                            className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35"
                                        >
                                            <td className="py-3.5 pr-3 font-mono text-xs text-zinc-400">#{row.id}</td>
                                            <td className="px-3 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    {row.avatar_url ? (
                                                        <img
                                                            src={row.avatar_url}
                                                            alt={row.name}
                                                            className="size-9 rounded-xl object-cover ring-1 ring-zinc-200 dark:ring-zinc-700"
                                                        />
                                                    ) : (
                                                        <div className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-xs font-bold text-brand ring-1 ring-brand-border">
                                                            {row.name.slice(0, 1).toUpperCase()}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                            {row.name}{' '}
                                                            <span className="text-xs font-normal text-zinc-400">
                                                                @{row.username}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs text-zinc-500">{row.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <div className="flex flex-wrap gap-1">
                                                    {row.roles.map((r) => (
                                                        <Badge
                                                            key={r.id}
                                                            variant={r.slug === 'super-admin' ? 'default' : 'secondary'}
                                                        >
                                                            {r.name}
                                                        </Badge>
                                                    ))}
                                                    {row.roles.length === 0 && (
                                                        <span className="text-xs text-zinc-400">
                                                            {t('未分配', 'Unassigned')}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5">
                                                {row.active_sessions_count > 0 ? (
                                                    <Badge variant="success" dot>
                                                        {t(
                                                            `${row.active_sessions_count} 台在线`,
                                                            `${row.active_sessions_count} online`,
                                                        )}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-xs text-zinc-400">
                                                        {t('离线', 'Offline')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <Badge
                                                    dot
                                                    variant={row.status === 'active' ? 'success' : 'destructive'}
                                                >
                                                    {row.status === 'active'
                                                        ? t('正常', 'Active')
                                                        : t('禁用', 'Disabled')}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                <div>{formatDateTime(row.last_login_at)}</div>
                                                {row.last_login_ip && (
                                                    <div className="font-mono text-[11px] text-zinc-400">
                                                        {row.last_login_ip}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3.5 pl-3 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {row.active_sessions_count > 0 && (
                                                        <Can permission="admin.users.kick">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => kickAllSessions(row)}
                                                                title={t('强制下线在线会话', 'Revoke sessions')}
                                                                className="text-amber-600 hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/30"
                                                            >
                                                                <LogOut className="size-3.5" />
                                                                {t('踢下线', 'Kick')}
                                                            </Button>
                                                        </Can>
                                                    )}
                                                    <Can permission="admin.users.update">
                                                        <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
                                                            <Pencil className="size-3.5" />
                                                            {t('编辑', 'Edit')}
                                                        </Button>
                                                    </Can>
                                                    {row.id !== 1 && row.id !== currentUser?.id && (
                                                        <Can permission="admin.users.delete">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => setDeleting(row)}
                                                                className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </Button>
                                                        </Can>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <EmptyState
                            icon={UsersIcon}
                            title={t('没有找到匹配的管理员记录', 'No matching administrators found')}
                        />
                    )}

                    <Pagination meta={users} />
                </CardContent>
            </Card>

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={
                    editing
                        ? t(`编辑管理员 · ${editing.name}`, `Edit Admin · ${editing.name}`)
                        : t('新增后台管理员', 'Create Administrator')
                }
                description={t(
                    '分配对应的 RBAC 角色后，该管理员登录即自动获得对应菜单与按钮权限。',
                    'Assign RBAC roles to grant navigation menus and button permissions.',
                )}
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="u-username">{t('登录账号 (username)', 'Username')}</Label>
                            <Input
                                id="u-username"
                                value={form.data.username}
                                onChange={(e) => form.setData('username', e.target.value)}
                                placeholder="e.g. zhangsan"
                            />
                            <FieldError message={form.errors.username} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="u-name">{t('显示姓名', 'Display Name')}</Label>
                            <Input
                                id="u-name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="e.g. Alex Chen"
                            />
                            <FieldError message={form.errors.name} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="u-email">{t('电子邮箱', 'Email Address')}</Label>
                        <Input
                            id="u-email"
                            type="email"
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            placeholder="alex@example.com"
                        />
                        <FieldError message={form.errors.email} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="u-password">
                                {editing
                                    ? t('重置密码（留空不改）', 'New Password (optional)')
                                    : t('初始密码（至少 8 位）', 'Password (min 8 chars)')}
                            </Label>
                            <Input
                                id="u-password"
                                type="password"
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                placeholder={editing ? '••••••••' : t('至少 8 位字符', 'At least 8 characters')}
                            />
                            <FieldError message={form.errors.password} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="u-status">{t('账号状态', 'Account Status')}</Label>
                            <Select
                                id="u-status"
                                value={form.data.status}
                                disabled={editing?.id === 1}
                                onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                            >
                                <option value="active">{t('正常启用', 'Active')}</option>
                                <option value="disabled">{t('禁止登录（立即踢下线）', 'Disabled (Revoke)')}</option>
                            </Select>
                            <FieldError message={form.errors.status} />
                        </div>
                    </div>

                    {editing?.id !== 1 && (
                        <div className="space-y-2">
                            <Label>{t('所属角色组', 'Assigned Roles')}</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {roles.map((r) => {
                                    const checked = form.data.role_ids.includes(r.id);
                                    return (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => toggleRoleId(r.id)}
                                            className={cn(
                                                'flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition',
                                                checked
                                                    ? 'border-brand bg-brand-soft text-brand'
                                                    : 'border-zinc-200/90 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-4 shrink-0 items-center justify-center rounded border',
                                                    checked
                                                        ? 'border-brand bg-brand text-brand-fg'
                                                        : 'border-zinc-300 dark:border-zinc-700',
                                                )}
                                            >
                                                {checked && <Check className="size-3 stroke-[2.5]" />}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="truncate font-semibold">{r.name}</div>
                                                <div className="truncate font-mono text-[10px] opacity-70">
                                                    {r.slug}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                            <FieldError message={form.errors.role_ids} />
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? t('保存中...', 'Saving...') : t('保存', 'Save')}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title={t('确认删除管理员', 'Delete Administrator')}
                description={t(
                    `确定要永久删除管理员「${deleting?.name ?? ''} (@${deleting?.username ?? ''})」吗？此操作不可撤销。`,
                    `Permanently delete "${deleting?.name ?? ''} (@${deleting?.username ?? ''})"? This action cannot be undone.`,
                )}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeleting(null)}>
                        {t('取消', 'Cancel')}
                    </Button>
                    <Button variant="destructive" onClick={confirmDelete}>
                        {t('确认删除', 'Delete')}
                    </Button>
                </div>
            </Modal>
        </AdminLayout>
    );
}
