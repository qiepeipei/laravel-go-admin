import { router, useForm } from '@inertiajs/react';
import { ChevronDown, ChevronRight, FolderPlus, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, Fragment, useState } from 'react';

import { AVAILABLE_ICON_NAMES, IconView } from '@/components/admin/IconView';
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
    Switch,
} from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AdminMenuNode, AdminStatus, MenuType } from '@/types/admin';

interface ParentOption {
    id: number;
    title: string;
    title_en?: string | null;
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
    const { locale, t } = useI18n();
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
                    <tr className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35">
                        <td className="py-3 pr-3">
                            <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 22}px` }}>
                                {hasChildren ? (
                                    <button
                                        type="button"
                                        onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                                        className="cursor-pointer rounded-md p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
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
                                {node.icon && (
                                    <span className="flex size-6 items-center justify-center rounded-md bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                        <IconView name={node.icon} className="size-3.5" />
                                    </span>
                                )}
                                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                    {locale === 'en' && node.title_en ? node.title_en : node.title}
                                </span>
                                {node.title_en && locale === 'zh' && (
                                    <span className="text-[11px] text-zinc-400">{node.title_en}</span>
                                )}
                            </div>
                        </td>
                        <td className="px-3 py-3">
                            <Badge
                                variant={
                                    node.type === 'directory'
                                        ? 'default'
                                        : node.type === 'menu'
                                          ? 'secondary'
                                          : 'warning'
                                }
                            >
                                {node.type === 'directory'
                                    ? t('目录', 'Directory')
                                    : node.type === 'menu'
                                      ? t('页面菜单', 'Menu')
                                      : t('按钮权限', 'Button')}
                            </Badge>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                            {node.path || '-'}
                        </td>
                        <td className="px-3 py-3">
                            {node.permission ? (
                                <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                    {node.permission}
                                </code>
                            ) : (
                                <span className="text-xs text-zinc-400">-</span>
                            )}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-zinc-500">{node.sort}</td>
                        <td className="px-3 py-3">
                            <Badge dot variant={node.status === 'active' ? 'success' : 'destructive'}>
                                {node.status === 'active' ? t('启用', 'Active') : t('禁用', 'Disabled')}
                            </Badge>
                        </td>
                        <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                                {node.type !== 'button' && (
                                    <Can permission="admin.menus.create">
                                        <Button size="sm" variant="ghost" onClick={() => openCreate(node)}>
                                            <FolderPlus className="size-3.5 text-brand" />
                                            {t('子节点', 'Child')}
                                        </Button>
                                    </Can>
                                )}
                                <Can permission="admin.menus.update">
                                    <Button size="sm" variant="ghost" onClick={() => openEdit(node)}>
                                        <Pencil className="size-3.5" />
                                        {t('编辑', 'Edit')}
                                    </Button>
                                </Can>
                                <Can permission="admin.menus.delete">
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setDeleting(node)}
                                        className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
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
            title={t('菜单与权限树', 'Menus & Permission Tree')}
            breadcrumbs={[{ label: t('系统权限', 'Access Control') }, { label: t('菜单与权限', 'Menus') }]}
            actions={
                <Can permission="admin.menus.create">
                    <Button onClick={() => openCreate()}>
                        <Plus className="size-4" />
                        {t('新增根节点', 'New Root Node')}
                    </Button>
                </Can>
            }
        >
            <Card>
                <CardContent className="pt-5">
                    {menuTree.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                        <th className="py-3 pr-3 font-medium">{t('节点名称', 'Node Title')}</th>
                                        <th className="px-3 py-3 font-medium">{t('类型', 'Type')}</th>
                                        <th className="px-3 py-3 font-medium">{t('前端路由', 'Route Path')}</th>
                                        <th className="px-3 py-3 font-medium">{t('权限标识码', 'Permission Key')}</th>
                                        <th className="px-3 py-3 font-medium">{t('排序', 'Sort')}</th>
                                        <th className="px-3 py-3 font-medium">{t('状态', 'Status')}</th>
                                        <th className="py-3 pl-3 text-right font-medium">{t('操作', 'Actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                    {renderRows(menuTree)}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <EmptyState icon={FolderTree} title={t('暂无菜单权限配置', 'No menu nodes configured')} />
                    )}
                </CardContent>
            </Card>

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={
                    editing
                        ? t(`编辑权限节点 · ${editing.title}`, `Edit Node · ${editing.title}`)
                        : t('新增菜单 / 按钮权限', 'Create Menu or Button Node')
                }
                description={t(
                    '目录用于组织侧边栏分组，菜单对应前端路由页面，按钮对应页面内的细粒度动作权限码。',
                    'Directories group sidebar items, menus map to Inertia routes, and buttons control fine-grained actions.',
                )}
                maxWidth="max-w-xl"
            >
                <form onSubmit={submitForm} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-parent">{t('上级节点', 'Parent Node')}</Label>
                            <Select
                                id="m-parent"
                                value={form.data.parent_id ?? ''}
                                onChange={(e) =>
                                    form.setData('parent_id', e.target.value ? Number(e.target.value) : null)
                                }
                            >
                                <option value="">{t('顶级根节点', 'Top-Level Root')}</option>
                                {parentOptions
                                    .filter((opt) => opt.id !== editing?.id)
                                    .map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                            {'　'.repeat(opt.depth)}
                                            {locale === 'en' && opt.title_en ? opt.title_en : opt.title} (
                                            {opt.type === 'directory' ? 'Dir' : 'Menu'})
                                        </option>
                                    ))}
                            </Select>
                            <FieldError message={form.errors.parent_id} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="m-type">{t('节点类型', 'Node Type')}</Label>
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
                                <option value="directory">{t('目录分组 (Directory)', 'Directory')}</option>
                                <option value="menu">{t('页面菜单 (Menu)', 'Page Menu')}</option>
                                <option value="button">{t('按钮权限 (Button)', 'Action Button')}</option>
                            </Select>
                            <FieldError message={form.errors.type} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-title">{t('中文名称 (Title)', 'Title (ZH)')}</Label>
                            <Input
                                id="m-title"
                                value={form.data.title}
                                onChange={(e) => form.setData('title', e.target.value)}
                                placeholder="例如: 订单管理 / 导出报表"
                            />
                            <FieldError message={form.errors.title} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="m-title-en">{t('英文名称 (English Title)', 'Title (EN)')}</Label>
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
                        <Label htmlFor="m-perm">{t('权限标识码 (Permission)', 'Permission Key')}</Label>
                        <Input
                            id="m-perm"
                            value={form.data.permission}
                            onChange={(e) => form.setData('permission', e.target.value)}
                            placeholder="e.g. admin.orders.export"
                        />
                        <FieldError message={form.errors.permission} />
                    </div>

                    {form.data.type === 'menu' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="m-path">{t('前端路由路径 (Path)', 'Route Path')}</Label>
                            <Input
                                id="m-path"
                                value={form.data.path}
                                onChange={(e) => form.setData('path', e.target.value)}
                                placeholder="/admin/orders"
                            />
                            <FieldError message={form.errors.path} />
                        </div>
                    )}

                    {form.data.type !== 'button' && (
                        <div className="space-y-1.5">
                            <Label>{t('导航图标', 'Sidebar Icon')}</Label>
                            <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                                {AVAILABLE_ICON_NAMES.map((iconName) => (
                                    <button
                                        key={iconName}
                                        type="button"
                                        onClick={() => form.setData('icon', iconName)}
                                        title={iconName}
                                        className={cn(
                                            'inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-all',
                                            form.data.icon === iconName
                                                ? 'border-brand bg-brand text-brand-fg shadow-xs'
                                                : 'border-transparent text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800',
                                        )}
                                    >
                                        <IconView name={iconName} className="size-4" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-3 items-end gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="m-sort">{t('排序权重', 'Sort Order')}</Label>
                            <Input
                                id="m-sort"
                                type="number"
                                value={form.data.sort}
                                onChange={(e) => form.setData('sort', Number(e.target.value) || 0)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>{t('侧栏可见', 'Sidebar Visible')}</Label>
                            <div className="flex h-9 items-center gap-2 rounded-lg border border-zinc-200/90 px-3 dark:border-zinc-800">
                                <Switch
                                    disabled={form.data.type === 'button'}
                                    checked={form.data.visible}
                                    onCheckedChange={(v) => form.setData('visible', v)}
                                />
                                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                                    {form.data.visible ? t('显示', 'Visible') : t('隐藏', 'Hidden')}
                                </span>
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="m-status">{t('状态', 'Status')}</Label>
                            <Select
                                id="m-status"
                                value={form.data.status}
                                onChange={(e) => form.setData('status', e.target.value as AdminStatus)}
                            >
                                <option value="active">{t('启用', 'Active')}</option>
                                <option value="disabled">{t('禁用', 'Disabled')}</option>
                            </Select>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setModalOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? t('保存中...', 'Saving...') : t('保存节点', 'Save Node')}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                title={t('确认删除节点', 'Delete Node')}
                description={t(
                    `确定要删除「${deleting?.title ?? ''}」吗？若该节点包含下级菜单或按钮，需先移除子节点。`,
                    `Delete "${deleting?.title ?? ''}"? Child nodes must be removed first.`,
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
