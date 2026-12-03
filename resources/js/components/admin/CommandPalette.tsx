import { router } from '@inertiajs/react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, CornerDownLeft, Languages, Moon, Palette, Search, Sun, UserCircle2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { IconView } from '@/components/admin/IconView';
import { ACCENT_PRESETS, useAdmin, useTheme } from '@/hooks/use-admin';
import { resolveMenuTitle, useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AdminMenuNode } from '@/types/admin';

interface CommandEntry {
    id: string;
    label: string;
    subLabel: string;
    keywords: string;
    iconName?: string | null;
    customIcon?: 'theme' | 'locale' | 'profile' | 'accent';
    swatch?: string;
    run: () => void;
}

function flattenMenus(
    nodes: AdminMenuNode[],
    locale: 'zh' | 'en',
    ancestorsZh: string[] = [],
    ancestorsEn: string[] = [],
): CommandEntry[] {
    const entries: CommandEntry[] = [];
    for (const node of nodes) {
        const titleZh = node.title;
        const titleEn = resolveMenuTitle(node, 'en');
        const nextZh = [...ancestorsZh, titleZh];
        const nextEn = [...ancestorsEn, titleEn];

        if (node.path && node.type === 'menu') {
            const targetPath = node.path;
            entries.push({
                id: `menu-${node.id}`,
                label: locale === 'zh' ? titleZh : titleEn,
                subLabel: locale === 'zh' ? nextZh.join(' / ') : nextEn.join(' / '),
                keywords: `${nextZh.join(' ')} ${nextEn.join(' ')} ${targetPath}`.toLowerCase(),
                iconName: node.icon,
                run: () => router.visit(targetPath),
            });
        }
        if (node.children.length > 0) {
            entries.push(...flattenMenus(node.children, locale, nextZh, nextEn));
        }
    }
    return entries;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { menus } = useAdmin();
    const { theme, toggleTheme, setAccent } = useTheme();
    const { locale, toggleLocale, t } = useI18n();
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            setQuery('');
            setActiveIndex(0);
            window.setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [open]);

    const allItems = useMemo<CommandEntry[]>(() => {
        const navItems = flattenMenus(menus, locale);
        const accentActions: CommandEntry[] = ACCENT_PRESETS.map((preset) => ({
            id: `accent-${preset.key}`,
            label: locale === 'zh' ? `切换品牌色：${preset.labelZh}` : `Set Brand Accent: ${preset.labelEn}`,
            subLabel: t('个性化主题色系统', 'Brand Color Preset'),
            keywords: `accent color theme 主题 配色 ${preset.key} ${preset.labelZh} ${preset.labelEn}`.toLowerCase(),
            customIcon: 'accent',
            swatch: preset.swatch,
            run: () => setAccent(preset.key),
        }));

        const quickActions: CommandEntry[] = [
            {
                id: 'action-profile',
                label: t('个人中心与多端会话', 'Profile & Active Sessions'),
                subLabel: '/admin/profile',
                keywords: 'profile security password session 个人中心 密码 会话 踢出',
                customIcon: 'profile',
                run: () => router.visit('/admin/profile'),
            },
            {
                id: 'action-theme',
                label:
                    theme === 'dark'
                        ? t('切换为浅色模式', 'Switch to Light Mode')
                        : t('切换为深色模式', 'Switch to Dark Mode'),
                subLabel: t('外观偏好设置', 'Appearance Preference'),
                keywords: 'theme dark light mode 深色 浅色 暗黑 主题',
                customIcon: 'theme',
                run: () => toggleTheme(),
            },
            {
                id: 'action-locale',
                label: locale === 'zh' ? 'Switch Language to English' : '切换界面语言为简体中文',
                subLabel: 'i18n / Language',
                keywords: 'language english chinese locale 语言 中文 英文 切换',
                customIcon: 'locale',
                run: () => toggleLocale(),
            },
            ...accentActions,
        ];
        return [...navItems, ...quickActions];
    }, [menus, locale, theme, toggleTheme, toggleLocale, setAccent, t]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return allItems;
        }
        return allItems.filter((item) => item.keywords.includes(q) || item.label.toLowerCase().includes(q));
    }, [allItems, query]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
        } else if (e.key === 'Enter' && filtered[activeIndex]) {
            e.preventDefault();
            const target = filtered[activeIndex];
            onClose();
            target.run();
        }
    };

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className="animate-modal-overlay fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px]" />
                <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[13vh]">
                    <Dialog.Content
                        onKeyDown={handleKeyDown}
                        className="animate-modal-content relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200/90 bg-white/98 shadow-2xl backdrop-blur-xl focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/98"
                    >
                        <Dialog.Title className="sr-only">{t('全局命令面板', 'Command Palette')}</Dialog.Title>
                        <Dialog.Description className="sr-only">
                            {t('快速搜索菜单路由与快捷动作', 'Search navigation routes and quick actions')}
                        </Dialog.Description>
                        <div className="h-1 w-full bg-gradient-to-r from-brand via-brand/60 to-transparent" />
                        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3.5 dark:border-zinc-800">
                            <Search className="size-4 shrink-0 text-brand" />
                            <input
                                ref={inputRef}
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={t(
                                    '输入菜单名称、路径、主题色或快捷指令...',
                                    'Type a menu, route, theme color, or command...',
                                )}
                                className="w-full bg-transparent text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-50"
                            />
                            <kbd className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                                ESC
                            </kbd>
                        </div>

                        <div className="max-h-84 overflow-y-auto p-2">
                            {filtered.map((item, idx) => {
                                const selected = idx === activeIndex;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        onClick={() => {
                                            onClose();
                                            item.run();
                                        }}
                                        className={cn(
                                            'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                                            selected
                                                ? 'bg-brand text-brand-fg shadow-xs'
                                                : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70',
                                        )}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div
                                                className={cn(
                                                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                                                    selected
                                                        ? 'bg-white/18 text-brand-fg'
                                                        : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
                                                )}
                                            >
                                                {item.customIcon === 'theme' ? (
                                                    theme === 'dark' ? (
                                                        <Sun className="size-4" />
                                                    ) : (
                                                        <Moon className="size-4" />
                                                    )
                                                ) : item.customIcon === 'locale' ? (
                                                    <Languages className="size-4" />
                                                ) : item.customIcon === 'profile' ? (
                                                    <UserCircle2 className="size-4" />
                                                ) : item.customIcon === 'accent' ? (
                                                    item.swatch ? (
                                                        <span
                                                            className="size-3.5 rounded-full ring-2 ring-white/80"
                                                            style={{ backgroundColor: item.swatch }}
                                                        />
                                                    ) : (
                                                        <Palette className="size-4" />
                                                    )
                                                ) : (
                                                    <IconView name={item.iconName} className="size-4" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="truncate text-xs font-semibold">{item.label}</div>
                                                <div
                                                    className={cn(
                                                        'truncate text-[11px]',
                                                        selected
                                                            ? 'text-brand-fg/75'
                                                            : 'text-zinc-400 dark:text-zinc-500',
                                                    )}
                                                >
                                                    {item.subLabel}
                                                </div>
                                            </div>
                                        </div>
                                        {selected ? (
                                            <CornerDownLeft className="size-3.5 shrink-0 opacity-85" />
                                        ) : (
                                            <ArrowRight className="size-3.5 shrink-0 opacity-30" />
                                        )}
                                    </button>
                                );
                            })}

                            {filtered.length === 0 && (
                                <div className="py-10 text-center text-xs text-zinc-400">
                                    {t('未找到匹配的菜单或命令', 'No matching menus or commands found')}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/80 px-4 py-2 text-[11px] text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <span>
                                ↑↓ {t('上下导航', 'Navigate')} · Enter {t('执行指令', 'Execute')}
                            </span>
                            <span className="font-mono">Ctrl / ⌘ + K</span>
                        </div>
                    </Dialog.Content>
                </div>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
