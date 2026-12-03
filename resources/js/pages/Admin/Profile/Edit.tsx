import { router, useForm } from '@inertiajs/react';
import { Camera, KeyRound, Laptop, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';

import {
    Badge,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    FieldError,
    Input,
    Label,
    Modal,
} from '@/components/ui/primitives';
import { useAdmin } from '@/hooks/use-admin';
import AdminLayout from '@/layouts/AdminLayout';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/utils';

interface DeviceSessionView {
    id: number;
    device_name: string;
    ip_address: string;
    user_agent: string;
    last_active_at: string;
    created_at: string;
    is_current: boolean;
}

export default function ProfileEdit({ sessions }: { sessions: DeviceSessionView[] }) {
    const { user } = useAdmin();
    const { t } = useI18n();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [logoutOthersOpen, setLogoutOthersOpen] = useState(false);

    const profileForm = useForm({
        name: user?.name || '',
        email: user?.email || '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const logoutOthersForm = useForm({
        logout_password: '',
    });

    const submitProfile = (e: FormEvent) => {
        e.preventDefault();
        profileForm.put('/admin/profile', { preserveScroll: true });
    };

    const submitPassword = (e: FormEvent) => {
        e.preventDefault();
        passwordForm.put('/admin/profile/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    };

    const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }
        router.post(
            '/admin/profile/avatar',
            { avatar: file },
            {
                forceFormData: true,
                preserveScroll: true,
            },
        );
    };

    const revokeSingleDevice = (sessionId: number) => {
        router.delete(`/admin/profile/sessions/${sessionId}`, { preserveScroll: true });
    };

    const submitLogoutOthers = (e: FormEvent) => {
        e.preventDefault();
        logoutOthersForm.post('/admin/profile/sessions/logout-others', {
            preserveScroll: true,
            onSuccess: () => {
                logoutOthersForm.reset();
                setLogoutOthersOpen(false);
            },
        });
    };

    const otherSessionsCount = sessions.filter((s) => !s.is_current).length;

    return (
        <AdminLayout
            title={t('个人中心与会话安全', 'Profile & Session Security')}
            breadcrumbs={[{ label: t('个人中心', 'Profile') }]}
        >
            {/* Profile Hero Banner */}
            <Card className="overflow-hidden">
                <div
                    className="h-24 w-full"
                    style={{
                        background:
                            'linear-gradient(125deg, var(--brand-primary) 0%, rgba(15, 23, 42, 0.92) 65%, var(--brand-chart-2) 100%)',
                    }}
                />
                <CardContent className="relative flex flex-col justify-between gap-4 px-6 pt-0 pb-5 sm:flex-row sm:items-end">
                    <div className="-mt-10 flex items-end gap-4">
                        <div className="relative">
                            {user?.avatar_url ? (
                                <img
                                    src={user.avatar_url}
                                    alt={user.name}
                                    className="size-20 rounded-2xl object-cover shadow-md ring-4 ring-white dark:ring-zinc-900"
                                />
                            ) : (
                                <div className="flex size-20 items-center justify-center rounded-2xl bg-brand text-2xl font-bold text-brand-fg shadow-md ring-4 ring-white dark:ring-zinc-900">
                                    {user?.name?.slice(0, 1).toUpperCase()}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute -right-1.5 -bottom-1.5 flex size-7 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:border-brand hover:text-brand dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                title={t('更换头像', 'Upload avatar')}
                            >
                                <Camera className="size-3.5" />
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="hidden"
                                onChange={handleAvatarChange}
                            />
                        </div>
                        <div className="pb-1">
                            <div className="flex items-center gap-2">
                                <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">{user?.name}</h2>
                                {user?.is_super_admin && (
                                    <Badge variant="default" className="gap-1">
                                        <ShieldCheck className="size-3" />
                                        {t('超级管理员', 'Super Admin')}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                @{user?.username} · {user?.email}
                            </p>
                        </div>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                        {t('头像支持 PNG / JPG / WebP，最大 2MB', 'Avatar supports PNG / JPG / WebP up to 2MB')}
                    </p>
                </CardContent>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
                {/* Basic Profile */}
                <Card>
                    <CardHeader>
                        <CardTitle>{t('基本身份资料', 'Account Profile')}</CardTitle>
                        <CardDescription>
                            {t(
                                '更新您的管理员显示名称与绑定邮箱地址',
                                'Update your administrator display name and email',
                            )}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitProfile} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="p-name">{t('显示姓名', 'Display Name')}</Label>
                                <Input
                                    id="p-name"
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                />
                                <FieldError message={profileForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="p-email">{t('电子邮箱', 'Email Address')}</Label>
                                <Input
                                    id="p-email"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(e) => profileForm.setData('email', e.target.value)}
                                />
                                <FieldError message={profileForm.errors.email} />
                            </div>
                            <Button type="submit" disabled={profileForm.processing}>
                                {profileForm.processing
                                    ? t('保存中...', 'Saving...')
                                    : t('保存个人资料', 'Save Profile')}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Password Security */}
                <Card>
                    <CardHeader>
                        <CardTitle>{t('修改登录密码', 'Change Password')}</CardTitle>
                        <CardDescription>
                            {t(
                                '修改密码后哈希指纹将立即旋转，除当前浏览器外的其他已登录设备会自动失效下线。',
                                'Updating your password rotates your hash fingerprint and revokes all other sessions.',
                            )}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitPassword} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="pw-current">{t('当前密码', 'Current Password')}</Label>
                                <Input
                                    id="pw-current"
                                    type="password"
                                    autoComplete="current-password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                />
                                <FieldError message={passwordForm.errors.current_password} />
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="pw-new">{t('新密码（至少 8 位）', 'New Password')}</Label>
                                    <Input
                                        id="pw-new"
                                        type="password"
                                        autoComplete="new-password"
                                        value={passwordForm.data.password}
                                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                                    />
                                    <FieldError message={passwordForm.errors.password} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="pw-confirm">{t('确认新密码', 'Confirm Password')}</Label>
                                    <Input
                                        id="pw-confirm"
                                        type="password"
                                        autoComplete="new-password"
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                    />
                                </div>
                            </div>
                            <Button type="submit" disabled={passwordForm.processing}>
                                <KeyRound className="size-4" />
                                {passwordForm.processing
                                    ? t('更新中...', 'Updating...')
                                    : t('更新密码并下线其他设备', 'Update Password')}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>

            {/* Multi-Device Active Sessions Manager */}
            <Card>
                <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <CardTitle>{t('多端活跃登录会话', 'Active Device Sessions')}</CardTitle>
                        <CardDescription>
                            {t(
                                '实时追踪当前账号在所有浏览器与终端上的连接会话，发现陌生设备可立即单点吊销。',
                                'Monitor active browser and device sessions and revoke unfamiliar logins immediately.',
                            )}
                        </CardDescription>
                    </div>
                    {otherSessionsCount > 0 && (
                        <Button variant="outline" size="sm" onClick={() => setLogoutOthersOpen(true)}>
                            <ShieldAlert className="size-4 text-amber-600" />
                            {t(
                                `踢出其他所有设备 (${otherSessionsCount})`,
                                `Sign out other devices (${otherSessionsCount})`,
                            )}
                        </Button>
                    )}
                </CardHeader>
                <CardContent>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {sessions.map((sess) => (
                            <div
                                key={sess.id}
                                className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
                            >
                                <div className="flex min-w-0 items-start gap-3">
                                    <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                                        <Laptop className="size-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                {sess.device_name}
                                            </span>
                                            {sess.is_current && (
                                                <Badge variant="success" dot>
                                                    {t('当前设备', 'This Device')}
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                            IP: <span className="font-mono">{sess.ip_address}</span> ·{' '}
                                            {formatDateTime(sess.last_active_at)}
                                        </div>
                                        {sess.user_agent && (
                                            <div className="mt-1 truncate text-[11px] text-zinc-400">
                                                {sess.user_agent}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {!sess.is_current && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => revokeSingleDevice(sess.id)}
                                        className="shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
                                    >
                                        <LogOut className="size-3.5" />
                                        {t('吊销', 'Revoke')}
                                    </Button>
                                )}
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Confirm Password to Logout Other Devices */}
            <Modal
                open={logoutOthersOpen}
                onClose={() => setLogoutOthersOpen(false)}
                title={t('一键下线其他所有设备', 'Sign Out All Other Devices')}
                description={t(
                    '请输入您的当前登录密码，确认后除当前浏览器外的所有会话与记住我凭证都将立即失效。',
                    'Confirm your current password to immediately revoke all other active sessions.',
                )}
                maxWidth="max-w-md"
            >
                <form onSubmit={submitLogoutOthers} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="lo-pwd">{t('当前登录密码', 'Current Password')}</Label>
                        <Input
                            id="lo-pwd"
                            type="password"
                            value={logoutOthersForm.data.logout_password}
                            onChange={(e) => logoutOthersForm.setData('logout_password', e.target.value)}
                            placeholder="••••••••"
                        />
                        <FieldError message={logoutOthersForm.errors.logout_password} />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setLogoutOthersOpen(false)}>
                            {t('取消', 'Cancel')}
                        </Button>
                        <Button type="submit" variant="destructive" disabled={logoutOthersForm.processing}>
                            {logoutOthersForm.processing
                                ? t('处理中...', 'Revoking...')
                                : t('确认踢出其他设备', 'Revoke Others')}
                        </Button>
                    </div>
                </form>
            </Modal>
        </AdminLayout>
    );
}
