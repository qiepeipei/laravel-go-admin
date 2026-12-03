import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Check, ChevronDown, Inbox, type LucideIcon, X } from 'lucide-react';
import {
    type ButtonHTMLAttributes,
    type ChangeEvent,
    Children,
    type HTMLAttributes,
    type InputHTMLAttributes,
    type LabelHTMLAttributes,
    type ReactElement,
    type ReactNode,
    type SelectHTMLAttributes,
    isValidElement,
    useMemo,
    useState,
} from 'react';

import { cn } from '@/lib/utils';

type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'destructive';
type ButtonSize = 'sm' | 'default' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
}

const buttonVariants: Record<ButtonVariant, string> = {
    default:
        'bg-brand text-brand-fg shadow-[0_1px_2px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-brand-hover active:scale-[0.985]',
    secondary:
        'bg-zinc-100 text-zinc-900 hover:bg-zinc-200/80 active:scale-[0.985] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700/80',
    outline:
        'border border-zinc-200/90 bg-white text-zinc-800 shadow-2xs hover:border-zinc-300 hover:bg-zinc-50/90 active:scale-[0.985] dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80',
    ghost: 'text-zinc-600 hover:bg-zinc-100/90 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-50',
    soft: 'border border-brand-border bg-brand-soft text-brand hover:opacity-90 active:scale-[0.985]',
    destructive:
        'bg-red-600 text-white shadow-[0_1px_2px_rgba(220,38,38,0.25),inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-red-700 active:scale-[0.985] dark:bg-red-600 dark:hover:bg-red-500',
};

const buttonSizes: Record<ButtonSize, string> = {
    sm: 'h-8 rounded-lg px-3 text-xs',
    default: 'h-9 rounded-lg px-4 py-2 text-sm',
    lg: 'h-10 rounded-xl px-6 text-sm',
    icon: 'size-9 rounded-lg',
};

export function Button({ className, variant = 'default', size = 'default', type = 'button', ...props }: ButtonProps) {
    return (
        <button
            type={type}
            className={cn(
                'inline-flex cursor-pointer items-center justify-center gap-2 font-medium whitespace-nowrap transition-all duration-150 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                buttonVariants[variant],
                buttonSizes[size],
                className,
            )}
            {...props}
        />
    );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            className={cn(
                'flex h-9 w-full rounded-lg border border-zinc-200/90 bg-white px-3 py-1.5 text-sm text-zinc-950 shadow-2xs transition-all placeholder:text-zinc-400 hover:border-zinc-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:hover:border-zinc-700 dark:focus-visible:border-brand',
                className,
            )}
            {...props}
        />
    );
}

interface ParsedOption {
    value: string;
    label: string;
    disabled: boolean;
}

function extractOptions(children: ReactNode): ParsedOption[] | null {
    const options: ParsedOption[] = [];
    let valid = true;

    const walk = (nodes: ReactNode) => {
        Children.forEach(nodes, (child) => {
            if (child === null || child === undefined || typeof child === 'boolean') {
                return;
            }
            if (isValidElement(child) && child.type === 'option') {
                const props = (
                    child as ReactElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>
                ).props;
                const val = props.value !== undefined ? String(props.value) : '';
                let text = '';
                Children.forEach(props.children, (c) => {
                    if (typeof c === 'string' || typeof c === 'number') {
                        text += String(c);
                    }
                });
                options.push({
                    value: val,
                    label: text || val,
                    disabled: Boolean(props.disabled),
                });
            } else {
                valid = false;
            }
        });
    };

    walk(children);
    return valid && options.length > 0 ? options : null;
}

