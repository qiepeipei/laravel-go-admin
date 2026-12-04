import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}

export function xsrfHeaders(): Record<string, string> {
    if (typeof document === 'undefined') {
        return {};
    }
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (!match) {
        return {};
    }
    try {
        return { 'X-XSRF-TOKEN': decodeURIComponent(match[1]) };
    } catch {
        return { 'X-XSRF-TOKEN': match[1] };
    }
}

export function formatDateTime(value?: string | null): string {
    if (!value) {
        return '-';
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
        return value;
    }
    return new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    }).format(d);
}
