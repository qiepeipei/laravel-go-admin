import { useCallback, useSyncExternalStore } from 'react';

export type AdminLocale = 'zh' | 'en';

const STORAGE_KEY = 'admin-locale';

function detectInitialLocale(): AdminLocale {
    if (typeof window === 'undefined') {
        return 'en';
    }
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'zh' || saved === 'en') {
            return saved;
        }
    } catch {
        // ignore storage errors
    }
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let currentLocale: AdminLocale = detectInitialLocale();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot(): AdminLocale {
    return currentLocale;
}

function getServerSnapshot(): AdminLocale {
    return 'en';
}

export function setAdminLocale(next: AdminLocale): void {
    if (currentLocale === next) {
        return;
    }
    currentLocale = next;
    if (typeof document !== 'undefined') {
        document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';
    }
    try {
        localStorage.setItem(STORAGE_KEY, next);
    } catch {
        // ignore storage restrictions
    }
    for (const listener of listeners) {
        listener();
    }
}

const BUILTIN_MENU_EN: Record<string, string> = {
    工作台: 'Dashboard',
    系统权限: 'Access Control',
    管理员管理: 'Admin Users',
    角色管理: 'Roles',
    菜单与权限: 'Menus & Permissions',
    系统管理: 'System',
    系统配置: 'System Settings',
    数据字典: 'Dictionaries',
    媒体文件库: 'Media Library',
    安全审计: 'Security Audit',
    操作审计: 'Operation Logs',
    登录日志: 'Login Logs',
};

export function resolveMenuTitle(item: { title: string; title_en?: string | null }, locale: AdminLocale): string {
    if (locale === 'en') {
        if (item.title_en && item.title_en.trim() !== '') {
            return item.title_en;
        }
        return BUILTIN_MENU_EN[item.title] || item.title;
    }
    return item.title;
}

export function useI18n() {
    const locale = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    const toggleLocale = useCallback(() => {
        setAdminLocale(currentLocale === 'zh' ? 'en' : 'zh');
    }, []);

    const t = useCallback((zh: string, en: string): string => (locale === 'zh' ? zh : en), [locale]);

    const menuTitle = useCallback(
        (item: { title: string; title_en?: string | null }): string => resolveMenuTitle(item, locale),
        [locale],
    );

    return { locale, setLocale: setAdminLocale, toggleLocale, t, menuTitle };
}
