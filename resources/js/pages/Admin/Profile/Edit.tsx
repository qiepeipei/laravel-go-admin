import { router, useForm } from '@inertiajs/react';
import { Camera, KeyRound, Laptop, LogOut, ShieldAlert } from 'lucide-react';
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
        password: '',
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
        <AdminLayout title="个人中心与会话安全" breadcrumbs={[{ label: '个人中心' }]}>
            <div className="grid gap-5 lg:grid-cols-2">
                {/* Basic Profile & Avatar */}
                <Card>
                    <CardHeader>
                        <CardTitle>基本资料与头像</CardTitle>
                        <CardDescription>更新您的管理员显示名称、绑定邮箱及个人头像</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                {user?.avatar_url ? (
                                    <img
                                        src={user.avatar_url}
                                        alt={user.name}
                                        className="size-16 rounded-full object-cover ring-2 ring-zinc-200 dark:ring-zinc-700"
                                    />
                                ) : (
                                    <div className="flex size-16 items-center justify-center rounded-full bg-zinc-200 text-lg font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                                        {user?.name?.slice(0, 1).toUpperCase()}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="absolute -right-1 -bottom-1 flex size-7 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-xs hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                    title="上传新头像"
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
                            <div>
                                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                    @{user?.username}
                                </p>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    支持 PNG / JPG / WebP，大小不超过 2MB
                                </p>
                            </div>
                        </div>

                        <form onSubmit={submitProfile} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="p-name">显示姓名</Label>
                                <Input
                                    id="p-name"
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                />
                                <FieldError message={profileForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="p-email">电子邮箱</Label>
                                <Input
                                    id="p-email"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(e) => profileForm.setData('email', e.target.value)}
                                />
                                <FieldError message={profileForm.errors.email} />
                            </div>
                            <Button type="submit" disabled={profileForm.processing}>
                                {profileForm.processing ? '保存中...' : '保存个人资料'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Password Security */}
                <Card>
                    <CardHeader>
                        <CardTitle>修改登录密码</CardTitle>
                        <CardDescription>
                            修改密码后，密码哈希指纹将立即更新，除当前浏览器外的其他已登录设备会自动失效下线。
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitPassword} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="pw-current">当前密码</Label>
                                <Input
                                    id="pw-current"
                                    type="password"
                                    autoComplete="current-password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                />
                                <FieldError message={passwordForm.errors.current_password} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="pw-new">新密码（至少 8 位）</Label>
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
                                <Label htmlFor="pw-confirm">确认新密码</Label>
                                <Input
                                    id="pw-confirm"
                                    type="password"
                                    autoComplete="new-password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                />
                            </div>
                            <Button type="submit" disabled={passwordForm.processing}>
                                <KeyRound className="size-4" />
                                {passwordForm.processing ? '更新中...' : '更新密码并下线其他设备'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>

            {/* Multi-Device Active Sessions Manager */}
            <Card>
                <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <CardTitle>多端登录会话管理</CardTitle>
                        <CardDescription>
                            查看当前账号在所有浏览器与移动终端上的活跃会话，如发现陌生设备可立即单点踢出。
                        </CardDescription>
                    </div>
                    {otherSessionsCount > 0 && (
                        <Button variant="outline" size="sm" onClick={() => setLogoutOthersOpen(true)}>
                            <ShieldAlert className="size-4 text-amber-600" />
                            踢出其他所有设备 ({otherSessionsCount})
                        </Button>
                    )}
                </CardHeader>
                <CardContent>
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {sessions.map((sess) => (
                            <div
                                key={sess.id}
                                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="mt-0.5 rounded-lg bg-zinc-100 p-2.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                        <Laptop className="size-4" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                                {sess.device_name}
                                            </span>
                                            {sess.is_current && <Badge variant="success">当前设备</Badge>}
                                        </div>
                                        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            IP: <span className="font-mono">{sess.ip_address}</span> · 最后活跃：
                                            {formatDateTime(sess.last_active_at)} · 登录于：
                                            {formatDateTime(sess.created_at)}
                                        </div>
                                        {sess.user_agent && (
                                            <div className="mt-0.5 max-w-xl truncate text-[11px] text-zinc-400">
                                                {sess.user_agent}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    {!sess.is_current && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => revokeSingleDevice(sess.id)}
                                            className="text-red-600 hover:text-red-700 dark:text-red-400"
                                        >
                                            <LogOut className="size-3.5" />
                                            踢出下线
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Confirm Password to Logout Other Devices */}
            <Modal
                open={logoutOthersOpen}
                onClose={() => setLogoutOthersOpen(false)}
                title="一键下线其他所有设备"
                description="请输入您的当前登录密码，确认后除当前浏览器外的所有会话与记住我凭证都将立即失效。"
                maxWidth="max-w-md"
            >
                <form onSubmit={submitLogoutOthers} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="lo-pwd">当前登录密码</Label>
                        <Input
                            id="lo-pwd"
                            type="password"
                            value={logoutOthersForm.data.password}
                            onChange={(e) => logoutOthersForm.setData('password', e.target.value)}
                            placeholder="请输入当前密码"
                        />
                        <FieldError message={logoutOthersForm.errors.password} />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={() => setLogoutOthersOpen(false)}>
                            取消
                        </Button>
                        <Button type="submit" variant="destructive" disabled={logoutOthersForm.processing}>
                            {logoutOthersForm.processing ? '处理中...' : '确认踢出其他设备'}
                        </Button>
                    </div>
                </form>
            </Modal>
        </AdminLayout>
    );
}