export function Select({
    className,
    children,
    value,
    defaultValue,
    disabled,
    onChange,
    id,
    ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
    const [open, setOpen] = useState(false);
    const parsedOptions = useMemo(() => extractOptions(children), [children]);

    if (!parsedOptions) {
        return (
            <select
                id={id}
                value={value}
                defaultValue={defaultValue}
                disabled={disabled}
                onChange={onChange}
                className={cn(
                    'flex h-9 w-full rounded-lg border border-zinc-200/90 bg-white px-3 py-1 text-sm text-zinc-950 shadow-2xs transition-colors focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-50',
                    className,
                )}
                {...props}
            >
                {children}
            </select>
        );
    }

    const currentValue = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : '';
    const activeOption = parsedOptions.find((opt) => opt.value === currentValue) ?? parsedOptions[0];

    const selectOption = (nextVal: string) => {
        if (onChange) {
            const synthetic = {
                target: { value: nextVal },
                currentTarget: { value: nextVal },
            } as unknown as ChangeEvent<HTMLSelectElement>;
            onChange(synthetic);
        }
        setOpen(false);
    };

    return (
        <Popover.Root open={disabled ? false : open} onOpenChange={setOpen}>
            <Popover.Trigger asChild>
                <button
                    id={id}
                    type="button"
                    disabled={disabled}
                    aria-expanded={open}
                    className={cn(
                        'flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-200/90 bg-white px-3 py-1.5 text-left text-sm text-zinc-900 shadow-2xs transition-all hover:border-zinc-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 focus-visible:outline-none data-[state=open]:border-brand data-[state=open]:ring-3 data-[state=open]:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-100 dark:hover:border-zinc-700',
                        className,
                    )}
                >
                    <span className="truncate">{activeOption?.label ?? ''}</span>
                    <ChevronDown
                        className={cn(
                            'size-4 shrink-0 text-zinc-400 transition-transform duration-150',
                            open && 'rotate-180 text-brand',
                        )}
                    />
                </button>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    align="start"
                    sideOffset={5}
                    className="animate-popover z-50 max-h-68 min-w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-xl border border-zinc-200/90 bg-white/95 p-1 shadow-xl backdrop-blur-md focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/95"
                >
                    {parsedOptions.map((opt) => {
                        const selected = opt.value === currentValue;
                        return (
                            <button
                                key={`${opt.value}-${opt.label}`}
                                type="button"
                                disabled={opt.disabled}
                                onClick={() => selectOption(opt.value)}
                                className={cn(
                                    'flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-40',
                                    selected
                                        ? 'bg-brand-soft text-brand'
                                        : 'text-zinc-700 hover:bg-zinc-100/90 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800/80 dark:hover:text-white',
                                )}
                            >
                                <span className="truncate">{opt.label}</span>
                                {selected && <Check className="size-3.5 shrink-0 text-brand" />}
                            </button>
                        );
                    })}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}

export function Switch({
    checked,
    onCheckedChange,
    disabled,
    id,
    className,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    id?: string;
    className?: string;
}) {
    return (
        <SwitchPrimitive.Root
            id={id}
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={disabled}
            className={cn(
                'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-2xs transition-colors focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-brand data-[state=unchecked]:bg-zinc-200 dark:data-[state=unchecked]:bg-zinc-700',
                className,
            )}
        >
            <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0" />
        </SwitchPrimitive.Root>
    );
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
    return (
        <label
            className={cn('text-xs leading-none font-medium text-zinc-700 dark:text-zinc-300', className)}
            {...props}
        />
    );
}

export type BadgeVariant = 'default' | 'brand' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline';

const badgeVariants: Record<BadgeVariant, string> = {
    default: 'border border-brand-border bg-brand-soft text-brand',
    brand: 'bg-brand text-brand-fg shadow-2xs',
    secondary:
        'border border-zinc-200/80 bg-zinc-100/90 text-zinc-700 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-200',
    success:
        'border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300',
    warning:
        'border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300',
    destructive:
        'border border-red-500/25 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300',
    outline: 'border border-zinc-200 bg-transparent text-zinc-600 dark:border-zinc-700 dark:text-zinc-300',
};

const badgeDotColors: Record<BadgeVariant, string> = {
    default: 'bg-brand',
    brand: 'bg-white',
    secondary: 'bg-zinc-400',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    destructive: 'bg-red-500',
    outline: 'bg-zinc-400',
};

export function Badge({
    className,
    variant = 'default',
    dot = false,
    children,
    ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant; dot?: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium transition-colors',
                badgeVariants[variant],
                className,
            )}
            {...props}
        >
            {dot && <span className={cn('size-1.5 rounded-full', badgeDotColors[variant])} />}
            {children}
        </span>
    );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'rounded-2xl border border-zinc-200/80 bg-white text-zinc-950 shadow-[0_1px_3px_rgba(15,23,42,0.03),0_1px_2px_rgba(15,23,42,0.02)] dark:border-zinc-800/80 dark:bg-zinc-900/75 dark:text-zinc-50',
                className,
            )}
            {...props}
        />
    );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn('flex flex-col gap-1.5 p-5 pb-3', className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
    return <h3 className={cn('text-base leading-none font-semibold tracking-tight', className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
    return <p className={cn('text-xs leading-relaxed text-zinc-500 dark:text-zinc-400', className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
    return <div className={cn('p-5 pt-2', className)} {...props} />;
}

export function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }
    return <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{message}</p>;
}

export function EmptyState({
    icon: Icon = Inbox,
    title,
    description,
    action,
}: {
    icon?: LucideIcon;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-brand-border bg-brand-soft text-brand">
                <Icon className="size-5" />
            </div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{title}</p>
            {description && <p className="mt-1 max-w-sm text-xs text-zinc-400 dark:text-zinc-500">{description}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function Modal({
    open,
    onClose,
    title,
    description,
    maxWidth = 'max-w-lg',
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    maxWidth?: string;
    children: ReactNode;
}) {
    return (
        <Dialog.Root
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className="animate-modal-overlay fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px]" />
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <Dialog.Content
                        aria-describedby={description ? undefined : undefined}
                        className={cn(
                            'animate-modal-content relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-2xl focus:outline-none dark:border-zinc-800 dark:bg-zinc-900',
                            maxWidth,
                        )}
                    >
                        <div className="h-1 w-full bg-gradient-to-r from-brand via-brand/70 to-transparent" />
                        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800/80">
                            <div>
                                <Dialog.Title className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                                    {title}
                                </Dialog.Title>
                                <Dialog.Description
                                    className={cn(
                                        'mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400',
                                        !description && 'sr-only',
                                    )}
                                >
                                    {description || title}
                                </Dialog.Description>
                            </div>
                            <Dialog.Close asChild>
                                <button
                                    type="button"
                                    className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                                >
                                    <X className="size-4" />
                                </button>
                            </Dialog.Close>
                        </div>
                        <div className="overflow-y-auto px-6 py-5">{children}</div>
                    </Dialog.Content>
                </div>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

export function Drawer({
    open,
    onClose,
    title,
    description,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <Dialog.Root
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className="animate-modal-overlay fixed inset-0 z-50 bg-zinc-950/45 backdrop-blur-[2px]" />
                <Dialog.Content className="animate-drawer-right fixed inset-y-2 right-2 z-50 flex w-[calc(100vw-1rem)] max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-2xl focus:outline-none dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="h-1 w-full bg-gradient-to-r from-brand via-brand/70 to-transparent" />
                    <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                        <div className="min-w-0">
                            <Dialog.Title className="truncate text-base font-semibold text-zinc-950 dark:text-zinc-50">
                                {title}
                            </Dialog.Title>
                            <Dialog.Description
                                className={cn(
                                    'mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400',
                                    !description && 'sr-only',
                                )}
                            >
                                {description || title}
                            </Dialog.Description>
                        </div>
                        <Dialog.Close asChild>
                            <button
                                type="button"
                                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                                <X className="size-4" />
                            </button>
                        </Dialog.Close>
                    </div>
                    <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
