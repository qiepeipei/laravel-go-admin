import { usePage } from '@inertiajs/react';
import { Fragment, type ReactNode, createElement, useCallback, useEffect, useState } from 'react';

import type { AdminMenuNode, SharedAdminUser, SharedProps } from '@/types/admin';

export function useAdmin(): {
    user: SharedAdminUser | null;
    menus: AdminMenuNode[];
    permissions: string[];
    appName: string;
    can: (permission?: string | null) => boolean;
} {
    const page = usePage<SharedProps>();
    const admin = page.props.admin ?? null;
    const user = admin?.user ?? null;
    const menus = admin?.menus ?? [];
    const permissions = admin?.permissions ?? [];
    const appName = typeof page.props.name === 'string' && page.props.name ? page.props.name : 'Laravel Go Admin';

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

    return { user, menus, permissions, appName, can };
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

export function useTheme() {
    const [theme, setThemeState] = useState<'light' | 'dark'>('light');

    useEffect(() => {
        const isDark = document.documentElement.classList.contains('dark');
        setThemeState(isDark ? 'dark' : 'light');
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => {
            const next = prev === 'dark' ? 'light' : 'dark';
            document.documentElement.classList.toggle('dark', next === 'dark');
            try {
                localStorage.setItem('admin-theme', next);
            } catch {
                // ignore storage restrictions
            }
            return next;
        });
    }, []);

    return { theme, toggleTheme };
}
