import { router, useForm } from '@inertiajs/react';
import { Lock, Plus, Save, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

import {
    Badge,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    FieldError,
    Input,
    Label,
    Modal,
    Select,
} from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';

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
        { key: 'basic' as const, label: t('基础站点设置', 'Basic Site') },
        { key: 'security' as const, label: t('安全与限流策略', 'Security & Rate Limit') },
        { key: 'upload' as const, label: t('上传与媒体策略', 'Upload Rules') },
        { key: 'custom' as const, label: t('自定义扩展参数', 'Custom Keys') },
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

    const handleDelete = (id: number) => {
        router.delete(`/admin/settings/${id}`, { preserveScroll: true });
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
            {/* Group Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                {groups.map((g) => {
                    const count = settings.filter((s) => s.group_key === g.key).length;
                    const active = activeGroup === g.key;
                    return (
                        <button
                            key={g.key}
                            type="button"
                            onClick={() => setActiveGroup(g.key)}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                                active
                                    ? 'bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900'
                                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                            }`}
                        >
                            <span>{g.label}</span>
                            <span className="rounded-full bg-black/10 px-1.5 py-0.2 text-[10px] dark:bg-white/15">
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
                            '保存后自动刷新缓存并立即对全站标题、登录限流阈值与媒体上传大小限制生效；加密项采用 AES-256 落库保护。',
                            'Changes flush the settings cache immediately and take effect across branding, login throttling, and upload limits. Secret fields are AES-256 encrypted at rest.',
                        )}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSaveBatch} className="space-y-5">
                        {currentItems.map((item) => {
                            const displayLabel = locale === 'en' && item.label_en ? item.label_en : item.label;
                            const val = values[item.key] ?? '';

                            return (
                                <div
                                    key={item.id}
                                    className="grid gap-2 border-b border-zinc-100 pb-4 last:border-none sm:grid-cols-3 sm:items-start dark:border-zinc-800/70"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <Label htmlFor={`cfg-${item.key}`}>{displayLabel}</Label>
                                            {item.is_encrypted && (
                                                <Badge variant="warning" className="gap-1">
                                                    <Lock className="size-2.5" /> AES-256
                                                </Badge>
                                            )}
                                        </div>
                                        <div>
                                            <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                                {item.key}
                                            </code>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 sm:col-span-2">
                                        <div className="flex-1">
                                            {item.type === 'boolean' ? (
                                                <Select
                                                    id={`cfg-${item.key}`}
                                                    value={val === 'true' ? 'true' : 'false'}
                                                    onChange={(e) =>
                                                        setValues((prev) => ({
                                                            ...prev,
                                                            [item.key]: e.target.value,
                                                        }))
                                                    }
                                                >
                                                    <option value="true">{t('开启 (true)', 'Enabled (true)')}</option>
                                                    <option value="false">
                                                        {t('关闭 (false)', 'Disabled (false)')}
                                                    </option>
                                                </Select>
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
                                                    className="flex w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm shadow-2xs focus-visible:border-zinc-400 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-950"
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
                                                    onClick={() => handleDelete(item.id)}
                                                    className="text-red-600 hover:text-red-700"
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
                            <p className="py-8 text-center text-xs text-zinc-400">
                                {t('当前分组暂无配置项，可点击右上角新增。', 'No settings in this group yet.')}
                            </p>
                        )}

                        {currentItems.length > 0 && (
                            <Can permission="admin.settings.update">
                                <div className="flex justify-end pt-2">
                                    <Button type="submit" disabled={saving}>
                                        <Save className="size-4" />
                                        {saving ? t('正在保存...', 'Saving...') : t('保存当前配置', 'Save Settings')}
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
                                <option value="boolean">Boolean</option>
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
        </AdminLayout>
    );
}
