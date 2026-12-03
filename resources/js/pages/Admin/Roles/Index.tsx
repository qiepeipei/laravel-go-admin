import { router, useForm } from '@inertiajs/react';
import { Lock, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { PermissionTree } from '@/components/admin/PermissionTree';
import { Badge, Button, Card, CardContent, FieldError, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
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
            title="角色管理"
            breadcrumbs={[{ label: '系统权限' }, { label: '角色管理' }]}
            actions={
                <Can permission="admin.roles.create">
                    <Button onClick={openCreate}>
                        <Plus className="size-4" />
                        新增角色
                    </Button>
                </Can>
            }
        >
            <Card>
                <CardContent className="pt-5">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                    <th className="py-3 pr-3 font-medium">角色名称</th>
                                    <th className="px-3 py-3 font-medium">唯一标识 (Slug)</th>
                                    <th className="px-3 py-3 font-medium">角色说明</th>
                                    <th className="px-3 py-3 font-medium">关联成员</th>
                                    <th className="px-3 py-3 font-medium">授权节点</th>
                                    <th className="px-3 py-3 font-medium">状态</th>
                                    <th className="px-3 py-3 font-medium">创建时间</th>
                                    <th className="py-3 pl-3 text-right font-medium">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                {roles.map((role) => (
                                    <tr key={role.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                                        <td className="py-3.5 pr-3 font-medium">
                                            <div className="flex items-center gap-2">
                                                <ShieldCheck className="size-4 text-zinc-500" />
                                                <span>{role.name}</span>
                                                {role.is_protected && (
                                                    <Badge variant="default" className="gap-1">
                                                        <Lock className="size-2.5" /> 内置
                                                    </Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-3 py-3.5">
                                            <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">
                                                {role.slug}
                                            </code>
                                        </td>
                                        <td className="max-w-xs truncate px-3 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            {role.description || '-'}
                                        </td>
                                        <td className="px-3 py-3.5 text-xs">{role.users_count} 人</td>
                                        <td className="px-3 py-3.5">
                                            {role.is_protected ? (
                                                <Badge variant="secondary">全量系统权限 (*)</Badge>
                                            ) : (
                                                <Badge variant="outline">{role.menu_ids.length} 项权限</Badge>
                                            )}
                                        </td>
                                        <td className="px-3 py-3.5">
                                            <Badge variant={role.status === 'active' ? 'success' : 'destructive'}>
                                                {role.status === 'active' ? '启用' : '禁用'}
                                            </Badge>
                                        </td>
                                        <td className="px-3 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            {formatDateTime(role.created_at)}
                                        </td>
                                        <td className="py-3.5 pl-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                <Can permission="admin.roles.update">
                                                    <Button size="sm" variant="ghost" onClick={() => openEdit(role)}>
                                                        <Pencil className="size-3.5" />
                                                        编辑与授权
                                                    </Button>
                                                </Can>
                                                {!role.is_protected && (
                                                    <Can permission="admin.roles.delete">
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => setDeleting(role)}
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
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Create / Edit Role & Permission Tree Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? `配置角色权限 · ${editing.name}` : '新增角色并分配权限'}
                description="勾选下方的目录、菜单或按钮节点，即可实时同步该角色的前端导航与后端接口授权。"
                maxWidth="max-w-2xl"
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="r-name">角色名称</Label>
                            <Input
                                id="r-name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="例如: 财务审核员"
                            />
                            <FieldError message={form.errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="r-slug">唯一英文标识 (Slug)</Label>
                            <Input
                                id="r-slug"
                                value={form.data.slug}
                                disabled={editing?.is_protected}
                                onChange={(e) => form.setData('slug', e.target.value)}
                                placeholder="例如: finance-reviewer"
                            />
                            <FieldError message={form.errors.slug} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="r-desc">角色职责备注</Label>
                            <Input
                                id="r-desc"
                                value={form.data.description}
                                onChange={(e) => form.setData('description', e.target.value)}
                                placeholder="简要描述该角色的权限边界..."
                            />
                            <FieldError message={form.errors.description} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="r-sort">排序</Label>
                                <Input
                                    id="r-sort"
                                    type="number"
                                    value={form.data.sort}
                                    onChange={(e) => form.setData('sort', Number(e.target.value) || 0)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="r-status">状态</Label>
                                <Select
                                    id="r-status"
                                    value={form.data.status}
                                    disabled={editing?.is_protected}
                                    onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                                >
                                    <option value="active">启用</option>
                                    <option value="disabled">禁用</option>
                                </Select>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>菜单与按钮权限树</Label>
                        {editing?.is_protected ? (
                            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                                内置超级管理员角色默认拥有系统全部菜单与接口权限（通配符 <code>*</code>
                                ），无需逐项勾选。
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
                            取消
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? '保存中...' : '保存角色与权限'}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title="确认删除角色"
                description={`确定要删除角色「${deleting?.name}」吗？关联的管理员将自动解除该角色绑定。`}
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
