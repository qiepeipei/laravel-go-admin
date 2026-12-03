import { Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-50 px-6 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
            <main className="flex items-center gap-4 text-zinc-600 dark:text-zinc-400">
                <span className="border-r border-zinc-200 pr-4 text-xl font-semibold text-zinc-950 dark:border-zinc-800 dark:text-zinc-50">
                    {error.status}
                </span>
                <p className="text-sm">{error.message}</p>
            </main>
            <Link
                href="/admin"
                className="text-xs font-medium text-zinc-500 underline underline-offset-4 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
                返回控制台
            </Link>
        </div>
    );
}
