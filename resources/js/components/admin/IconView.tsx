import {
    Activity,
    Database,
    FileText,
    Folder,
    KeyRound,
    LayoutDashboard,
    Lock,
    type LucideIcon,
    Menu,
    Settings,
    ShieldCheck,
    Terminal,
    UserCog,
    Users,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
    LayoutDashboard,
    ShieldCheck,
    Users,
    UserCog,
    KeyRound,
    Menu,
    Settings,
    Folder,
    FileText,
    Lock,
    Activity,
    Database,
    Terminal,
};

export const AVAILABLE_ICON_NAMES = Object.keys(ICON_MAP);

export function IconView({ name, className = 'size-4' }: { name?: string | null; className?: string }) {
    const IconComponent = (name && ICON_MAP[name]) || Folder;
    return <IconComponent className={className} />;
}
