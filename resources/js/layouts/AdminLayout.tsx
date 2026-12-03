import { Head, Link, router, usePage } from '@inertiajs/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Popover from '@radix-ui/react-popover';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    ChevronsUpDown,
    Languages,
    LogOut,
    Menu as MenuIcon,
    Moon,
    Palette,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Shield,
    Sparkles,
    Sun,
    UserCircle2,
    X,
    XCircle,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { CommandPalette } from '@/components/admin/CommandPalette';
import { IconView } from '@/components/admin/IconView';
import { Badge } from '@/components/ui/primitives';
import { ACCENT_PRESETS, useAdmin, useTheme } from '@/hooks/use-admin';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AdminMenuNode } from '@/types/admin';

interface BreadcrumbItem {
    label: string;
    href?: string;
}

function isPathActive(currentUrl: string, itemPath?: string | null): boolean {
    if (!itemPath) {
        return false;
    }
    const cleanUrl = currentUrl.split('?')[0].replace(/\/+$/, '') || '/';
    const cleanTarget = itemPath.replace(/\/+$/, '') || '/';
    if (cleanTarget === '/admin') {
        return cleanUrl === '/admin';
    }
    return cleanUrl === cleanTarget || cleanUrl.startsWith(`${cleanTarget}/`);
}

function hasActiveChild(currentUrl: string, node: AdminMenuNode): boolean {
    if (isPathActive(currentUrl, node.path)) {
        return true;
    }
    return node.children.some((c) => hasActiveChild(currentUrl, c));
}

