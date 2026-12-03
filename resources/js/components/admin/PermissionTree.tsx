import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { IconView } from '@/components/admin/IconView';
import { Badge, Button } from '@/components/ui/primitives';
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
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                    style={{ paddingLeft: `${depth * 20 + 8}px` }}
                >
                    {hasChildren ? (
                        <button
                            type="button"
                            onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                        >
                            {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                        </button>
                    ) : (
                        <span className="inline-block w-4.5" />
                    )}

                    <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleNode(node)}
                            className="size-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                        />
                        {node.icon && <IconView name={node.icon} className="size-3.5 text-zinc-500" />}
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{node.title}</span>
                        <Badge
                            variant={
                                node.type === 'directory' ? 'secondary' : node.type === 'menu' ? 'outline' : 'warning'
                            }
                        >
                            {node.type === 'directory' ? '目录' : node.type === 'menu' ? '菜单' : '按钮'}
                        </Badge>
                        {node.permission && (
                            <code className="ml-auto rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                {node.permission}
                            </code>
                        )}
                    </label>
                </div>

                {hasChildren && !isCollapsed && <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>}
            </div>
        );
    };

    return (
        <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    已选 {selectedIds.length} / {allIds.length} 项权限节点
                </span>
                {!disabled && (
                    <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => onChange(allIds)} className="h-7 px-2 text-xs">
                            全选
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onChange([])} className="h-7 px-2 text-xs">
                            清空
                        </Button>
                    </div>
                )}
            </div>
            <div className="max-h-72 overflow-y-auto p-2">{nodes.map((n) => renderNode(n, 0))}</div>
        </div>
    );
}
