import { Check, FileText, Upload } from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';

import { Button, Input, Modal } from '@/components/ui/primitives';
import { useI18n } from '@/lib/i18n';
import { xsrfHeaders } from '@/lib/utils';
import type { Paginated } from '@/types/admin';

export interface MediaAttachmentItem {
    id: number;
    disk?: string;
    category: string;
    original_name: string;
    path: string;
    url: string;
    mime_type: string;
    extension: string;
    size_bytes: number;
    is_image: boolean;
    uploader_name: string;
    created_at: string;
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaPickerModal({
    open,
    onClose,
    onSelect,
    imagesOnly = false,
}: {
    open: boolean;
    onClose: () => void;
    onSelect: (item: MediaAttachmentItem) => void;
    imagesOnly?: boolean;
}) {
    const { t } = useI18n();
    const [items, setItems] = useState<MediaAttachmentItem[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const loadMedia = useCallback(
        async (keyword: string) => {
            setLoading(true);
            try {
                const params = new URLSearchParams({ json: '1', per_page: '24' });
                if (keyword) {
                    params.set('search', keyword);
                }
                if (imagesOnly) {
                    params.set('kind', 'image');
                }
                const resp = await fetch(`/admin/media?${params.toString()}`, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (resp.ok) {
                    const data = (await resp.json()) as Paginated<MediaAttachmentItem>;
                    setItems(data.data);
                }
            } finally {
                setLoading(false);
            }
        },
        [imagesOnly],
    );

    useEffect(() => {
        if (open) {
            setSelectedId(null);
            void loadMedia('');
        }
    }, [open, loadMedia]);

    const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('category', 'default');
            const resp = await fetch('/admin/media?picker=1', {
                method: 'POST',
                body: fd,
                credentials: 'same-origin',
                headers: { Accept: 'application/json', ...xsrfHeaders() },
            });
            if (resp.ok) {
                const created = (await resp.json()) as MediaAttachmentItem;
                setItems((prev) => [created, ...prev]);
                setSelectedId(created.id);
            }
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const selectedItem = items.find((i) => i.id === selectedId) ?? null;

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={t('选择或上传媒体文件', 'Select or Upload Media')}
            description={t(
                '从媒体库挑选已有文件，或直接上传新文件后立即引用。',
                'Choose an existing asset or upload a new file directly.',
            )}
            maxWidth="max-w-3xl"
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-1 items-center gap-2">
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void loadMedia(search);
                                }
                            }}
                            placeholder={t('按文件名搜索...', 'Search filename...')}
                            className="max-w-xs"
                        />
                        <Button variant="secondary" size="sm" onClick={() => void loadMedia(search)}>
                            {t('搜索', 'Search')}
                        </Button>
                    </div>
                    <div>
                        <Button size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                            <Upload className="size-3.5" />
                            {uploading ? t('上传中...', 'Uploading...') : t('上传新文件', 'Upload File')}
                        </Button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept={imagesOnly ? 'image/*' : undefined}
                            className="hidden"
                            onChange={(e) => void handleUpload(e)}
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="py-12 text-center text-xs text-zinc-400">{t('加载中...', 'Loading...')}</div>
                ) : (
                    <div className="grid max-h-80 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
                        {items.map((item) => {
                            const active = item.id === selectedId;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setSelectedId(item.id)}
                                    className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition ${
                                        active
                                            ? 'border-brand ring-2 ring-brand/25'
                                            : 'border-zinc-200 hover:border-brand-border dark:border-zinc-800 dark:hover:border-brand-border'
                                    }`}
                                >
                                    <div className="flex aspect-video w-full items-center justify-center bg-zinc-100 dark:bg-zinc-800/80">
                                        {item.is_image ? (
                                            <img
                                                src={item.url}
                                                alt={item.original_name}
                                                className="size-full object-cover"
                                            />
                                        ) : (
                                            <FileText className="size-7 text-zinc-400" />
                                        )}
                                    </div>
                                    <div className="p-2">
                                        <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                                            {item.original_name}
                                        </p>
                                        <p className="text-[10px] text-zinc-400">{formatBytes(item.size_bytes)}</p>
                                    </div>
                                    {active && (
                                        <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-brand-fg shadow-xs">
                                            <Check className="size-3" />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                        {items.length === 0 && (
                            <div className="col-span-full py-10 text-center text-xs text-zinc-400">
                                {t('媒体库暂无文件，点击右上角上传。', 'No files found. Upload one to get started.')}
                            </div>
                        )}
                    </div>
                )}

                <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <Button variant="outline" onClick={onClose}>
                        {t('取消', 'Cancel')}
                    </Button>
                    <Button
                        disabled={!selectedItem}
                        onClick={() => {
                            if (selectedItem) {
                                onSelect(selectedItem);
                                onClose();
                            }
                        }}
                    >
                        {t('确认选择', 'Use Selected')}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
