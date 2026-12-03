import { usePage } from '@inertiajs/react';
import { Fragment, type ReactNode, createElement, useCallback, useSyncExternalStore } from 'react';

import type { AdminMenuNode, SharedAdminUser, SharedProps } from '@/types/admin';

export type AccentPreset = 'indigo' | 'blue' | 'violet' | 'emerald' | 'rose';

export const ACCENT_PRESETS: Array<{
    key: AccentPreset;
    labelZh: string;
    labelEn: string;
    swatch: string;
}> = [
    { key: 'indigo', labelZh: '电光靛蓝', labelEn: 'Indigo', swatch: '#4f46e5' },
    { key: 'blue', labelZh: '深海科技蓝', labelEn: 'Ocean Blue', swatch: '#2563eb' },
    { key: 'violet', labelZh: '极光紫罗兰', labelEn: 'Violet', swatch: '#7c3aed' },
    { key: 'emerald', labelZh: '翡翠森林绿', labelEn: 'Emerald', swatch: '#059669' },
    { key: 'rose', labelZh: '绯红宝石', labelEn: 'Crimson Rose', swatch: '#e11d48' },
];

export function useAdmin(): {
    user: SharedAdminUser | null;
    menus: AdminMenuNode[];
    permissions: string[];
    appName: string;
    copyright: string;
    can: (permission?: string | null) => boolean;
} {
    const page = usePage<SharedProps>();
    const admin = page.props.admin ?? null;
    const user = admin?.user ?? null;
    const menus = admin?.menus ?? [];
    const permissions = admin?.permissions ?? [];
    const appName = typeof page.props.name === 'string' && page.props.name ? page.props.name : 'Laravel Go Admin';
    const copyright =
        typeof admin?.copyright === 'string' && admin.copyright ? admin.copyright : '© 2026 Laravel Go Admin';

    const can = useCallback(
        (permission?: string | null): boolean => {
            if (!permission) {
                return true;
            }
            if (!user) {
                return false;
            }
            if (user.is_super_admin || permissions.includes('*')) {
                return true;
            }
            return permissions.includes(permission);
        },
        [user, permissions],
    );

    return { user, menus, permissions, appName, copyright, can };
}

export function Can({
    permission,
    fallback = null,
    children,
}: {
    permission: string;
    fallback?: ReactNode;
    children: ReactNode;
}) {
    const { can } = useAdmin();
    return createElement(Fragment, null, can(permission) ? children : fallback);
}

const themeListeners = new Set<() => void>();

function emitThemeChange() {
    for (const fn of themeListeners) {
        fn();
    }
}

function subscribeTheme(callback: () => void) {
    themeListeners.add(callback);
    return () => {
        themeListeners.delete(callback);
    };
}

function getThemeSnapshot(): 'light' | 'dark' {
    if (typeof document === 'undefined') {
        return 'light';
    }
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getAccentSnapshot(): AccentPreset {
    if (typeof document === 'undefined') {
        return 'indigo';
    }
    const raw = document.documentElement.getAttribute('data-accent') as AccentPreset | null;
    if (raw && ACCENT_PRESETS.some((p) => p.key === raw)) {
        return raw;
    }
    return 'indigo';
}

export function setGlobalTheme(next: 'light' | 'dark') {
    if (typeof document === 'undefined') {
        return;
    }
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
        localStorage.setItem('admin-theme', next);
    } catch {
        // ignore storage restrictions
    }
    emitThemeChange();
}

export function setGlobalAccent(next: AccentPreset) {
    if (typeof document === 'undefined') {
        return;
    }
    document.documentElement.setAttribute('data-accent', next);
    try {
        localStorage.setItem('admin-accent', next);
    } catch {
        // ignore storage restrictions
    }
    emitThemeChange();
}

export function useTheme() {
    const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => 'light');
    const accent = useSyncExternalStore(subscribeTheme, getAccentSnapshot, () => 'indigo');

    const toggleTheme = useCallback(() => {
        setGlobalTheme(getThemeSnapshot() === 'dark' ? 'light' : 'dark');
    }, []);

    const setAccent = useCallback((next: AccentPreset) => {
        setGlobalAccent(next);
    }, []);

    return { theme, toggleTheme, setTheme: setGlobalTheme, accent, setAccent };
}
