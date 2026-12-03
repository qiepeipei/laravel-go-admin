import { router, useForm } from '@inertiajs/react';
import { Globe, Lock, Plus, Save, ShieldCheck, Sliders, Trash2, UploadCloud } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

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
    Switch,
} from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface SettingItem {
    id: number;
    group_key: 'basic' | 'security' | 'upload' | 'custom';
    key: string;
    label: string;
    label_en: string | null;
    type: 'text' | 'textarea' | 'number' | 'boolean' | 'secret';
    value: string;
    is_encrypted: boolean;
    is_builtin: boolean;
    has_secret: boolean;
    sort: number;
}

export default function SettingsIndex({ settings }: { settings: SettingItem[] }) {
    const { locale, t } = useI18n();
    const [activeGroup, setActiveGroup] = useState<'basic' | 'security' | 'upload' | 'custom'>('basic');
    const [values, setValues] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [deletingItem, setDeletingItem] = useState<SettingItem | null>(null);

    useEffect(() => {
        const map: Record<string, string> = {};
        for (const item of settings) {
            map[item.key] = item.value;
        }
        setValues(map);
    }, [settings]);

    const createForm = useForm({
        group_key: 'custom',
        key: '',
        label: '',
        label_en: '',
        type: 'text',
        value: '',
        sort: 50,
    });

    const groups = [
        { key: 'basic' as const, label: t('基础站点设置', 'Basic Site'), icon: Globe },
        { key: 'security' as const, label: t('安全与限流策略', 'Security & Rate Limit'), icon: ShieldCheck },
        { key: 'upload' as const, label: t('上传与媒体策略', 'Upload Rules'), icon: UploadCloud },
        { key: 'custom' as const, label: t('自定义扩展参数', 'Custom Keys'), icon: Sliders },
    ];

    const currentItems = settings.filter((s) => s.group_key === activeGroup);

    const handleSaveBatch = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        router.put(
            '/admin/settings',
            { values },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    const handleCreate = (e: FormEvent) => {
        e.preventDefault();
        createForm.post('/admin/settings', {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                setCreateOpen(false);
            },
        });
    };

    const confirmDelete = () => {
        if (!deletingItem) {
            return;
        }
        router.delete(`/admin/settings/${deletingItem.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingItem(null),
        });
    };

    return (
        <AdminLayout
            title={t('系统动态配置', 'System Dynamic Settings')}
            breadcrumbs={[{ label: t('系统管理', 'System') }, { label: t('系统配置', 'Settings') }]}
            actions={
                <Can permission="admin.settings.update">
                    <Button variant="outline" onClick={() => setCreateOpen(true)}>
                        <Plus className="size-4" />
                        {t('新增自定义参数', 'New Setting')}
                    </Button>
                </Can>
            }
        >
            {/* Segmented Group Tabs */}
            <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-zinc-200/80 bg-zinc-100/80 p-1.5 dark:border-zinc-800 dark:bg-zinc-900/80">
                {groups.map((g) => {
                    const count = settings.filter((s) => s.group_key === g.key).length;
                    const active = activeGroup === g.key;
                    const Icon = g.icon;
                    return (
                        <button
                            key={g.key}
                            type="button"
                            onClick={() => setActiveGroup(g.key)}
                            className={cn(
                                'inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-all',
                                active
                                    ? 'bg-white text-brand shadow-xs dark:bg-zinc-800 dark:text-white'
                                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100',
                            )}
                        >
                            <Icon className={cn('size-3.5', active && 'text-brand')} />
                            <span>{g.label}</span>
                            <span
                                className={cn(
                                    'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
                                    active
                                        ? 'bg-brand-soft text-brand'
                                        : 'bg-zinc-200/70 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
                                )}
                            >
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>{groups.find((g) => g.key === activeGroup)?.label}</CardTitle>
                    <CardDescription>
                        {t(
                            '保存后自动刷新内存缓存并实时联动全站标题、登录限流阈值与媒体上传限制；敏感项采用 AES-256 加密落盘。',
                            'Changes flush the settings cache immediately and take effect across branding, login throttling, and upload limits. Secret fields are AES-256 encrypted at rest.',
                        )}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSaveBatch} className="space-y-1">
                        {currentItems.map((item) => {
                            const displayLabel = locale === 'en' && item.label_en ? item.label_en : item.label;
                            const val = values[item.key] ?? '';

                            return (
                                <div
                                    key={item.id}
                                    className="grid gap-3 rounded-xl px-3 py-4 transition-colors hover:bg-zinc-50/80 sm:grid-cols-12 sm:items-center dark:hover:bg-zinc-800/35"
                                >
                                    <div className="space-y-1 sm:col-span-5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Label
                                                htmlFor={`cfg-${item.key}`}
                                                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                                            >
                                                {displayLabel}
                                            </Label>
                                            {item.is_encrypted && (
                                                <Badge variant="warning" className="gap-1">
                                                    <Lock className="size-2.5" /> AES-256
                                                </Badge>
                                            )}
                                            {!item.is_builtin && (
                                                <Badge variant="outline">{t('自定义', 'Custom')}</Badge>
                                            )}
                                        </div>
                                        <div>
                                            <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                                {item.key}
                                            </code>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 sm:col-span-7">
                                        <div className="flex-1">
                                            {item.type === 'boolean' ? (
                                                <div className="flex items-center gap-3">
                                                    <Switch
                                                        id={`cfg-${item.key}`}
                                                        checked={val === 'true'}
                                                        onCheckedChange={(checked) =>
                                                            setValues((prev) => ({
                                                                ...prev,
                                                                [item.key]: checked ? 'true' : 'false',
                                                            }))
                                                        }
                                                    />
                                                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                                                        {val === 'true'
                                                            ? t('已开启 (true)', 'Enabled (true)')
                                                            : t('已关闭 (false)', 'Disabled (false)')}
                                                    </span>
                                                </div>
                                            ) : item.type === 'textarea' ? (
                                                <textarea
                                                    id={`cfg-${item.key}`}
                                                    rows={3}
                                                    value={val}
                                                    onChange={(e) =>
                                                        setValues((prev) => ({
                                                            ...prev,
                                                            [item.key]: e.target.value,
                                                        }))
                                                    }
                                                    className="flex w-full rounded-lg border border-zinc-200/90 bg-white px-3 py-2 text-sm shadow-2xs transition focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-950/80"
                                                />
                                            ) : (
                                                <Input
                                                    id={`cfg-${item.key}`}
                                                    type={
                                                        item.type === 'number'
                                                            ? 'number'
                                                            : item.type === 'secret'
                                                              ? 'password'
                                                              : 'text'
                                                    }
                                                    value={val}
                                                    onChange={(e) =>
                                                        setValues((prev) => ({
                                                            ...prev,
                                                            [item.key]: e.target.value,
                                                        }))
                                                    }
                                                />
                                            )}
                                        </div>

                                        {!item.is_builtin && (
                                            <Can permission="admin.settings.update">
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    onClick={() => setDeletingItem(item)}
                                                    className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                                                    title={t('删除配置项', 'Delete setting')}
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            </Can>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {currentItems.length === 0 && (
                            <EmptyState
                                icon={Sliders}
                                title={t('当前分组暂无配置参数', 'No settings in this group yet')}
                                description={t(
                                    '点击右上角「新增自定义参数」可随时扩展业务运行时键值。',
                                    'Click New Setting above to add custom runtime keys.',
                                )}
                            />
                        )}

                        {currentItems.length > 0 && (
                            <Can permission="admin.settings.update">
                                <div className="flex justify-end border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
                                    <Button type="submit" disabled={saving}>
                                        <Save className="size-4" />
                                        {saving ? t('正在保存...', 'Saving...') : t('保存当前分组配置', 'Save Changes')}
                                    </Button>
                                </div>
                            </Can>
                        )}
                    </form>
                </CardContent>
            </Card>

            {/* Create Custom Setting Modal */}
            <Modal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                title={t('新增自定义系统参数', 'Create Custom Setting')}
                description={t(
                    '业务代码可通过 settings.String(ctx, key, fallback) 零成本读取缓存值。',
                    'Read anywhere in Go via settings.String(ctx, key, fallback).',
                )}
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="cs-group">{t('所属分组', 'Group')}</Label>
                            <Select
                                id="cs-group"
                                value={createForm.data.group_key}
                                onChange={(e) => createForm.setData('group_key', e.target.value)}
                            >
                                <option value="custom">{t('自定义扩展 (custom)', 'Custom')}</option>
                                <option value="basic">{t('基础站点 (basic)', 'Basic')}</option>
                                <option value="security">{t('安全策略 (security)', 'Security')}</option>
                                <option value="upload">{t('上传配置 (upload)', 'Upload')}</option>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="cs-type">{t('值类型', 'Value Type')}</Label>
                            <Select
                                id="cs-type"
                                value={createForm.data.type}
                                onChange={(e) => createForm.setData('type', e.target.value)}
                            >
                                <option value="text">Text</option>
                                <option value="number">Number</option>
                                <option value="boolean">Boolean (Switch)</option>
                                <option value="textarea">Textarea</option>
                                <option value="secret">Secret (AES-256 Encrypted)</option>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="cs-key">{t('配置键名 (Key)', 'Setting Key')}</Label>
                        <Input
                            id="cs-key"
                            value={createForm.data.key}
                            onChange={(e) => createForm.setData('key', e.target.value)}
                            placeholder="e.g. webhook.feishu_secret"
                        />
                        <FieldError message={createForm.errors.key} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="cs-label">{t('中文名称', 'Label (ZH)')}</Label>
                            <Input
                                id="cs-label"
                                value={createForm.data.label}
                                onChange={(e) => createForm.setData('label', e.target.value)}
                                placeholder="例如: 飞书机器人密钥"
                            />
                            <FieldError message={createForm.errors.label} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="cs-label-en">{t('英文名称', 'Label (EN)')}</Label>
                            <Input
                                id="cs-label-en"
                                value={createForm.data.label_en}
                                onChange={(e) => createForm.setData('label_en', e.target.value)}
                                placeholder="e.g. Feishu Webhook Secret"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="cs-val">{t('初始值', 'Initial Value')}</Label>
                        <Input
                            id="cs-val"
                            type={createForm.data.type === 'secret' ? 'password' : 'text'}
                            value={createForm.data.value}
                            onChange={(e) => createForm.setData('value', e.target.value)}
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setCreateOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" disabled={createForm.processing}>
                            {t('创建配置项', 'Create')}
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                title={t('确认删除配置项', 'Delete Setting')}
                description={t(
                    `确定要删除自定义配置参数「${deletingItem?.key ?? ''}」吗？`,
                    `Delete custom setting "${deletingItem?.key ?? ''}"?`,
                )}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeletingItem(null)}>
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
