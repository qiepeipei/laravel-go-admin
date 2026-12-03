import { router, useForm } from '@inertiajs/react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
    Badge,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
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
import { cn } from '@/lib/utils';
import type { AdminStatus } from '@/types/admin';

type BadgeColor = 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline';

interface DictItemRow {
    id: number;
    dict_type_id: number;
    label: string;
    label_en: string | null;
    value: string;
    color: BadgeColor;
    sort: number;
    status: AdminStatus;
}

interface DictTypeRow {
    id: number;
    name: string;
    name_en: string | null;
    code: string;
    description: string | null;
    status: AdminStatus;
    items?: DictItemRow[];
}

export default function DictionariesIndex({ dictTypes }: { dictTypes: DictTypeRow[] }) {
    const { locale, t } = useI18n();
    const [selectedTypeId, setSelectedTypeId] = useState<number | null>(dictTypes[0]?.id ?? null);
    const [typeModalOpen, setTypeModalOpen] = useState(false);
    const [editingType, setEditingType] = useState<DictTypeRow | null>(null);
    const [deletingType, setDeletingType] = useState<DictTypeRow | null>(null);
    const [itemModalOpen, setItemModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<DictItemRow | null>(null);
    const [deletingItem, setDeletingItem] = useState<DictItemRow | null>(null);

    const activeType = dictTypes.find((d) => d.id === selectedTypeId) ?? dictTypes[0] ?? null;
    const activeItems = activeType?.items ?? [];

    const typeForm = useForm({
        name: '',
        name_en: '',
        code: '',
        description: '',
        status: 'active' as AdminStatus,
    });

    const itemForm = useForm({
        dict_type_id: activeType?.id ?? 0,
        label: '',
        label_en: '',
        value: '',
        color: 'secondary' as BadgeColor,
        sort: 10,
        status: 'active' as AdminStatus,
    });

    const openCreateType = () => {
        setEditingType(null);
        typeForm.clearErrors();
        typeForm.setData({ name: '', name_en: '', code: '', description: '', status: 'active' });
        setTypeModalOpen(true);
    };

    const openEditType = (dt: DictTypeRow) => {
        setEditingType(dt);
        typeForm.clearErrors();
        typeForm.setData({
            name: dt.name,
            name_en: dt.name_en || '',
            code: dt.code,
            description: dt.description || '',
            status: dt.status,
        });
        setTypeModalOpen(true);
    };

    const submitType = (e: FormEvent) => {
        e.preventDefault();
        if (editingType) {
            typeForm.put(`/admin/dictionaries/types/${editingType.id}`, {
                preserveScroll: true,
                onSuccess: () => setTypeModalOpen(false),
            });
        } else {
            typeForm.post('/admin/dictionaries/types', {
                preserveScroll: true,
                onSuccess: () => setTypeModalOpen(false),
            });
        }
    };

    const confirmDeleteType = () => {
        if (!deletingType) {
            return;
        }
        router.delete(`/admin/dictionaries/types/${deletingType.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingType(null),
        });
    };

    const openCreateItem = () => {
        if (!activeType) {
            return;
        }
        setEditingItem(null);
        itemForm.clearErrors();
        itemForm.setData({
            dict_type_id: activeType.id,
            label: '',
            label_en: '',
            value: '',
            color: 'secondary',
            sort: 10,
            status: 'active',
        });
        setItemModalOpen(true);
    };

    const openEditItem = (item: DictItemRow) => {
        setEditingItem(item);
        itemForm.clearErrors();
        itemForm.setData({
            dict_type_id: item.dict_type_id,
            label: item.label,
            label_en: item.label_en || '',
            value: item.value,
            color: item.color,
            sort: item.sort,
            status: item.status,
        });
        setItemModalOpen(true);
    };

    const submitItem = (e: FormEvent) => {
        e.preventDefault();
        if (editingItem) {
            itemForm.put(`/admin/dictionaries/items/${editingItem.id}`, {
                preserveScroll: true,
                onSuccess: () => setItemModalOpen(false),
            });
        } else {
            itemForm.post('/admin/dictionaries/items', {
                preserveScroll: true,
                onSuccess: () => setItemModalOpen(false),
            });
        }
    };

    const confirmDeleteItem = () => {
        if (!deletingItem) {
            return;
        }
        router.delete(`/admin/dictionaries/items/${deletingItem.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingItem(null),
        });
    };

    return (
        <AdminLayout
            title={t('数据字典管理', 'Data Dictionaries')}
            breadcrumbs={[{ label: t('系统管理', 'System') }, { label: t('数据字典', 'Dictionaries') }]}
            actions={
                <Can permission="admin.dicts.create">
                    <Button onClick={openCreateType}>
                        <Plus className="size-4" />
                        {t('新增字典类型', 'New Dict Type')}
                    </Button>
                </Can>
            }
        >
            <div className="grid gap-5 lg:grid-cols-12">
                {/* Left Column: Dictionary Types */}
                <Card className="lg:col-span-4">
                    <CardHeader>
                        <CardTitle>{t('字典目录', 'Dictionary Catalog')}</CardTitle>
                        <CardDescription>
                            {t('点击左侧字典编码以管理右侧枚举键值', 'Select a dictionary to manage its enum options')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {dictTypes.map((dt) => {
                            const selected = activeType?.id === dt.id;
                            const displayName = locale === 'en' && dt.name_en ? dt.name_en : dt.name;
                            return (
                                <div
                                    key={dt.id}
                                    onClick={() => setSelectedTypeId(dt.id)}
                                    className={cn(
                                        'flex cursor-pointer items-center justify-between rounded-xl border p-3 transition-all',
                                        selected
                                            ? 'border-brand bg-brand-soft text-brand shadow-2xs'
                                            : 'border-zinc-200/80 bg-white hover:border-zinc-300 hover:bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:bg-zinc-800/60',
                                    )}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 text-xs font-semibold">
                                            <BookOpen className="size-3.5 shrink-0" />
                                            <span className="truncate">{displayName}</span>
                                        </div>
                                        <div className="mt-1 flex items-center gap-2 font-mono text-[11px] opacity-75">
                                            <span>{dt.code}</span>
                                            <span>·</span>
                                            <span>
                                                {dt.items?.length ?? 0} {t('项', 'items')}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                        <Can permission="admin.dicts.update">
                                            <button
                                                type="button"
                                                onClick={() => openEditType(dt)}
                                                className="cursor-pointer rounded-md p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                                            >
                                                <Pencil className="size-3.5" />
                                            </button>
                                        </Can>
                                        <Can permission="admin.dicts.delete">
                                            <button
                                                type="button"
                                                onClick={() => setDeletingType(dt)}
                                                className="cursor-pointer rounded-md p-1 text-red-500 opacity-75 hover:bg-red-500/10 hover:opacity-100"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </Can>
                                    </div>
                                </div>
                            );
                        })}
                        {dictTypes.length === 0 && (
                            <EmptyState icon={BookOpen} title={t('暂无字典类型', 'No dictionary types yet')} />
                        )}
                    </CardContent>
                </Card>

                {/* Right Column: Dictionary Items */}
                <Card className="lg:col-span-8">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>
                                {activeType
                                    ? `${locale === 'en' && activeType.name_en ? activeType.name_en : activeType.name} (${activeType.code})`
                                    : t('字典枚举项', 'Dictionary Items')}
                            </CardTitle>
                            <CardDescription>
                                {activeType?.description ||
                                    t(
                                        '管理该字典下的状态值、展示文案与徽标配色',
                                        'Manage option labels, values, and badge colors',
                                    )}
                            </CardDescription>
                        </div>
                        {activeType && (
                            <Can permission="admin.dicts.create">
                                <Button size="sm" variant="soft" onClick={openCreateItem}>
                                    <Plus className="size-3.5" />
                                    {t('添加字典项', 'Add Item')}
                                </Button>
                            </Can>
                        )}
                    </CardHeader>
                    <CardContent>
                        {activeItems.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-zinc-200/80 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                            <th className="py-2.5 pr-3 font-medium">{t('徽标预览', 'Preview')}</th>
                                            <th className="px-3 py-2.5 font-medium">
                                                {t('存储键值 (Value)', 'Value')}
                                            </th>
                                            <th className="px-3 py-2.5 font-medium">
                                                {t('双语标签', 'ZH / EN Label')}
                                            </th>
                                            <th className="px-3 py-2.5 font-medium">{t('排序', 'Sort')}</th>
                                            <th className="px-3 py-2.5 font-medium">{t('状态', 'Status')}</th>
                                            <th className="py-2.5 pl-3 text-right font-medium">
                                                {t('操作', 'Actions')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                                        {activeItems.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="text-xs transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35"
                                            >
                                                <td className="py-3.5 pr-3">
                                                    <Badge variant={item.color} dot>
                                                        {locale === 'en' && item.label_en ? item.label_en : item.label}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono font-medium dark:bg-zinc-800">
                                                        {item.value}
                                                    </code>
                                                </td>
                                                <td className="px-3 py-3.5 text-zinc-600 dark:text-zinc-400">
                                                    {item.label}
                                                    {item.label_en ? ` / ${item.label_en}` : ''}
                                                </td>
                                                <td className="px-3 py-3.5 font-mono text-zinc-500">{item.sort}</td>
                                                <td className="px-3 py-3.5">
                                                    <Badge
                                                        dot
                                                        variant={item.status === 'active' ? 'success' : 'destructive'}
                                                    >
                                                        {item.status === 'active'
                                                            ? t('启用', 'Active')
                                                            : t('禁用', 'Disabled')}
                                                    </Badge>
                                                </td>
                                                <td className="py-3.5 pl-3 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Can permission="admin.dicts.update">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => openEditItem(item)}
                                                            >
                                                                <Pencil className="size-3.5" />
                                                            </Button>
                                                        </Can>
                                                        <Can permission="admin.dicts.delete">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => setDeletingItem(item)}
                                                                className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </Button>
                                                        </Can>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <EmptyState
                                icon={BookOpen}
                                title={t('当前字典下暂无枚举项', 'No items in this dictionary')}
                            />
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Type Modal */}
            <Modal
                open={typeModalOpen}
                onClose={() => setTypeModalOpen(false)}
                title={
                    editingType ? t('编辑字典类型', 'Edit Dictionary Type') : t('新增字典类型', 'New Dictionary Type')
                }
            >
                <form onSubmit={submitType} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="dt-name">{t('中文名称', 'Name (ZH)')}</Label>
                            <Input
                                id="dt-name"
                                value={typeForm.data.name}
                                onChange={(e) => typeForm.setData('name', e.target.value)}
                                placeholder="例如: 订单状态"
                            />
                            <FieldError message={typeForm.errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="dt-name-en">{t('英文名称', 'Name (EN)')}</Label>
                            <Input
                                id="dt-name-en"
                                value={typeForm.data.name_en}
                                onChange={(e) => typeForm.setData('name_en', e.target.value)}
                                placeholder="e.g. Order Status"
                            />
                        </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="dt-code">{t('字典编码 (Code)', 'Unique Code')}</Label>
                            <Input
                                id="dt-code"
                                value={typeForm.data.code}
                                onChange={(e) => typeForm.setData('code', e.target.value)}
                                placeholder="e.g. order_status"
                            />
                            <FieldError message={typeForm.errors.code} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="dt-status">{t('状态', 'Status')}</Label>
                            <Select
                                id="dt-status"
                                value={typeForm.data.status}
                                onChange={(e) => typeForm.setData('status', e.target.value as AdminStatus)}
                            >
                                <option value="active">{t('启用', 'Active')}</option>
                                <option value="disabled">{t('禁用', 'Disabled')}</option>
                            </Select>
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="dt-desc">{t('备注说明', 'Description')}</Label>
                        <Input
                            id="dt-desc"
                            value={typeForm.data.description}
                            onChange={(e) => typeForm.setData('description', e.target.value)}
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setTypeModalOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={typeForm.processing}>
                            {t('保存', 'Save')}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Item Modal */}
            <Modal
                open={itemModalOpen}
                onClose={() => setItemModalOpen(false)}
                title={editingItem ? t('编辑字典项', 'Edit Dictionary Item') : t('新增字典项', 'New Dictionary Item')}
            >
                <form onSubmit={submitItem} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="di-label">{t('中文展示文案', 'Label (ZH)')}</Label>
                            <Input
                                id="di-label"
                                value={itemForm.data.label}
                                onChange={(e) => itemForm.setData('label', e.target.value)}
                                placeholder="例如: 已支付"
                            />
                            <FieldError message={itemForm.errors.label} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="di-label-en">{t('英文展示文案', 'Label (EN)')}</Label>
                            <Input
                                id="di-label-en"
                                value={itemForm.data.label_en}
                                onChange={(e) => itemForm.setData('label_en', e.target.value)}
                                placeholder="e.g. Paid"
                            />
                        </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="di-val">{t('存储键值 (Value)', 'Value')}</Label>
                            <Input
                                id="di-val"
                                value={itemForm.data.value}
                                onChange={(e) => itemForm.setData('value', e.target.value)}
                                placeholder="e.g. paid"
                            />
                            <FieldError message={itemForm.errors.value} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="di-color">{t('徽标配色', 'Badge Style')}</Label>
                            <Select
                                id="di-color"
                                value={itemForm.data.color}
                                onChange={(e) => itemForm.setData('color', e.target.value as BadgeColor)}
                            >
                                <option value="default">Brand Accent</option>
                                <option value="secondary">Secondary (Neutral)</option>
                                <option value="success">Success (Emerald)</option>
                                <option value="warning">Warning (Amber)</option>
                                <option value="destructive">Destructive (Rose)</option>
                                <option value="outline">Outline</option>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="di-sort">{t('排序', 'Sort')}</Label>
                            <Input
                                id="di-sort"
                                type="number"
                                value={itemForm.data.sort}
                                onChange={(e) => itemForm.setData('sort', Number(e.target.value) || 0)}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setItemModalOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={itemForm.processing}>
                            {t('保存字典项', 'Save Item')}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deletingType)}
                onClose={() => setDeletingType(null)}
                title={t('确认删除字典类型', 'Delete Dictionary Type')}
                description={t(
                    `确定要删除字典「${deletingType?.name ?? ''} (${deletingType?.code ?? ''})」及其全部枚举项吗？`,
                    `Delete dictionary "${deletingType?.code ?? ''}" and all its enum items?`,
                )}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeletingType(null)}>
                        {t('取消', 'Cancel')}
                    </Button>
                    <Button variant="destructive" onClick={confirmDeleteType}>
                        {t('确认删除', 'Delete')}
                    </Button>
                </div>
            </Modal>

            <Modal
                open={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                title={t('确认删除字典项', 'Delete Dictionary Item')}
                description={t(
                    `确定要删除枚举项「${deletingItem?.label ?? ''} (${deletingItem?.value ?? ''})」吗？`,
                    `Delete enum item "${deletingItem?.value ?? ''}"?`,
                )}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeletingItem(null)}>
                        {t('取消', 'Cancel')}
                    </Button>
                    <Button variant="destructive" onClick={confirmDeleteItem}>
                        {t('确认删除', 'Delete')}
                    </Button>
                </div>
            </Modal>
        </AdminLayout>
    );
}
