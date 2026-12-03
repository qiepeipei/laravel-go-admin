import { router, useForm } from '@inertiajs/react';
import { ChevronDown, ChevronRight, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, Fragment, useState } from 'react';

import { AVAILABLE_ICON_NAMES, IconView } from '@/components/admin/IconView';
import { Badge, Button, Card, CardContent, FieldError, Input, Label, Modal, Select } from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import type { AdminMenuNode, AdminStatus, MenuType } from '@/types/admin';

interface ParentOption {
    id: number;
    title: string;
    type: MenuType;
    depth: number;
}

export default function MenusIndex({
    menuTree,
    parentOptions,
}: {
    menuTree: AdminMenuNode[];
    parentOptions: ParentOption[];
}) {
    const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<AdminMenuNode | null>(null);
    const [deleting, setDeleting] = useState<AdminMenuNode | null>(null);

    const form = useForm({
        parent_id: null as number | null,
        type: 'menu' as MenuType,
        title: '',
        title_en: '',
        icon: 'FileText',
        path: '',
        permission: '',
        sort: 10,
        visible: true,
        status: 'active' as AdminStatus,
    });

    const openCreate = (parent?: AdminMenuNode) => {
        setEditing(null);
        form.clearErrors();
        const nextType: MenuType = parent?.type === 'menu' ? 'button' : 'menu';
        form.setData({
            parent_id: parent ? parent.id : null,
            type: nextType,
            title: '',
            title_en: '',
            icon: nextType === 'button' ? '' : 'FileText',
            path: '',
            permission: '',
            sort: 10,
            visible: nextType !== 'button',
            status: 'active',
        });
        setModalOpen(true);
    };

    const openEdit = (node: AdminMenuNode) => {
        setEditing(node);
        form.clearErrors();
        form.setData({
            parent_id: node.parent_id,
            type: node.type,
            title: node.title,
            title_en: node.title_en || '',
            icon: node.icon || '',
            path: node.path || '',
            permission: node.permission || '',
            sort: node.sort,
            visible: node.visible,
            status: node.status,
        });
        setModalOpen(true);
    };

    const submitForm = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/admin/menus/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            form.post('/admin/menus', {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }
        router.delete(`/admin/menus/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    const renderRows = (nodes: AdminMenuNode[], depth = 0): React.ReactNode =>
        nodes.map((node) => {
            const hasChildren = node.children.length > 0;
            const isCollapsed = Boolean(collapsed[node.id]);

            return (
                <Fragment key={node.id}>
                    <tr className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
                        <td className="py-3 pr-3">
                            <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 22}px` }}>
                                {hasChildren ? (
                                    <button
                                        type="button"
                                        onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                                        className="cursor-pointer rounded p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                                    >
                                        {isCollapsed ? (
                                            <ChevronRight className="size-4" />
                                        ) : (
                                            <ChevronDown className="size-4" />
                                        )}
                                    </button>
                                ) : (
                                    <span className="inline-block w-5" />
                                )}
                                {node.icon && <IconView name={node.icon} className="size-4 text-zinc-500" />}
                                <span className="font-medium text-zinc-900 dark:text-zinc-100">{node.title}</span>
                            </div>
                        </td>
                        <td className="px-3 py-3">
                            <Badge
                                variant={
                                    node.type === 'directory'
                                        ? 'secondary'
                                        : node.type === 'menu'
                                          ? 'outline'
                                          : 'warning'
                                }
                            >
                                {node.type === 'directory' ? '目录' : node.type === 'menu' ? '菜单' : '按钮权限'}
                            </Badge>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                            {node.path || '-'}
                        </td>
                        <td className="px-3 py-3">
                            {node.permission ? (
                                <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">
                                    {node.permission}
                                </code>
                            ) : (
                                <span className="text-xs text-zinc-400">-</span>
                            )}
                        </td>
                        <td className="px-3 py-3 text-xs text-zinc-500">{node.sort}</td>
                        <td className="px-3 py-3">
                            <Badge variant={node.status === 'active' ? 'success' : 'destructive'}>
                                {node.status === 'active' ? '启用' : '禁用'}
                            </Badge>
                        </td>
                        <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                                {node.type !== 'button' && (
                                    <Can permission="admin.menus.create">
                                        <Button size="sm" variant="ghost" onClick={() => openCreate(node)}>
                                            <FolderPlus className="size-3.5" />
                                            子节点
                                        </Button>
                                    </Can>
                                )}
                                <Can permission="admin.menus.update">
                                    <Button size="sm" variant="ghost" onClick={() => openEdit(node)}>
                                        <Pencil className="size-3.5" />
                                        编辑
                                    </Button>
                                </Can>
                                <Can permission="admin.menus.delete">
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setDeleting(node)}
                                        className="text-red-600 hover:text-red-700 dark:text-red-400"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>
                                </Can>
                            </div>
                        </td>
                    </tr>
                    {hasChildren && !isCollapsed && renderRows(node.children, depth + 1)}
                </Fragment>
            );
        });

    return (
        <AdminLayout
            title="菜单与权限"
            breadcrumbs={[{ label: '系统权限' }, { label: '菜单与权限' }]}
            actions={
                <Can permission="admin.menus.create">
                    <Button onClick={() => openCreate()}>
                        <Plus className="size-4" />
                        新增根节点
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
                                    <th className="py-3 pr-3 font-medium">节点名称</th>
                                    <th className="px-3 py-3 font-medium">类型</th>
                                    <th className="px-3 py-3 font-medium">前端路由路径</th>
                                    <th className="px-3 py-3 font-medium">权限标识码</th>
                                    <th className="px-3 py-3 font-medium">排序</th>
                                    <th className="px-3 py-3 font-medium">状态</th>
                                    <th className="py-3 pl-3 text-right font-medium">操作</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                {renderRows(menuTree)}
                                {menuTree.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-xs text-zinc-400">
                                            暂无菜单权限配置
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? `编辑权限节点 · ${editing.title}` : '新增菜单 / 按钮权限'}
                description="目录用于组织侧边栏分组，菜单对应前端路由页面，按钮对应页面内的细粒度动作权限码。"
                maxWidth="max-w-xl"
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-parent">上级节点</Label>
                            <Select
                                id="m-parent"
                                value={form.data.parent_id ?? ''}
                                onChange={(e) =>
                                    form.setData('parent_id', e.target.value ? Number(e.target.value) : null)
                                }
                            >
                                <option value="">顶级根节点</option>
                                {parentOptions
                                    .filter((opt) => opt.id !== editing?.id)
                                    .map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                            {'　'.repeat(opt.depth)}
                                            {opt.title} ({opt.type === 'directory' ? '目录' : '菜单'})
                                        </option>
                                    ))}
                            </Select>
                            <FieldError message={form.errors.parent_id} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="m-type">节点类型</Label>
                            <Select
                                id="m-type"
                                value={form.data.type}
                                onChange={(e) => {
                                    const nextType = e.target.value as MenuType;
                                    form.setData((prev) => ({
                                        ...prev,
                                        type: nextType,
                                        visible: nextType !== 'button',
                                    }));
                                }}
                            >
                                <option value="directory">目录分组 (Directory)</option>
                                <option value="menu">页面菜单 (Menu)</option>
                                <option value="button">按钮权限 (Button)</option>
                            </Select>
                            <FieldError message={form.errors.type} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-title">中文名称 (Title)</Label>
                            <Input
                                id="m-title"
                                value={form.data.title}
                                onChange={(e) => form.setData('title', e.target.value)}
                                placeholder="例如: 订单管理 / 导出报表"
                            />
                            <FieldError message={form.errors.title} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="m-title-en">英文名称 (English Title)</Label>
                            <Input
                                id="m-title-en"
                                value={form.data.title_en}
                                onChange={(e) => form.setData('title_en', e.target.value)}
                                placeholder="e.g. Orders / Export"
                            />
                            <FieldError message={form.errors.title_en} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="m-perm">权限标识码 (Permission)</Label>
                        <Input
                            id="m-perm"
                            value={form.data.permission}
                            onChange={(e) => form.setData('permission', e.target.value)}
                            placeholder="例如: admin.orders.export"
                        />
                        <FieldError message={form.errors.permission} />
                    </div>

                    {form.data.type === 'menu' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="m-path">前端路由路径 (Path)</Label>
                            <Input
                                id="m-path"
                                value={form.data.path}
                                onChange={(e) => form.setData('path', e.target.value)}
                                placeholder="例如: /admin/orders"
                            />
                            <FieldError message={form.errors.path} />
                        </div>
                    )}

                    {form.data.type !== 'button' && (
                        <div className="space-y-1.5">
                            <Label>导航图标</Label>
                            <div className="flex flex-wrap gap-1.5 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
                                {AVAILABLE_ICON_NAMES.map((iconName) => (
                                    <button
                                        key={iconName}
                                        type="button"
                                        onClick={() => form.setData('icon', iconName)}
                                        title={iconName}
                                        className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-md border transition ${
                                            form.data.icon === iconName
                                                ? 'border-zinc-900 bg-zinc-900 text-zinc-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                                                : 'border-transparent text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        <IconView name={iconName} className="size-4" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-sort">排序权重</Label>
                            <Input
                                id="m-sort"
                                type="number"
                                value={form.data.sort}
                                onChange={(e) => form.setData('sort', Number(e.target.value) || 0)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="m-visible">侧栏可见</Label>
                            <Select
                                id="m-visible"
                                disabled={form.data.type === 'button'}
                                value={form.data.visible ? 'true' : 'false'}
                                onChange={(e) => form.setData('visible', e.target.value === 'true')}
                            >
                                <option value="true">显示</option>
                                <option value="false">隐藏</option>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="m-status">状态</Label>
                            <Select
                                id="m-status"
                                value={form.data.status}
                                onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                            >
                                <option value="active">启用</option>
                                <option value="disabled">禁用</option>
                            </Select>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            取消
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? '保存中...' : '保存节点'}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title="确认删除节点"
                description={`确定要删除「${deleting?.title}」吗？若该节点包含下级菜单或按钮，需先移除子节点。`}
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
