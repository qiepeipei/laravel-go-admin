import { router } from '@inertiajs/react';
import {
    Check,
    Cloud,
    Copy,
    ExternalLink,
    FileText,
    HardDrive,
    Image as ImageIcon,
    Search,
    Trash2,
    Upload,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';

import { type MediaAttachmentItem, formatBytes } from '@/components/admin/MediaPickerModal';
import { Pagination } from '@/components/admin/Pagination';
import { Badge, Button, Card, CardContent, EmptyState, Input, Modal, Select } from '@/components/ui/primitives';
import { Can } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/utils';
import type { Paginated } from '@/types/admin';

export default function MediaIndex({
    attachments,
    maxUploadKB,
    storageDriver = 'local',
    filters,
}: {
    attachments: Paginated<MediaAttachmentItem>;
    maxUploadKB: number;
    storageDriver?: 'local' | 's3';
    filters: { search: string; category: string; kind: string };
}) {
    const { t } = useI18n();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [search, setSearch] = useState(filters.search || '');
    const [category, setCategory] = useState(filters.category || '');
    const [kind, setKind] = useState(filters.kind || '');
    const [uploadCategory, setUploadCategory] = useState('default');
    const [uploading, setUploading] = useState(false);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [previewing, setPreviewing] = useState<MediaAttachmentItem | null>(null);
    const [deletingMedia, setDeletingMedia] = useState<MediaAttachmentItem | null>(null);

    const applyFilters = (overrides?: Partial<typeof filters>) => {
        router.get(
            '/admin/media',
            {
                search: overrides?.search ?? search,
                category: overrides?.category ?? category,
                kind: overrides?.kind ?? kind,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }
        setUploading(true);
        router.post(
            '/admin/media',
            { file, category: uploadCategory },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => {
                    setUploading(false);
                    if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                    }
                },
            },
        );
    };

    const copyUrl = async (item: MediaAttachmentItem) => {
        try {
            const fullUrl = item.url.startsWith('http') ? item.url : `${window.location.origin}${item.url}`;
            await navigator.clipboard.writeText(fullUrl);
            setCopiedId(item.id);
            window.setTimeout(() => setCopiedId(null), 2000);
        } catch {
            // ignore clipboard errors
        }
    };

    const confirmDelete = () => {
        if (!deletingMedia) {
            return;
        }
        router.delete(`/admin/media/${deletingMedia.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingMedia(null),
        });
    };

    return (
        <AdminLayout
            title={t('媒体文件库', 'Media Asset Library')}
            breadcrumbs={[{ label: t('系统管理', 'System') }, { label: t('媒体文件库', 'Media Library') }]}
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={storageDriver === 's3' ? 'default' : 'secondary'} className="h-8 gap-1.5 px-2.5">
                        {storageDriver === 's3' ? (
                            <>
                                <Cloud className="size-3.5" />
                                {t('当前直传: S3 / OSS', 'Active: S3 / OSS')}
                            </>
                        ) : (
                            <>
                                <HardDrive className="size-3.5" />
                                {t('当前存储: 本地磁盘', 'Active: Local Disk')}
                            </>
                        )}
                    </Badge>
                    <Can permission="admin.media.upload">
                        <div className="flex items-center gap-2">
                            <Select
                                value={uploadCategory}
                                onChange={(e) => setUploadCategory(e.target.value)}
                                className="h-9 w-36 text-xs"
                            >
                                <option value="default">{t('默认分类', 'Default')}</option>
                                <option value="banner">{t('横幅海报', 'Banner')}</option>
                                <option value="avatar">{t('头像素材', 'Avatar')}</option>
                                <option value="document">{t('文档附件', 'Document')}</option>
                            </Select>
                            <Button disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                <Upload className="size-4" />
                                {uploading
                                    ? t('正在上传...', 'Uploading...')
                                    : t(
                                          `上传文件 (≤${(maxUploadKB / 1024).toFixed(1)}MB)`,
                                          `Upload (≤${(maxUploadKB / 1024).toFixed(1)}MB)`,
                                      )}
                            </Button>
                            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
                        </div>
                    </Can>
                </div>
            }
        >
            <Card>
                <CardContent className="pt-5">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters();
                        }}
                        className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center"
                    >
                        <div className="relative flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-400" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={t('按原始文件名搜索...', 'Search original filename...')}
                                className="pl-9"
                            />
                        </div>
                        <Select
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                applyFilters({ category: e.target.value });
                            }}
                            className="sm:w-40"
                        >
                            <option value="">{t('全部分类', 'All Categories')}</option>
                            <option value="default">default</option>
                            <option value="banner">banner</option>
                            <option value="avatar">avatar</option>
                            <option value="document">document</option>
                        </Select>
                        <Select
                            value={kind}
                            onChange={(e) => {
                                setKind(e.target.value);
                                applyFilters({ kind: e.target.value });
                            }}
                            className="sm:w-40"
                        >
                            <option value="">{t('全部类型', 'All Types')}</option>
                            <option value="image">{t('图片素材', 'Images')}</option>
                            <option value="document">{t('其他文档', 'Documents')}</option>
                        </Select>
                        <Button type="submit" variant="secondary">
                            {t('筛选', 'Filter')}
                        </Button>
                    </form>

                    {/* Asset Grid */}
                    {attachments.data.length > 0 ? (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                            {attachments.data.map((item) => (
                                <div
                                    key={item.id}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/85 bg-white shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-border hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950/70"
                                >
                                    <div
                                        onClick={() => setPreviewing(item)}
                                        className="relative flex aspect-video cursor-pointer items-center justify-center overflow-hidden bg-zinc-100 dark:bg-zinc-900"
                                    >
                                        {item.is_image ? (
                                            <img
                                                src={item.url}
                                                alt={item.original_name}
                                                className="size-full object-cover transition duration-300 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="flex flex-col items-center gap-1.5 text-zinc-400">
                                                <div className="rounded-xl bg-brand-soft p-2.5 text-brand">
                                                    <FileText className="size-6" />
                                                </div>
                                                <span className="font-mono text-[11px] font-semibold uppercase">
                                                    {item.extension}
                                                </span>
                                            </div>
                                        )}
                                        <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between">
                                            <Badge variant="secondary" className="backdrop-blur-xs">
                                                {item.category}
                                            </Badge>
                                            {item.disk === 's3' && (
                                                <Badge variant="brand" className="gap-1">
                                                    <Cloud className="size-3" /> OSS
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
                                        <div>
                                            <p
                                                className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                                                title={item.original_name}
                                            >
                                                {item.original_name}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-zinc-400">
                                                {formatBytes(item.size_bytes)} · {item.uploader_name}
                                            </p>
                                        </div>

                                        <div className="flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
                                            <button
                                                type="button"
                                                onClick={() => void copyUrl(item)}
                                                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand transition hover:opacity-80"
                                            >
                                                {copiedId === item.id ? (
                                                    <>
                                                        <Check className="size-3.5 text-emerald-500" />
                                                        <span className="text-emerald-600">
                                                            {t('已复制', 'Copied')}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="size-3.5" />
                                                        <span>{t('复制外链', 'Copy URL')}</span>
                                                    </>
                                                )}
                                            </button>

                                            <div className="flex items-center gap-1">
                                                <a
                                                    href={item.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                                                    title={t('新窗口打开', 'Open in new tab')}
                                                >
                                                    <ExternalLink className="size-3.5" />
                                                </a>
                                                <Can permission="admin.media.delete">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingMedia(item)}
                                                        className="cursor-pointer rounded-md p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                                                        title={t('删除文件', 'Delete file')}
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                </Can>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyState
                            icon={ImageIcon}
                            title={t('媒体库暂无附件资产', 'Media library is empty')}
                            description={t(
                                '点击右上角「上传文件」即可将图片或文档托管至存储磁盘。',
                                'Click Upload above to add images or documents to storage.',
                            )}
                            action={
                                <Can permission="admin.media.upload">
                                    <Button variant="soft" size="sm" onClick={() => fileInputRef.current?.click()}>
                                        <Upload className="size-3.5" />
                                        {t('立即上传首个文件', 'Upload First Asset')}
                                    </Button>
                                </Can>
                            }
                        />
                    )}

                    <Pagination meta={attachments} />
                </CardContent>
            </Card>

            {/* Preview Modal */}
            <Modal
                open={Boolean(previewing)}
                onClose={() => setPreviewing(null)}
                title={previewing?.original_name || ''}
                description={
                    previewing
                        ? `${previewing.mime_type} · ${formatBytes(previewing.size_bytes)} · ${formatDateTime(previewing.created_at)}`
                        : ''
                }
                maxWidth="max-w-2xl"
            >
                {previewing && (
                    <div className="space-y-3">
                        {previewing.is_image ? (
                            <div className="flex max-h-96 items-center justify-center overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-950">
                                <img
                                    src={previewing.url}
                                    alt={previewing.original_name}
                                    className="max-h-96 object-contain"
                                />
                            </div>
                        ) : (
                            <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
                                {t(
                                    '非图片文档，请点击下方链接直接下载或查看。',
                                    'Document preview unavailable. Open URL below to download.',
                                )}
                            </div>
                        )}
                        <div className="flex items-center justify-between rounded-xl bg-zinc-100 px-3.5 py-2.5 font-mono text-xs dark:bg-zinc-800">
                            <span className="truncate">{previewing.url}</span>
                            <a
                                href={previewing.url}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-3 shrink-0 font-sans font-medium text-brand hover:underline"
                            >
                                {t('打开原文件 →', 'Open →')}
                            </a>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                open={Boolean(deletingMedia)}
                onClose={() => setDeletingMedia(null)}
                title={t('确认删除媒体文件', 'Delete Media File')}
                description={t(
                    `确定要永久删除文件「${deletingMedia?.original_name ?? ''}」吗？存储磁盘上的物理文件也将同步移除。`,
                    `Permanently delete "${deletingMedia?.original_name ?? ''}" from storage?`,
                )}
                maxWidth="max-w-md"
            >
                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => setDeletingMedia(null)}>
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