export default function AdminLayout({
    title,
    breadcrumbs = [],
    actions,
    children,
}: {
    title: string;
    breadcrumbs?: BreadcrumbItem[];
    actions?: ReactNode;
    children: ReactNode;
}) {
    const page = usePage();
    const { user, menus, appName, copyright } = useAdmin();
    const { theme, setTheme, toggleTheme, accent, setAccent } = useTheme();
    const { locale, toggleLocale, t, menuTitle } = useI18n();
    const [collapsed, setCollapsed] = useState(() => {
        if (typeof window === 'undefined') {
            return false;
        }
        try {
            return localStorage.getItem('admin-sidebar-collapsed') === '1';
        } catch {
            return false;
        }
    });

    const toggleSidebarCollapsed = () => {
        setCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('admin-sidebar-collapsed', next ? '1' : '0');
            } catch {
                // ignore storage restrictions
            }
            return next;
        });
    };
    const [mobileOpen, setMobileOpen] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [openDirs, setOpenDirs] = useState<Record<number, boolean>>({});
    const [flashMessage, setFlashMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const flash = (page as unknown as { flash?: Record<string, unknown> }).flash;
    const toastVal = typeof flash?.toast === 'string' ? flash.toast : null;
    const errorVal = typeof flash?.error === 'string' ? flash.error : null;

    useEffect(() => {
        const handleShortcut = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setPaletteOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', handleShortcut);
        return () => window.removeEventListener('keydown', handleShortcut);
    }, []);

    useEffect(() => {
        if (toastVal) {
            setFlashMessage({ type: 'success', text: toastVal });
            const timer = window.setTimeout(() => setFlashMessage(null), 4000);
            return () => window.clearTimeout(timer);
        }
        if (errorVal) {
            setFlashMessage({ type: 'error', text: errorVal });
            const timer = window.setTimeout(() => setFlashMessage(null), 5000);
            return () => window.clearTimeout(timer);
        }
        return undefined;
    }, [toastVal, errorVal, page.url]);

    const wrapMaybeTooltip = (key: number, label: string, node: ReactNode) => {
        if (!collapsed) {
            return node;
        }
        return (
            <Tooltip.Root key={key}>
                <Tooltip.Trigger asChild>{node}</Tooltip.Trigger>
                <Tooltip.Portal>
                    <Tooltip.Content
                        side="right"
                        sideOffset={10}
                        className="animate-popover z-50 rounded-lg border border-zinc-200 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white shadow-lg dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                        {label}
                    </Tooltip.Content>
                </Tooltip.Portal>
            </Tooltip.Root>
        );
    };

    const renderNavItems = (items: AdminMenuNode[], depth = 0) =>
        items.map((item) => {
            const hasChildren = item.children.length > 0;
            const active = isPathActive(page.url, item.path);
            const childActive = hasActiveChild(page.url, item);
            const expanded = openDirs[item.id] ?? (childActive || depth === 0);
            const displayTitle = menuTitle(item);

            if (hasChildren) {
                return (
                    <div key={item.id} className="space-y-0.5 pt-1">
                        {wrapMaybeTooltip(
                            item.id,
                            displayTitle,
                            <button
                                type="button"
                                onClick={() => {
                                    if (collapsed) {
                                        setCollapsed(false);
                                        setOpenDirs((prev) => ({ ...prev, [item.id]: true }));
                                    } else {
                                        setOpenDirs((prev) => ({ ...prev, [item.id]: !expanded }));
                                    }
                                }}
                                className={cn(
                                    'flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold tracking-wide transition-colors',
                                    collapsed && 'justify-center px-0',
                                    childActive
                                        ? 'text-brand'
                                        : 'text-zinc-500 hover:bg-zinc-200/55 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100',
                                )}
                            >
                                <IconView
                                    name={item.icon}
                                    className={cn('size-4 shrink-0', childActive && 'text-brand')}
                                />
                                {!collapsed && (
                                    <>
                                        <span className="flex-1 truncate text-left">{displayTitle}</span>
                                        {expanded ? (
                                            <ChevronDown className="size-3.5 opacity-60" />
                                        ) : (
                                            <ChevronRight className="size-3.5 opacity-60" />
                                        )}
                                    </>
                                )}
                            </button>,
                        )}
                        {!collapsed && expanded && (
                            <div className="ml-3.5 space-y-0.5 border-l border-zinc-200/80 pl-2.5 dark:border-zinc-800">
                                {renderNavItems(item.children, depth + 1)}
                            </div>
                        )}
                    </div>
                );
            }

            const linkEl = (
                <Link
                    key={item.id}
                    href={item.path || '/admin'}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                        'group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150',
                        collapsed && 'justify-center px-0',
                        active
                            ? 'bg-brand text-brand-fg shadow-[0_2px_8px_-2px_rgba(0,0,0,0.22)]'
                            : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/65 dark:hover:text-zinc-100',
                    )}
                >
                    <IconView
                        name={item.icon}
                        className={cn(
                            'size-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                            active
                                ? 'text-brand-fg'
                                : 'text-zinc-500 group-hover:text-zinc-800 dark:text-zinc-400 dark:group-hover:text-zinc-200',
                        )}
                    />
                    {!collapsed && <span className="truncate">{displayTitle}</span>}
                </Link>
            );

            return wrapMaybeTooltip(item.id, displayTitle, linkEl);
        });

    const sidebarContent = (
        <div className="flex h-full flex-col">
            {/* Brand Header */}
            <div className={cn('flex h-15 items-center gap-3 px-4', collapsed && 'justify-center px-2')}>
                <div className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-fg shadow-[0_4px_12px_-2px_var(--brand-border)]">
                    <Shield className="size-4.5" />
                    <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-emerald-400 ring-2 ring-zinc-100 dark:ring-zinc-950" />
                </div>
                {!collapsed && (
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                                {appName}
                            </p>
                        </div>
                        <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            Laravel Go · Enterprise Console
                        </p>
                    </div>
                )}
                {mobileOpen && (
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 lg:hidden dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                        <X className="size-4" />
                    </button>
                )}
            </div>

            {/* Sidebar Quick Search */}
            {!collapsed && (
                <div className="px-3 pb-2">
                    <button
                        type="button"
                        onClick={() => setPaletteOpen(true)}
                        className="flex h-9 w-full cursor-pointer items-center justify-between rounded-xl border border-zinc-200/85 bg-white/80 px-3 text-xs text-zinc-400 shadow-2xs transition hover:border-brand-border hover:bg-white hover:text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-brand-border dark:hover:text-zinc-200"
                    >
                        <span className="flex items-center gap-2">
                            <Search className="size-3.5 text-brand" />
                            <span>{t('快速跳转或执行命令...', 'Quick jump...')}</span>
                        </span>
                        <kbd className="rounded-md border border-zinc-200/90 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800">
                            ⌘K
                        </kbd>
                    </button>
                </div>
            )}

            {/* Navigation Tree */}
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">{renderNavItems(menus)}</nav>

            {/* User Profile Footer Dropdown */}
            <div className="p-3">
                <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                        <button
                            type="button"
                            className={cn(
                                'flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-200/75 bg-white/80 p-2 text-left shadow-2xs transition hover:border-zinc-300 hover:bg-white focus:outline-none dark:border-zinc-800/80 dark:bg-zinc-900/70 dark:hover:border-zinc-700',
                                collapsed && 'justify-center p-1.5',
                            )}
                        >
                            <div className="relative shrink-0">
                                {user?.avatar_url ? (
                                    <img
                                        src={user.avatar_url}
                                        alt={user.name}
                                        className="size-8 rounded-lg object-cover ring-1 ring-zinc-200 dark:ring-zinc-700"
                                    />
                                ) : (
                                    <div className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand ring-1 ring-brand-border">
                                        {user?.name?.slice(0, 1).toUpperCase() || 'A'}
                                    </div>
                                )}
                                <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
                            </div>
                            {!collapsed && (
                                <>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                            {user?.name}
                                        </p>
                                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                            @{user?.username}
                                        </p>
                                    </div>
                                    <ChevronsUpDown className="size-3.5 shrink-0 text-zinc-400" />
                                </>
                            )}
                        </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content
                            side="top"
                            align="start"
                            sideOffset={8}
                            className="animate-popover z-50 w-56 rounded-xl border border-zinc-200/90 bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95"
                        >
                            <div className="border-b border-zinc-100 px-2.5 py-2 dark:border-zinc-800">
                                <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                    {user?.name}
                                </p>
                                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{user?.email}</p>
                            </div>
                            <div className="py-1">
                                <DropdownMenu.Item
                                    onSelect={() => router.visit('/admin/profile')}
                                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-700 outline-none hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                >
                                    <UserCircle2 className="size-4 text-brand" />
                                    {t('个人中心与在线设备', 'Profile & Devices')}
                                </DropdownMenu.Item>
                                <DropdownMenu.Item
                                    onSelect={() => toggleTheme()}
                                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-700 outline-none hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                >
                                    {theme === 'dark' ? (
                                        <Sun className="size-4 text-amber-500" />
                                    ) : (
                                        <Moon className="size-4 text-brand" />
                                    )}
                                    {theme === 'dark'
                                        ? t('切换为浅色外观', 'Switch to Light Mode')
                                        : t('切换为深色外观', 'Switch to Dark Mode')}
                                </DropdownMenu.Item>
                            </div>
                            <DropdownMenu.Separator className="my-0.5 h-px bg-zinc-100 dark:bg-zinc-800" />
                            <DropdownMenu.Item
                                onSelect={() => router.post('/admin/logout')}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 outline-none hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                                <LogOut className="size-4" />
                                {t('安全退出登录', 'Sign out')}
                            </DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu.Root>
            </div>
        </div>
    );

    return (
        <Tooltip.Provider delayDuration={120}>
            <Head title={title} />
            <div className="flex min-h-screen bg-zinc-100/80 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
                {/* Desktop Inset Sidebar */}
                <aside
                    className={cn('hidden shrink-0 transition-all duration-200 lg:block', collapsed ? 'w-18' : 'w-64')}
                >
                    <div className="sticky top-0 h-screen">{sidebarContent}</div>
                </aside>

                {/* Mobile Drawer */}
                {mobileOpen && (
                    <div className="fixed inset-0 z-50 flex lg:hidden">
                        <div
                            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
                            onClick={() => setMobileOpen(false)}
                            aria-hidden="true"
                        />
                        <aside className="relative z-10 w-68 bg-zinc-50 shadow-2xl dark:bg-zinc-950">
                            {sidebarContent}
                        </aside>
                    </div>
                )}

                {/* Floating Inset Main Workspace */}
                <div className="flex min-w-0 flex-1 flex-col lg:py-2.5 lg:pr-2.5">
                    <div className="flex min-h-screen flex-1 flex-col bg-white shadow-[0_1px_4px_rgba(15,23,42,0.04)] lg:min-h-[calc(100vh-1.25rem)] lg:rounded-2xl lg:border lg:border-zinc-200/85 dark:bg-zinc-900/55 dark:lg:border-zinc-800/85">
                        {/* Sticky Glass Header */}
                        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 rounded-t-2xl border-b border-zinc-200/75 bg-white/85 px-4 backdrop-blur-md lg:px-6 dark:border-zinc-800/80 dark:bg-zinc-900/80">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setMobileOpen(true)}
                                    className="cursor-pointer rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
                                >
                                    <MenuIcon className="size-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={toggleSidebarCollapsed}
                                    className="hidden cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 lg:inline-flex dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                    title={
                                        collapsed
                                            ? t('展开侧边栏', 'Expand sidebar')
                                            : t('收起侧边栏', 'Collapse sidebar')
                                    }
                                >
                                    {collapsed ? (
                                        <PanelLeftOpen className="size-4" />
                                    ) : (
                                        <PanelLeftClose className="size-4" />
                                    )}
                                </button>

                                <div className="hidden h-4 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

                                <nav className="hidden items-center gap-1.5 truncate text-xs sm:flex">
                                    <Link
                                        href="/admin"
                                        className="font-medium text-zinc-500 transition hover:text-brand dark:text-zinc-400 dark:hover:text-brand"
                                    >
                                        {t('控制台', 'Console')}
                                    </Link>
                                    {breadcrumbs.map((bc, idx) => (
                                        <span key={idx} className="flex items-center gap-1.5">
                                            <ChevronRight className="size-3.5 text-zinc-300 dark:text-zinc-700" />
                                            {bc.href ? (
                                                <Link
                                                    href={bc.href}
                                                    className="font-medium text-zinc-500 hover:text-brand dark:text-zinc-400 dark:hover:text-brand"
                                                >
                                                    {bc.label}
                                                </Link>
                                            ) : (
                                                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                    {bc.label}
                                                </span>
                                            )}
                                        </span>
                                    ))}
                                </nav>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2">
                                {/* Compact Search Pill */}
                                <button
                                    type="button"
                                    onClick={() => setPaletteOpen(true)}
                                    className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200/90 bg-zinc-50/90 px-2.5 text-xs text-zinc-500 transition hover:border-brand-border hover:text-zinc-900 lg:hidden dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-400"
                                >
                                    <Search className="size-3.5 text-brand" />
                                    <kbd className="font-mono text-[10px]">⌘K</kbd>
                                </button>

                                {user?.is_super_admin ? (
                                    <Badge variant="default" dot className="hidden xl:inline-flex">
                                        {t('超级管理员', 'Super Admin')}
                                    </Badge>
                                ) : (
                                    user?.roles?.[0] && (
                                        <Badge variant="secondary" className="hidden xl:inline-flex">
                                            {user.roles[0]}
                                        </Badge>
                                    )
                                )}

                                {/* Brand Theme Studio Popover */}
                                <Popover.Root>
                                    <Popover.Trigger asChild>
                                        <button
                                            type="button"
                                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-2.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:border-brand-border hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                            title={t('个性化主题配色', 'Customize Theme')}
                                        >
                                            <Palette className="size-3.5 text-brand" />
                                            <span className="hidden md:inline">{t('主题', 'Theme')}</span>
                                            <span className="size-2 rounded-full bg-brand" />
                                        </button>
                                    </Popover.Trigger>
                                    <Popover.Portal>
                                        <Popover.Content
                                            align="end"
                                            sideOffset={8}
                                            className="animate-popover z-50 w-64 rounded-2xl border border-zinc-200/90 bg-white/95 p-4 shadow-xl backdrop-blur-md focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/95"
                                        >
                                            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                                <Sparkles className="size-3.5 text-brand" />
                                                {t('界面外观与品牌色', 'Appearance & Brand Accent')}
                                            </div>

                                            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/80">
                                                <button
                                                    type="button"
                                                    onClick={() => setTheme('light')}
                                                    className={cn(
                                                        'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition',
                                                        theme === 'light'
                                                            ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-900 dark:text-zinc-50'
                                                            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400',
                                                    )}
                                                >
                                                    <Sun className="size-3.5" />
                                                    {t('浅色', 'Light')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTheme('dark')}
                                                    className={cn(
                                                        'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition',
                                                        theme === 'dark'
                                                            ? 'bg-zinc-900 text-white shadow-2xs dark:bg-zinc-950 dark:text-zinc-50'
                                                            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400',
                                                    )}
                                                >
                                                    <Moon className="size-3.5" />
                                                    {t('深色', 'Dark')}
                                                </button>
                                            </div>

                                            <p className="mb-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                                {t('选择主品牌色调', 'Accent Color')}
                                            </p>
                                            <div className="space-y-1">
                                                {ACCENT_PRESETS.map((preset) => {
                                                    const selected = accent === preset.key;
                                                    return (
                                                        <button
                                                            key={preset.key}
                                                            type="button"
                                                            onClick={() => setAccent(preset.key)}
                                                            className={cn(
                                                                'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition',
                                                                selected
                                                                    ? 'bg-brand-soft text-brand'
                                                                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800',
                                                            )}
                                                        >
                                                            <span className="flex items-center gap-2">
                                                                <span
                                                                    className="size-3.5 rounded-full shadow-2xs ring-1 ring-black/10"
                                                                    style={{ backgroundColor: preset.swatch }}
                                                                />
                                                                <span>
                                                                    {locale === 'zh' ? preset.labelZh : preset.labelEn}
                                                                </span>
                                                            </span>
                                                            {selected && <Check className="size-3.5 text-brand" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </Popover.Content>
                                    </Popover.Portal>
                                </Popover.Root>

                                {/* EN / 中文 Language Switcher */}
                                <button
                                    type="button"
                                    onClick={toggleLocale}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:border-brand-border hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                    title={t('Switch to English', '切换为简体中文')}
                                >
                                    <Languages className="size-3.5 text-brand" />
                                    <span>{locale === 'zh' ? 'EN' : '中文'}</span>
                                </button>

                                {/* Quick Dark/Light Toggle */}
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-600 shadow-2xs transition hover:border-brand-border hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                                    title={t('切换深浅色外观', 'Toggle theme')}
                                >
                                    {theme === 'dark' ? (
                                        <Sun className="size-3.5 text-amber-400" />
                                    ) : (
                                        <Moon className="size-3.5" />
                                    )}
                                </button>

                                <Link
                                    href="/admin/logout"
                                    method="post"
                                    as="button"
                                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-500 transition hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                                    title={t('退出登录', 'Sign out')}
                                >
                                    <LogOut className="size-3.5" />
                                    <span className="hidden xl:inline">{t('退出', 'Sign out')}</span>
                                </Link>
                            </div>
                        </header>

                        {/* Main Page Body */}
                        <main className="flex-1 space-y-5 p-4 lg:p-6">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div>
                                    <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                                        {title}
                                    </h1>
                                </div>
                                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                            </div>
                            {children}
                        </main>

                        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-4 py-3 text-[11px] text-zinc-400 lg:px-6 dark:border-zinc-800/70 dark:text-zinc-500">
                            <span>{copyright}</span>
                            <span className="font-mono">Ctrl / ⌘ + K</span>
                        </footer>
                    </div>
                </div>
            </div>

            {/* Floating Sonner-style Toast */}
            {flashMessage && (
                <div className="animate-popover fixed right-5 bottom-5 z-50 max-w-md">
                    <div
                        className={cn(
                            'flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xl backdrop-blur-md',
                            flashMessage.type === 'success'
                                ? 'border-emerald-500/30 bg-white/95 text-zinc-900 dark:bg-zinc-900/95 dark:text-zinc-100'
                                : 'border-red-500/30 bg-white/95 text-zinc-900 dark:bg-zinc-900/95 dark:text-zinc-100',
                        )}
                    >
                        {flashMessage.type === 'success' ? (
                            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-4" />
                            </div>
                        ) : (
                            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
                                <XCircle className="size-4" />
                            </div>
                        )}
                        <span className="leading-relaxed">{flashMessage.text}</span>
                        <button
                            type="button"
                            onClick={() => setFlashMessage(null)}
                            className="ml-1 cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                        >
                            <X className="size-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </Tooltip.Provider>
    );
}
