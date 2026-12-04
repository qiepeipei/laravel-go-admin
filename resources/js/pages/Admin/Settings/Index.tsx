import { router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Cloud,
    Globe,
    HardDrive,
    Loader2,
    Lock,
    PlugZap,
    Plus,
    Save,
    ShieldCheck,
    Sliders,
    Trash2,
    UploadCloud,
    XCircle,
} from 'lucide-react';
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
import { cn, xsrfHeaders } from '@/lib/utils';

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

interface ProbeResponse {
    ok: boolean;
    message: string;
    result?: {
        endpoint: string;
        bucket: string;
        region: string;
        path_style: boolean;
        sample_url: string;
        latency_ms: number;
    };
}

const S3_DEDICATED_KEYS = new Set([
    'upload.driver',
    'upload.s3_endpoint',
    'upload.s3_bucket',
    'upload.s3_region',
    'upload.s3_access_key',
    'upload.s3_secret_key',
    'upload.s3_public_url',
    'upload.s3_path_style',
    'upload.s3_prefix',
]);

const CLOUD_PRESETS = [
    {
        id: 'r2',
        name: 'Cloudflare R2',
        region: 'auto',
        pathStyle: 'auto',
        endpointPlaceholder: 'https://<account_id>.r2.cloudflarestorage.com',
        publicUrlPlaceholder: 'https://pub-xxxx.r2.dev 或自定义 CDN 域名',
    },
    {
        id: 'aliyun',
        name: '阿里云 OSS',
        region: 'oss-cn-hangzhou',
        pathStyle: 'false',
        endpointPlaceholder: 'https://oss-cn-hangzhou.aliyuncs.com',
        publicUrlPlaceholder: 'https://cdn.example.com (可选)',
    },
    {
        id: 'tencent',
        name: '腾讯云 COS',
        region: 'ap-shanghai',
        pathStyle: 'false',
        endpointPlaceholder: 'https://cos.ap-shanghai.myqcloud.com',
        publicUrlPlaceholder: 'https://cdn.example.com (可选)',
    },
    {
        id: 'aws',
        name: 'AWS S3',
        region: 'us-east-1',
        pathStyle: 'false',
        endpointPlaceholder: '留空默认 AWS 官方端点，或填区域端点',
        publicUrlPlaceholder: 'https://d111111abcdef8.cloudfront.net (可选)',
    },
    {
        id: 'minio',
        name: 'MinIO / 自建 S3',
        region: 'us-east-1',
        pathStyle: 'true',
        endpointPlaceholder: 'http://127.0.0.1:9000',
        publicUrlPlaceholder: 'http://127.0.0.1:9000/<bucket> (可选)',
    },
] as const;

