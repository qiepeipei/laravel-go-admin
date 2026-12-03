export type AdminStatus = 'active' | 'disabled';
export type MenuType = 'directory' | 'menu' | 'button';

export interface AdminMenuNode {
    id: number;
    parent_id: number | null;
    type: MenuType;
    title: string;
    title_en?: string | null;
    icon: string | null;
    path: string | null;
    permission: string | null;
    sort: number;
    visible: boolean;
    status: AdminStatus;
    children: AdminMenuNode[];
}

export interface SharedAdminUser {
    id: number;
    username: string;
    name: string;
    email: string;
    avatar_url: string | null;
    is_super_admin: boolean;
    roles: string[];
    last_login_at: string | null;
}

export interface SharedAdminData {
    user: SharedAdminUser;
    menus: AdminMenuNode[];
    permissions: string[];
    copyright?: string;
}

export interface PaginatorLink {
    url: string | null;
    label: string;
    page?: number;
    active: boolean;
}

export interface Paginated<T> {
    current_page: number;
    data: T[];
    first_page_url: string;
    from: number | null;
    last_page: number;
    last_page_url: string;
    links: PaginatorLink[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
}

export interface SharedProps {
    name?: string;
    status?: string | null;
    admin?: SharedAdminData | null;
    [key: string]: unknown;
}
