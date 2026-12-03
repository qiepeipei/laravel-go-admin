import { router, useForm } from '@inertiajs/react';
import { Lock, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { PermissionTree } from '@/components/admin/PermissionTree';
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
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/utils';
import type { AdminMenuNode, AdminStatus } from '@/types/admin';

interface RoleItem {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    status: AdminStatus;
    sort: number;
    is_protected: boolean;
    users_count: number;
    menu_ids: number[];
    created_at: string;
}

export default function RolesIndex({ roles, menuTree }: { roles: RoleItem[]; menuTree: AdminMenuNode[] }) {
    const { t } = useI18n();
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<RoleItem | null>(null);
    const [deleting, setDeleting] = useState<RoleItem | null>(null);

    const form = useForm({
        name: '',
        slug: '',
        description: '',
        status: 'active' as AdminStatus,
        sort: 10,
        menu_ids: [] as number[],
    });

    const openCreate = () => {
        setEditing(null);
        form.clearErrors();
        form.setData({
            name: '',
            slug: '',
            description: '',
            status: 'active',
            sort: 10,
            menu_ids: [],
        });
        setModalOpen(true);
    };

    const openEdit = (role: RoleItem) => {
        setEditing(role);
        form.clearErrors();
        form.setData({
            name: role.name,
            slug: role.slug,
            description: role.description || '',
            status: role.status,
            sort: role.sort,
            menu_ids: role.menu_ids,
        });
        setModalOpen(true);
    };

    const submitForm = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/admin/roles/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post('/admin/roles', {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }
        router.delete(`/admin/roles/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    return (
        <AdminLayout
            title={t('角色与权限组', 'Roles & Permissions')}
            breadcrumbs={[{ label: t('系统权限', 'Access Control') }, { label: t('角色管理', 'Roles') }]}
            actions={
                <Can permission="admin.roles.create">
                    <Button onClick={openCreate}>
                        <Plus className="size-4" />
                        {t('新增角色', 'New Role')}
                    </Button>
                </Can>
            }
        >
            <Card>
                <CardContent className="pt-5">
                    {roles.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="py-3 pr-3 font-medium">{t('角色名称', 'Role Name')}</th>
                                        <th className="px-3 py-3 font-medium">{t('唯一标识 (Slug)', 'Slug')}</th>
                                        <th className="px-3 py-3 font-medium">{t('职责描述', 'Description')}</th>
                                        <th className="px-3 py-3 font-medium">{t('关联成员', 'Members')}</th>
                                        <th className="px-3 py-3 font-medium">{t('授权范围', 'Permissions')}</th>
                                        <th className="px-3 py-3 font-medium">{t('状态', 'Status')}</th>
                                        <th className="px-3 py-3 font-medium">{t('创建时间', 'Created')}</th>
                                        <th className="py-3 pl-3 text-right font-medium">{t('操作', 'Actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {roles.map((role) => (
                                        <tr
                                            key={role.id}
                                            className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35"
                                        >
                                            <td className="py-3.5 pr-3 font-semibold text-zinc-900 dark:text-zinc-100">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                                                        <ShieldCheck className="size-4" />
                                                    </span>
                                                    <span>{role.name}</span>
                                                    {role.is_protected && (
                                                        <Badge variant="default" className="gap-1">
                                                            <Lock className="size-2.5" /> {t('内置', 'System')}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <code className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                                    {role.slug}
                                                </code>
                                            </td>
                                            <td className="max-w-xs truncate px-3 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                {role.description || '-'}
                                            </td>
                                            <td className="px-3 py-3.5 text-xs font-medium">
                                                {t(`${role.users_count} 人`, `${role.users_count} users`)}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                {role.is_protected ? (
                                                    <Badge variant="default">
                                                        {t('全量权限 (*)', 'Full Access (*)')}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="secondary">
                                                        {t(
                                                            `${role.menu_ids.length} 项节点`,
                                                            `${role.menu_ids.length} nodes`,
                                                        )}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-3 py-3.5">
                                                <Badge
                                                    dot
                                                    variant={role.status === 'active' ? 'success' : 'destructive'}
                                                >
                                                    {role.status === 'active'
                                                        ? t('启用', 'Active')
                                                        : t('禁用', 'Disabled')}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                {formatDateTime(role.created_at)}
                                            </td>
                                            <td className="py-3.5 pl-3 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <Can permission="admin.roles.update">
                                                        <Button size="sm" variant="soft" onClick={() => openEdit(role)}>
                                                            <Pencil className="size-3.5" />
                                                            {t('配置权限', 'Configure')}
                                                        </Button>
                                                    </Can>
                                                    {!role.is_protected && (
                                                        <Can permission="admin.roles.delete">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => setDeleting(role)}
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
                        <EmptyState icon={ShieldCheck} title={t('暂无角色定义', 'No roles defined')} />
                    )}
                </CardContent>
            </Card>

            {/* Create / Edit Role & Permission Tree Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={
                    editing
                        ? t(`配置角色权限 · ${editing.name}`, `Configure Role · ${editing.name}`)
                        : t('新增角色并分配权限', 'Create Role & Assign Permissions')
                }
                description={t(
                    '勾选下方的目录、菜单或按钮节点，即可实时同步该角色的前端导航与后端接口授权。',
                    'Check directory, menu, or button nodes below to synchronize navigation and API permissions.',
                )}
                maxWidth="max-w-2xl"
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="r-name">{t('角色名称', 'Role Name')}</Label>
                            <Input
                                id="r-name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder={t('例如: 财务审核员', 'e.g. Finance Reviewer')}
                            />
                            <FieldError message={form.errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="r-slug">{t('唯一英文标识 (Slug)', 'Unique Slug')}</Label>
                            <Input
                                id="r-slug"
                                value={form.data.slug}
                                disabled={editing?.is_protected}
                                onChange={(e) => form.setData('slug', e.target.value)}
                                placeholder="e.g. finance-reviewer"
                            />
                            <FieldError message={form.errors.slug} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="r-desc">{t('角色职责备注', 'Description')}</Label>
                            <Input
                                id="r-desc"
                                value={form.data.description}
                                onChange={(e) => form.setData('description', e.target.value)}
                                placeholder={t('简要描述该角色的权限边界...', 'Describe this role...')}
                            />
                            <FieldError message={form.errors.description} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="r-sort">{t('排序', 'Sort')}</Label>
                                <Input
                                    id="r-sort"
                                    type="number"
                                    value={form.data.sort}
                                    onChange={(e) => form.setData('sort', Number(e.target.value) || 0)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="r-status">{t('状态', 'Status')}</Label>
                                <Select
                                    id="r-status"
                                    value={form.data.status}
                                    disabled={editing?.is_protected}
                                    onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                                >
                                    <option value="active">{t('启用', 'Active')}</option>
                                    <option value="disabled">{t('禁用', 'Disabled')}</option>
                                </Select>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>{t('菜单与按钮权限树', 'Navigation & Action Permission Tree')}</Label>
                        {editing?.is_protected ? (
                            <div className="rounded-xl border border-brand-border bg-brand-soft p-4 text-xs text-brand">
                                {t(
                                    '内置超级管理员角色默认拥有系统全部菜单与接口权限（通配符 *），无需逐项勾选。',
                                    'Built-in Super Admin holds full wildcard (*) permissions automatically.',
                                )}
                            </div>
                        ) : (
                            <PermissionTree
                                nodes={menuTree}
                                selectedIds={form.data.menu_ids}
                                onChange={(ids) => form.setData('menu_ids', ids)}
                            />
                        )}
                        <FieldError message={form.errors.menu_ids} />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? t('保存中...', 'Saving...') : t('保存角色与权限', 'Save Role')}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title={t('确认删除角色', 'Delete Role')}
                description={t(
                    `确定要删除角色「${deleting?.name ?? ''}」吗？关联的管理员将自动解除该角色绑定。`,
                    `Delete role "${deleting?.name ?? ''}"? Assigned users will be detached automatically.`,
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
