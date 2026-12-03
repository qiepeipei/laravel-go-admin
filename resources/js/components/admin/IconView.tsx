import {
    Activity,
    BookOpen,
    Database,
    FileText,
    Folder,
    History,
    Image,
    KeyRound,
    LayoutDashboard,
    Lock,
    type LucideIcon,
    Menu,
    ScrollText,
    Settings,
    ShieldAlert,
    ShieldCheck,
    Sliders,
    Terminal,
    UserCog,
    Users,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
    LayoutDashboard,
    ShieldCheck,
    ShieldAlert,
    Users,
    UserCog,
    KeyRound,
    Menu,
    Settings,
    Sliders,
    BookOpen,
    Image,
    ScrollText,
    History,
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
