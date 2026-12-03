import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { IconView } from '@/components/admin/IconView';
import { Badge, Button } from '@/components/ui/primitives';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { AdminMenuNode } from '@/types/admin';

function collectDescendantIds(node: AdminMenuNode): number[] {
    const ids = [node.id];
    for (const child of node.children) {
        ids.push(...collectDescendantIds(child));
    }
    return ids;
}

function buildParentMap(
    nodes: AdminMenuNode[],
    parentId: number | null = null,
    map = new Map<number, number | null>(),
) {
    for (const node of nodes) {
        map.set(node.id, parentId);
        buildParentMap(node.children, node.id, map);
    }
    return map;
}

function collectAllIds(nodes: AdminMenuNode[]): number[] {
    const ids: number[] = [];
    for (const n of nodes) {
        ids.push(...collectDescendantIds(n));
    }
    return ids;
}

export function PermissionTree({
    nodes,
    selectedIds,
    onChange,
    disabled = false,
}: {
    nodes: AdminMenuNode[];
    selectedIds: number[];
    onChange: (ids: number[]) => void;
    disabled?: boolean;
}) {
    const { t, menuTitle } = useI18n();
    const allIds = useMemo(() => collectAllIds(nodes), [nodes]);
    const parentMap = useMemo(() => buildParentMap(nodes), [nodes]);
    const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
    const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    const toggleNode = (node: AdminMenuNode) => {
        if (disabled) {
            return;
        }
        const next = new Set(selectedSet);
        const subtreeIds = collectDescendantIds(node);
        const isChecked = next.has(node.id);

        if (isChecked) {
            for (const id of subtreeIds) {
                next.delete(id);
            }
        } else {
            for (const id of subtreeIds) {
                next.add(id);
            }
            let currParent = parentMap.get(node.id) ?? null;
            while (currParent !== null) {
                next.add(currParent);
                currParent = parentMap.get(currParent) ?? null;
            }
        }
        onChange(Array.from(next));
    };

    const renderNode = (node: AdminMenuNode, depth: number) => {
        const hasChildren = node.children.length > 0;
        const isCollapsed = Boolean(collapsed[node.id]);
        const checked = selectedSet.has(node.id);

        return (
            <div key={node.id} className="select-none">
                <div
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                    style={{ paddingLeft: `${depth * 20 + 8}px` }}
                >
                    {hasChildren ? (
                        <button
                            type="button"
                            onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                            className="cursor-pointer rounded p-0.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                        >
                            {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                        </button>
                    ) : (
                        <span className="inline-block w-4.5" />
                    )}

                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleNode(node)}
                        className="flex flex-1 cursor-pointer items-center gap-2 text-left text-xs disabled:cursor-not-allowed"
                    >
                        <span
                            className={cn(
                                'flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
                                checked
                                    ? 'border-brand bg-brand text-brand-fg'
                                    : 'border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900',
                            )}
                        >
                            {checked && <Check className="size-3 stroke-[2.5]" />}
                        </span>
                        {node.icon && <IconView name={node.icon} className="size-3.5 text-zinc-500" />}
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{menuTitle(node)}</span>
                        <Badge
                            variant={
                                node.type === 'directory' ? 'secondary' : node.type === 'menu' ? 'outline' : 'warning'
                            }
                        >
                            {node.type === 'directory'
                                ? t('目录', 'Dir')
                                : node.type === 'menu'
                                  ? t('菜单', 'Menu')
                                  : t('按钮', 'Button')}
                        </Badge>
                        {node.permission && (
                            <code className="ml-auto rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                {node.permission}
                            </code>
                        )}
                    </button>
                </div>

                {hasChildren && !isCollapsed && <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>}
            </div>
        );
    };

    return (
        <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-3.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/60">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t('已授权', 'Authorized')} <span className="font-bold text-brand">{selectedIds.length}</span> /{' '}
                    {allIds.length} {t('项权限节点', 'nodes')}
                </span>
                {!disabled && (
                    <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => onChange(allIds)} className="h-7 px-2 text-xs">
                            {t('全选', 'Select All')}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onChange([])} className="h-7 px-2 text-xs">
                            {t('清空', 'Clear')}
                        </Button>
                    </div>
                )}
            </div>
            <div className="max-h-72 overflow-y-auto p-2">{nodes.map((n) => renderNode(n, 0))}</div>
        </div>
    );
}
