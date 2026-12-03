import { router, useForm } from '@inertiajs/react';
import { ArrowUpDown, LogOut, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Pagination } from '@/components/admin/Pagination';
import { Badge, Button, Card, CardContent, FieldError, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { Can, useAdmin } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { formatDateTime } from '@/lib/utils';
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
            title="管理员管理"
            breadcrumbs={[{ label: '系统权限' }, { label: '管理员管理' }]}
            actions={
                <Can permission="admin.users.create">
                    <Button onClick={openCreate}>
                        <Plus className="size-4" />
                        新增管理员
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
                                placeholder="搜索账号、姓名或邮箱..."
                                className="pl-9"
                            />
                        </div>
                        <Select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters({ status: e.target.value });
                            }}
                            className="sm:w-36"
                        >
                            <option value="">全部状态</option>
                            <option value="active">正常启用</option>
                            <option value="disabled">已禁用</option>
                        </Select>
                        <div className="flex items-center gap-2">
                            <Button type="submit" variant="secondary">
                                查询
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
                                    重置
                                </Button>
                            )}
                        </div>
                    </form>

                    {/* Data Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                    <th className="py-3 pr-3 font-medium">
                                        <button
                                            type="button"
                                            onClick={() => toggleSort('id')}
                                            className="inline-flex cursor-pointer items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100"
                                        >
                                            ID <ArrowUpDown className="size-3" />
                                        </button>
                                    </th>
                                    <th className="px-3 py-3 font-medium">
                                        <button
                                            type="button"
                                            onClick={() => toggleSort('username')}
                                            className="inline-flex cursor-pointer items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100"
                                        >
                                            管理员 <ArrowUpDown className="size-3" />
                                        </button>
                                    </th>
                                    <th className="px-3 py-3 font-medium">绑定角色</th>
                                    <th className="px-3 py-3 font-medium">在线终端</th>
                                    <th className="px-3 py-3 font-medium">状态</th>
                                    <th className="px-3 py-3 font-medium">
                                        <button
                                            type="button"
                                            onClick={() => toggleSort('last_login_at')}
                                            className="inline-flex cursor-pointer items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100"
                                        >
                                            最后登录 <ArrowUpDown className="size-3" />
                                        </button>
                                    </th>
                                    <th className="py-3 pl-3 text-right font-medium">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                {users.data.map((row) => (
                                    <tr key={row.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                                        <td className="py-3 pr-3 font-mono text-xs text-zinc-500">#{row.id}</td>
                                        <td className="px-3 py-3">
                                            <div className="flex items-center gap-2.5">
                                                {row.avatar_url ? (
                                                    <img
                                                        src={row.avatar_url}
                                                        alt={row.name}
                                                        className="size-8 rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex size-8 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                                                        {row.name.slice(0, 1).toUpperCase()}
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                                        {row.name}{' '}
                                                        <span className="text-xs font-normal text-zinc-400">
                                                            @{row.username}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-zinc-500">{row.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3">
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
                                                    <span className="text-xs text-zinc-400">未分配</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-3 py-3">
                                            {row.active_sessions_count > 0 ? (
                                                <Badge variant="success">{row.active_sessions_count} 台在线</Badge>
                                            ) : (
                                                <span className="text-xs text-zinc-400">离线</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3">
                                            <Badge variant={row.status === 'active' ? 'success' : 'destructive'}>
                                                {row.status === 'active' ? '正常' : '禁用'}
                                            </Badge>
                                        </td>
                                        <td className="px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                                            <div>{formatDateTime(row.last_login_at)}</div>
                                            {row.last_login_ip && (
                                                <div className="font-mono text-[11px] text-zinc-400">
                                                    {row.last_login_ip}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3 pl-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                {row.active_sessions_count > 0 && (
                                                    <Can permission="admin.users.kick">
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => kickAllSessions(row)}
                                                            title="强制下线在线会话"
                                                            className="text-amber-600 hover:text-amber-700 dark:text-amber-400"
                                                        >
                                                            <LogOut className="size-3.5" />
                                                            踢下线
                                                        </Button>
                                                    </Can>
                                                )}
                                                <Can permission="admin.users.update">
                                                    <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
                                                        <Pencil className="size-3.5" />
                                                        编辑
                                                    </Button>
                                                </Can>
                                                {row.id !== 1 && row.id !== currentUser?.id && (
                                                    <Can permission="admin.users.delete">
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => setDeleting(row)}
                                                            className="text-red-600 hover:text-red-700 dark:text-red-400"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </Can>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {users.data.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-xs text-zinc-400">
                                            没有找到匹配的管理员记录
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination meta={users} />
                </CardContent>
            </Card>

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? `编辑管理员 · ${editing.name}` : '新增后台管理员'}
                description="分配对应的 RBAC 角色后，该管理员登录即自动获得对应菜单与按钮权限。"
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="u-username">登录账号 (username)</Label>
                            <Input
                                id="u-username"
                                value={form.data.username}
                                onChange={(e) => form.setData('username', e.target.value)}
                                placeholder="例如: zhangsan"
                            />
                            <FieldError message={form.errors.username} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="u-name">显示姓名</Label>
                            <Input
                                id="u-name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="例如: 张三"
                            />
                            <FieldError message={form.errors.name} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="u-email">电子邮箱</Label>
                        <Input
                            id="u-email"
                            type="email"
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            placeholder="zhangsan@example.com"
                        />
                        <FieldError message={form.errors.email} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="u-password">
                                {editing ? '重置密码（留空则不修改）' : '初始密码（至少 8 位）'}
                            </Label>
                            <Input
                                id="u-password"
                                type="password"
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                placeholder={editing ? '留空保持原密码' : '请输入至少 8 位密码'}
                            />
                            <FieldError message={form.errors.password} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="u-status">账号状态</Label>
                            <Select
                                id="u-status"
                                value={form.data.status}
                                disabled={editing?.id === 1}
                                onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                            >
                                <option value="active">正常启用</option>
                                <option value="disabled">禁止登录（立即踢下线）</option>
                            </Select>
                            <FieldError message={form.errors.status} />
                        </div>
                    </div>

                    {editing?.id !== 1 && (
                        <div className="space-y-2">
                            <Label>所属角色组</Label>
                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                                {roles.map((r) => (
                                    <label
                                        key={r.id}
                                        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={form.data.role_ids.includes(r.id)}
                                            onChange={() => toggleRoleId(r.id)}
                                            className="size-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                                        />
                                        <span>{r.name}</span>
                                        <span className="text-[11px] text-zinc-400">({r.slug})</span>
                                    </label>
                                ))}
                            </div>
                            <FieldError message={form.errors.role_ids} />
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            取消
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? '保存中...' : '保存'}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title="确认删除管理员"
                description={`确定要永久删除管理员「${deleting?.name} (@${deleting?.username})」吗？此操作不可撤销。`}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeleting(null)}>
                        取消
                    </Button>
                    <Button variant="destructive" onClick={confirmDelete}>
                        确认删除
                    </Button>
                </div>
            </Modal>
        </AdminLayout>
    );
}
