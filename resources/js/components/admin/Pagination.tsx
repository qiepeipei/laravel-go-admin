import { Link } from '@inertiajs/react';

import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types/admin';

export function Pagination<T>({ meta }: { meta: Paginated<T> }) {
    const { locale, t } = useI18n();

    if (meta.last_page <= 1 && meta.total <= meta.per_page) {
        return (
            <div className="flex items-center justify-between border-t border-zinc-100 px-1 pt-3.5 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
                <span>{t(`共 ${meta.total} 条记录`, `${meta.total} total records`)}</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-100 pt-4 sm:flex-row dark:border-zinc-800/80">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {locale === 'zh' ? (
                    <>
                        共 <span className="font-semibold text-zinc-900 dark:text-zinc-100">{meta.total}</span> 条记录 ·
                        第 {meta.current_page} / {meta.last_page} 页
                    </>
                ) : (
                    <>
                        Total <span className="font-semibold text-zinc-900 dark:text-zinc-100">{meta.total}</span> ·
                        Page {meta.current_page} of {meta.last_page}
                    </>
                )}
            </p>
            <nav className="flex flex-wrap items-center gap-1">
                {meta.links.map((link, idx) => {
                    const prevText = locale === 'zh' ? '上一页' : 'Prev';
                    const nextText = locale === 'zh' ? '下一页' : 'Next';
                    const label = link.label
                        .replace('&laquo; Previous', prevText)
                        .replace('Next &raquo;', nextText)
                        .replace('« Previous', prevText)
                        .replace('Next »', nextText);

                    if (!link.url) {
                        return (
                            <span
                                key={idx}
                                className="inline-flex h-8 items-center rounded-lg border border-transparent px-2.5 text-xs text-zinc-400 dark:text-zinc-600"
                            >
                                {label}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={idx}
                            href={link.url}
                            preserveScroll
                            className={cn(
                                'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition-all',
                                link.active
                                    ? 'border-brand bg-brand text-brand-fg shadow-xs'
                                    : 'border-zinc-200/90 bg-white text-zinc-700 hover:border-brand-border hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800',
                            )}
                        >
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
