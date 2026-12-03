import { Head, Link, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Languages,
    LogOut,
    Menu as MenuIcon,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Shield,
    Sun,
    UserCircle2,
    XCircle,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { CommandPalette } from '@/components/admin/CommandPalette';
import { IconView } from '@/components/admin/IconView';
import { Badge } from '@/components/ui/primitives';
import { useAdmin, useTheme } from '@/hooks/use-admin';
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
    const { user, menus, appName } = useAdmin();
    const { theme, toggleTheme } = useTheme();
    const { locale, toggleLocale, t, menuTitle } = useI18n();
    const [collapsed, setCollapsed] = useState(false);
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

    const renderNavItems = (items: AdminMenuNode[], depth = 0) =>
        items.map((item) => {
            const hasChildren = item.children.length > 0;
            const active = isPathActive(page.url, item.path);
            const childActive = hasActiveChild(page.url, item);
            const expanded = openDirs[item.id] ?? (childActive || depth === 0);
            const displayTitle = menuTitle(item);

            if (hasChildren) {
                return (
                    <div key={item.id} className="space-y-0.5">
                        <button
                            type="button"
                            onClick={() => setOpenDirs((prev) => ({ ...prev, [item.id]: !expanded }))}
                            className={cn(
                                'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                childActive
                                    ? 'text-zinc-950 dark:text-zinc-50'
                                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100',
                            )}
                        >
                            <IconView name={item.icon} className="size-4 shrink-0" />
                            {!collapsed && (
                                <>
                                    <span className="flex-1 truncate text-left">{displayTitle}</span>
                                    {expanded ? (
                                        <ChevronDown className="size-3.5 text-zinc-400" />
                                    ) : (
                                        <ChevronRight className="size-3.5 text-zinc-400" />
                                    )}
                                </>
                            )}
                        </button>
                        {!collapsed && expanded && (
                            <div className="ml-3 space-y-0.5 border-l border-zinc-200 pl-2.5 dark:border-zinc-800">
                                {renderNavItems(item.children, depth + 1)}
                            </div>
                        )}
                    </div>
                );
            }

            return (
                <Link
                    key={item.id}
                    href={item.path || '/admin'}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                            ? 'bg-zinc-900 text-zinc-50 shadow-2xs dark:bg-zinc-100 dark:text-zinc-900'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100',
                    )}
                    title={collapsed ? displayTitle : undefined}
                >
                    <IconView name={item.icon} className="size-4 shrink-0" />
                    {!collapsed && <span className="truncate">{displayTitle}</span>}
                </Link>
            );
        });

    const sidebarContent = (
        <div className="flex h-full flex-col">
            <div className="flex h-14 items-center gap-2.5 border-b border-zinc-200/80 px-4 dark:border-zinc-800/80">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900">
                    <Shield className="size-4" />
                </div>
                {!collapsed && (
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                            {appName}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">Admin Console</p>
                    </div>
                )}
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">{renderNavItems(menus)}</nav>

            <div className="border-t border-zinc-200/80 p-3 dark:border-zinc-800/80">
                <Link
                    href="/admin/profile"
                    className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                >
                    {user?.avatar_url ? (
                        <img
                            src={user.avatar_url}
                            alt={user.name}
                            className="size-8 shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700"
                        />
                    ) : (
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                            {user?.name?.slice(0, 1).toUpperCase() || 'A'}
                        </div>
                    )}
                    {!collapsed && (
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                {user?.name}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">@{user?.username}</p>
                        </div>
                    )}
                </Link>
            </div>
        </div>
    );

    return (
        <>
            <Head title={title} />
            <div className="flex min-h-screen bg-zinc-50/80 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
                {/* Desktop Sidebar */}
                <aside
                    className={cn(
                        'hidden shrink-0 border-r border-zinc-200/80 bg-white transition-all duration-200 lg:block dark:border-zinc-800/80 dark:bg-zinc-900/60',
                        collapsed ? 'w-17' : 'w-60',
                    )}
                >
                    {sidebarContent}
                </aside>

                {/* Mobile Drawer */}
                {mobileOpen && (
                    <div className="fixed inset-0 z-50 flex lg:hidden">
                        <div
                            className="fixed inset-0 bg-black/50"
                            onClick={() => setMobileOpen(false)}
                            aria-hidden="true"
                        />
                        <aside className="relative z-10 w-64 bg-white shadow-xl dark:bg-zinc-900">
                            {sidebarContent}
                        </aside>
                    </div>
                )}

                {/* Main Workspace */}
                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white/85 px-4 backdrop-blur-md lg:px-6 dark:border-zinc-800/80 dark:bg-zinc-950/85">
                        <div className="flex min-w-0 items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setMobileOpen(true)}
                                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
                            >
                                <MenuIcon className="size-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setCollapsed((v) => !v)}
                                className="hidden cursor-pointer rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 lg:inline-flex dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                title={
                                    collapsed ? t('展开侧边栏', 'Expand sidebar') : t('收起侧边栏', 'Collapse sidebar')
                                }
                            >
                                {collapsed ? (
                                    <PanelLeftOpen className="size-4" />
                                ) : (
                                    <PanelLeftClose className="size-4" />
                                )}
                            </button>

                            <nav className="hidden items-center gap-1.5 truncate text-sm sm:flex">
                                <Link
                                    href="/admin"
                                    className="text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                                >
                                    {t('管理后台', 'Console')}
                                </Link>
                                {breadcrumbs.map((bc, idx) => (
                                    <span key={idx} className="flex items-center gap-1.5">
                                        <span className="text-zinc-300 dark:text-zinc-700">/</span>
                                        {bc.href ? (
                                            <Link
                                                href={bc.href}
                                                className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                                            >
                                                {bc.label}
                                            </Link>
                                        ) : (
                                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                                {bc.label}
                                            </span>
                                        )}
                                    </span>
                                ))}
                            </nav>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2">
                            {/* Cmd+K Search Trigger */}
                            <button
                                type="button"
                                onClick={() => setPaletteOpen(true)}
                                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50/80 px-2.5 text-xs text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200"
                            >
                                <Search className="size-3.5" />
                                <span className="hidden md:inline">{t('搜索菜单...', 'Search...')}</span>
                                <kbd className="hidden rounded border border-zinc-200 bg-white px-1 py-0.2 font-mono text-[10px] text-zinc-400 sm:inline dark:border-zinc-700 dark:bg-zinc-800">
                                    ⌘K
                                </kbd>
                            </button>

                            {user?.is_super_admin ? (
                                <Badge variant="default" className="hidden xl:inline-flex">
                                    {t('超级管理员', 'Super Admin')}
                                </Badge>
                            ) : (
                                user?.roles?.[0] && (
                                    <Badge variant="secondary" className="hidden xl:inline-flex">
                                        {user.roles[0]}
                                    </Badge>
                                )
                            )}

                            {/* EN / 中文 Language Switcher */}
                            <button
                                type="button"
                                onClick={toggleLocale}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                                title={t('Switch to English', '切换为简体中文')}
                            >
                                <Languages className="size-3.5" />
                                <span>{locale === 'zh' ? 'EN' : '中文'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleTheme}
                                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                title={t('切换深浅色外观', 'Toggle theme')}
                            >
                                {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                            </button>

                            <Link
                                href="/admin/profile"
                                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                                <UserCircle2 className="size-4" />
                                <span className="hidden md:inline">{t('个人中心', 'Profile')}</span>
                            </Link>

                            <Link
                                href="/admin/logout"
                                method="post"
                                as="button"
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                                <LogOut className="size-3.5" />
                                <span className="hidden md:inline">{t('退出', 'Sign out')}</span>
                            </Link>
                        </div>
                    </header>

                    {/* Flash Banner */}
                    {flashMessage && (
                        <div className="px-4 pt-4 lg:px-6">
                            <div
                                className={cn(
                                    'flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm shadow-2xs',
                                    flashMessage.type === 'success'
                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                                        : 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200',
                                )}
                            >
                                <div className="flex items-center gap-2">
                                    {flashMessage.type === 'success' ? (
                                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                        <XCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                                    )}
                                    <span>{flashMessage.text}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFlashMessage(null)}
                                    className="text-xs opacity-70 hover:opacity-100"
                                >
                                    {t('关闭', 'Dismiss')}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Page Header + Body */}
                    <main className="flex-1 space-y-5 p-4 lg:p-6">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                                {title}
                            </h1>
                            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                        </div>
                        {children}
                    </main>
                </div>
            </div>

            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </>
    );
}