export default function SettingsIndex({ settings }: { settings: SettingItem[] }) {
    const { locale, t } = useI18n();
    const [activeGroup, setActiveGroup] = useState<'basic' | 'security' | 'upload' | 'custom'>('basic');
    const [values, setValues] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [testingS3, setTestingS3] = useState(false);
    const [probeState, setProbeState] = useState<ProbeResponse | null>(null);
    const [activePreset, setActivePreset] = useState<string>('r2');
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
        { key: 'upload' as const, label: t('上传与对象存储 (OSS)', 'Upload & S3 OSS'), icon: UploadCloud },
        { key: 'custom' as const, label: t('自定义扩展参数', 'Custom Keys'), icon: Sliders },
    ];

    const currentItems = settings.filter(
        (s) => s.group_key === activeGroup && !(activeGroup === 'upload' && S3_DEDICATED_KEYS.has(s.key)),
    );

    const setField = (key: string, val: string) => {
        setValues((prev) => ({ ...prev, [key]: val }));
    };

    // Smartly extract trailing "/<bucket>" when pasting Cloudflare R2 / MinIO console URLs.
    const handleEndpointBlur = () => {
        const raw = (values['upload.s3_endpoint'] ?? '').trim();
        if (!raw) {
            return;
        }
        try {
            const withProto = raw.includes('://') ? raw : `https://${raw}`;
            const u = new URL(withProto);
            const cleanPath = u.pathname.replace(/^\/+|\/+$/g, '');
            if (cleanPath && !cleanPath.includes('/')) {
                const existingBucket = (values['upload.s3_bucket'] ?? '').trim();
                if (!existingBucket || existingBucket.toLowerCase() === cleanPath.toLowerCase()) {
                    u.pathname = '';
                    setValues((prev) => ({
                        ...prev,
                        'upload.s3_endpoint': u.toString().replace(/\/+$/, ''),
                        'upload.s3_bucket': existingBucket || cleanPath,
                    }));
                }
            }
        } catch {
            // leave raw value for server-side validation
        }
    };

    const applyCloudPreset = (preset: (typeof CLOUD_PRESETS)[number]) => {
        setActivePreset(preset.id);
        setProbeState(null);
        setValues((prev) => ({
            ...prev,
            'upload.driver': 's3',
            'upload.s3_region': prev['upload.s3_region']?.trim() ? prev['upload.s3_region'] : preset.region,
            'upload.s3_path_style': preset.pathStyle,
        }));
    };

    const handleTestS3 = async () => {
        setTestingS3(true);
        setProbeState(null);
        try {
            const resp = await fetch('/admin/settings/test-s3', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...xsrfHeaders(),
                },
                body: JSON.stringify({
                    endpoint: values['upload.s3_endpoint'] ?? '',
                    bucket: values['upload.s3_bucket'] ?? '',
                    region: values['upload.s3_region'] ?? 'auto',
                    access_key: values['upload.s3_access_key'] ?? '',
                    secret_key: values['upload.s3_secret_key'] ?? '',
                    public_url: values['upload.s3_public_url'] ?? '',
                    path_style: values['upload.s3_path_style'] ?? 'auto',
                    prefix: values['upload.s3_prefix'] ?? '',
                }),
            });
            const data = (await resp.json()) as ProbeResponse;
            setProbeState(data);
        } catch {
            setProbeState({
                ok: false,
                message: t('网络请求异常，请检查服务是否在线。', 'Network error while testing S3 connection.'),
            });
        } finally {
            setTestingS3(false);
        }
    };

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

    const currentDriver = (values['upload.driver'] || 'local') === 's3' ? 's3' : 'local';
    const selectedPresetMeta = CLOUD_PRESETS.find((p) => p.id === activePreset) ?? CLOUD_PRESETS[0];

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
                        {activeGroup === 'upload'
                            ? t(
                                  '配置启用 S3 兼容对象存储后，全站所有文件上传接口（媒体库、管理员头像等）自动切流至云端 OSS，无需重启服务。',
                                  'Once S3-compatible OSS is enabled, all upload endpoints (media library, avatars, etc.) route through OSS immediately with zero restart.',
                              )
                            : t(
                                  '保存后自动刷新内存缓存并实时联动全站标题、登录限流阈值与媒体上传限制；敏感项采用 AES-256 加密落盘。',
                                  'Changes flush the settings cache immediately and take effect across branding, login throttling, and upload limits.',
                              )}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSaveBatch} className="space-y-6">
                        {/* Dedicated Universal S3 / OSS Workbench inside Upload Tab */}
                        {activeGroup === 'upload' && (
                            <div className="space-y-5 rounded-2xl border border-zinc-200/85 bg-zinc-50/60 p-5 dark:border-zinc-800 dark:bg-zinc-950/45">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                        {t('全局文件存储驱动 (upload.driver)', 'Global Upload Storage Driver')}
                                    </Label>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() => setField('upload.driver', 'local')}
                                            className={cn(
                                                'flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all',
                                                currentDriver === 'local'
                                                    ? 'border-brand bg-white ring-2 ring-brand/15 dark:bg-zinc-900'
                                                    : 'border-zinc-200/80 bg-white/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/40',
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl',
                                                    currentDriver === 'local'
                                                        ? 'bg-brand text-brand-fg'
                                                        : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800',
                                                )}
                                            >
                                                <HardDrive className="size-4.5" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                    <span>{t('本地公开磁盘 (Local)', 'Local Public Disk')}</span>
                                                    {currentDriver === 'local' && (
                                                        <Badge variant="success" dot>
                                                            {t('当前生效', 'Active')}
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                                    {t(
                                                        '存储在服务器 storage/app/public 目录，适合单机部署与本地开发。',
                                                        'Stores uploads in storage/app/public served under /storage.',
                                                    )}
                                                </p>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setField('upload.driver', 's3')}
                                            className={cn(
                                                'flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all',
                                                currentDriver === 's3'
                                                    ? 'border-brand bg-white ring-2 ring-brand/15 dark:bg-zinc-900'
                                                    : 'border-zinc-200/80 bg-white/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/40',
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl',
                                                    currentDriver === 's3'
                                                        ? 'bg-brand text-brand-fg'
                                                        : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800',
                                                )}
                                            >
                                                <Cloud className="size-4.5" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                    <span>{t('通用 S3 对象存储 (OSS)', 'S3-Compatible OSS')}</span>
                                                    {currentDriver === 's3' && (
                                                        <Badge variant="brand" dot>
                                                            {t('当前生效', 'Active')}
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                                    {t(
                                                        '兼容 Cloudflare R2、阿里云 OSS、腾讯云 COS、AWS S3、MinIO 等全部 S3 协议存储。',
                                                        'Works with Cloudflare R2, Aliyun OSS, Tencent COS, AWS S3, MinIO, and any S3 API.',
                                                    )}
                                                </p>
                                            </div>
                                        </button>
                                    </div>
                                </div>

                                {/* Multi-Cloud Provider Preset Pills */}
                                <div className="space-y-2 border-t border-zinc-200/70 pt-4 dark:border-zinc-800">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                                            {t(
                                                '云厂商快捷参数模板（底层统一标准 S3v4 签名协议）：',
                                                'Quick Cloud Provider Presets (Standard S3v4 Protocol):',
                                            )}
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {CLOUD_PRESETS.map((p) => (
                                                <button
                                                    key={p.id}
                                                    type="button"
                                                    onClick={() => applyCloudPreset(p)}
                                                    className={cn(
                                                        'cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition',
                                                        activePreset === p.id
                                                            ? 'border-brand bg-brand-soft text-brand'
                                                            : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
                                                    )}
                                                >
                                                    {p.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid gap-4 pt-2 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="s3-endpoint">
                                                {t('S3 API 服务端点 (Endpoint)', 'S3 API Endpoint')}
                                            </Label>
                                            <Input
                                                id="s3-endpoint"
                                                value={values['upload.s3_endpoint'] ?? ''}
                                                onChange={(e) => setField('upload.s3_endpoint', e.target.value)}
                                                onBlur={handleEndpointBlur}
                                                placeholder={selectedPresetMeta.endpointPlaceholder}
                                            />
                                            <p className="text-[11px] text-zinc-400">
                                                {t(
                                                    '支持直接粘贴末尾带 /bucket 的 R2 地址，系统会自动提取桶名并规范化端点。',
                                                    'Trailing /bucket paths from R2 dashboards are automatically extracted.',
                                                )}
                                            </p>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="s3-bucket">{t('存储桶名称 (Bucket)', 'Bucket Name')}</Label>
                                            <Input
                                                id="s3-bucket"
                                                value={values['upload.s3_bucket'] ?? ''}
                                                onChange={(e) => setField('upload.s3_bucket', e.target.value)}
                                                placeholder="e.g. wxwork"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="s3-ak">Access Key ID</Label>
                                            <Input
                                                id="s3-ak"
                                                value={values['upload.s3_access_key'] ?? ''}
                                                onChange={(e) => setField('upload.s3_access_key', e.target.value)}
                                                placeholder={t('填写 S3 API 访问密钥 ID', 'Enter S3 Access Key ID')}
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex items-center gap-2">
                                                <Label htmlFor="s3-sk">Secret Access Key</Label>
                                                <Badge variant="warning" className="gap-1">
                                                    <Lock className="size-2.5" /> AES-256
                                                </Badge>
                                            </div>
                                            <Input
                                                id="s3-sk"
                                                type="password"
                                                value={values['upload.s3_secret_key'] ?? ''}
                                                onChange={(e) => setField('upload.s3_secret_key', e.target.value)}
                                                placeholder={t(
                                                    '加密保存，不修改请保持掩码或留空',
                                                    'AES-256 encrypted at rest',
                                                )}
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="s3-pub-url">
                                                {t('公开访问域名 / CDN 域名 (Public URL)', 'Public Base / CDN URL')}
                                            </Label>
                                            <Input
                                                id="s3-pub-url"
                                                value={values['upload.s3_public_url'] ?? ''}
                                                onChange={(e) => setField('upload.s3_public_url', e.target.value)}
                                                placeholder={selectedPresetMeta.publicUrlPlaceholder}
                                            />
                                            <p className="text-[11px] text-zinc-400">
                                                {t(
                                                    '例如 R2 公开访问域名 https://pub-xxxx.r2.dev 或绑定的自定义加速域名。',
                                                    'e.g. https://pub-xxxx.r2.dev or your custom CDN domain.',
                                                )}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="s3-region">{t('区域 (Region)', 'Region')}</Label>
                                                <Input
                                                    id="s3-region"
                                                    value={values['upload.s3_region'] ?? 'auto'}
                                                    onChange={(e) => setField('upload.s3_region', e.target.value)}
                                                    placeholder="auto / us-east-1"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="s3-prefix">
                                                    {t('目录前缀 (可选)', 'Key Prefix (Optional)')}
                                                </Label>
                                                <Input
                                                    id="s3-prefix"
                                                    value={values['upload.s3_prefix'] ?? ''}
                                                    onChange={(e) => setField('upload.s3_prefix', e.target.value)}
                                                    placeholder="e.g. prod"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label htmlFor="s3-path-style">
                                                {t('S3 寻址风格 (Path-Style Mode)', 'Addressing Style')}
                                            </Label>
                                            <Select
                                                id="s3-path-style"
                                                value={values['upload.s3_path_style'] || 'auto'}
                                                onChange={(e) => setField('upload.s3_path_style', e.target.value)}
                                            >
                                                <option value="auto">
                                                    {t(
                                                        '智能自动适配 (推荐：R2 / MinIO 自动走 Path-Style，阿里云 / 腾讯云 / AWS 自动走虚拟主机域名)',
                                                        'Auto Detect (Recommended: Path-Style for R2/MinIO, Virtual-Hosted for OSS/COS/AWS)',
                                                    )}
                                                </option>
                                                <option value="true">
                                                    {t(
                                                        '强制路径风格 Path-Style (https://endpoint/bucket/key)',
                                                        'Force Path-Style (https://endpoint/bucket/key)',
                                                    )}
                                                </option>
                                                <option value="false">
                                                    {t(
                                                        '强制虚拟主机风格 Virtual-Hosted (https://bucket.endpoint/key)',
                                                        'Force Virtual-Hosted (https://bucket.endpoint/key)',
                                                    )}
                                                </option>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* Live Connection Probe Bar & Result */}
                                    <Can permission="admin.settings.update">
                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                            <Button
                                                type="button"
                                                variant="soft"
                                                size="sm"
                                                disabled={testingS3}
                                                onClick={() => void handleTestS3()}
                                            >
                                                {testingS3 ? (
                                                    <Loader2 className="size-3.5 animate-spin" />
                                                ) : (
                                                    <PlugZap className="size-3.5" />
                                                )}
                                                {testingS3
                                                    ? t('正在执行云端读写探针...', 'Probing bucket...')
                                                    : t('测试 S3 / OSS 连通性与读写', 'Test S3 Connection')}
                                            </Button>
                                            <span className="text-[11px] text-zinc-400">
                                                {t(
                                                    '点击测试会真实向存储桶写入并清理一个临时探针对象以验证签名与权限',
                                                    'Writes and deletes a temporary probe object to verify credentials',
                                                )}
                                            </span>
                                        </div>
                                    </Can>

                                    {probeState && (
                                        <div
                                            className={cn(
                                                'mt-2 rounded-xl border p-3.5 text-xs',
                                                probeState.ok
                                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                                                    : 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200',
                                            )}
                                        >
                                            <div className="flex items-center gap-2 font-semibold">
                                                {probeState.ok ? (
                                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                ) : (
                                                    <XCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                                                )}
                                                <span>{probeState.message}</span>
                                                {probeState.result && (
                                                    <Badge variant="success" className="ml-auto">
                                                        {probeState.result.latency_ms} ms
                                                    </Badge>
                                                )}
                                            </div>
                                            {probeState.result && (
                                                <div className="mt-2 space-y-1 font-mono text-[11px] opacity-85">
                                                    <div>
                                                        Bucket: {probeState.result.bucket} · Region:{' '}
                                                        {probeState.result.region} · PathStyle:{' '}
                                                        {String(probeState.result.path_style)}
                                                    </div>
                                                    <div className="truncate">
                                                        URL Preview: {probeState.result.sample_url}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Generic Setting Rows */}
                        <div className="space-y-1">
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
                                                                setField(item.key, checked ? 'true' : 'false')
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
                                                        onChange={(e) => setField(item.key, e.target.value)}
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
                                                        onChange={(e) => setField(item.key, e.target.value)}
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
                        </div>

                        {currentItems.length === 0 && activeGroup !== 'upload' && (
                            <EmptyState
                                icon={Sliders}
                                title={t('当前分组暂无配置参数', 'No settings in this group yet')}
                                description={t(
                                    '点击右上角「新增自定义参数」可随时扩展业务运行时键值。',
                                    'Click New Setting above to add custom runtime keys.',
                                )}
                            />
                        )}

                        {(currentItems.length > 0 || activeGroup === 'upload') && (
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
