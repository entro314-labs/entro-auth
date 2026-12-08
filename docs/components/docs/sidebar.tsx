"use client";

import type { Folder, Item, Node, Root } from "fumadocs-core/page-tree";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { usePageTree } from "@/components/docs/provider";
import { useChrome } from "@/components/i18n-provider";
import { Badge } from "@/components/iris/badge/badge";
import { cn } from "@/components/iris/lib/utils";
import { Link } from "@/components/locale-link";

interface Section {
	id: string;
	name: ReactNode;
	children: Node[];
	index?: Item;
}

/** Root pages form the first section ("Get started"); each root folder is a section of its own. */
function getSections(tree: Root, rootName: string): Section[] {
	const loose = tree.children.filter((node) => node.type !== "folder");
	const sections: Section[] = [];
	if (loose.length > 0)
		sections.push({
			id: "root",
			name: tree.name ?? rootName,
			children: loose,
		});
	for (const node of tree.children) {
		if (node.type !== "folder") continue;
		sections.push({
			id: node.$id ?? String(sections.length),
			name: node.name,
			children: node.children,
			index: node.index,
		});
	}
	return sections;
}

function contains(node: Node | Section, pathname: string): boolean {
	if ("type" in node) {
		if (node.type === "separator") return false;
		if (node.type === "page") return node.url === pathname;
		if (node.index?.url === pathname) return true;
		return node.children.some((child) => contains(child, pathname));
	}
	return (
		node.index?.url === pathname ||
		node.children.some((child) => contains(child, pathname))
	);
}

/** The docs navigation: numbered sections that fold, with the current page marked. */
export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
	const tree = usePageTree();
	const pathname = usePathname() ?? "/docs";
	const { docs: t } = useChrome();
	const sections = getSections(tree, t.getStarted);
	const ref = useRef<HTMLElement>(null);

	// Bring the current page into view when the sidebar first renders.
	useEffect(() => {
		ref.current
			?.querySelector('[aria-current="page"]')
			?.scrollIntoView({ block: "center" });
	}, []);

	return (
		<nav ref={ref} aria-label={t.navigation} className="grid gap-1 pb-10">
			{sections.map((section, index) => (
				<SidebarSection
					key={section.id}
					index={index + 1}
					section={section}
					pathname={pathname}
					defaultOpen={index === 0 || contains(section, pathname)}
					onNavigate={onNavigate}
				/>
			))}
		</nav>
	);
}

function SidebarSection({
	index,
	section,
	pathname,
	defaultOpen,
	onNavigate,
}: {
	index: number;
	section: Section;
	pathname: string;
	defaultOpen: boolean;
	onNavigate?: () => void;
}) {
	const [open, setOpen] = useState(defaultOpen);
	const id = useId();
	const active = contains(section, pathname);
	useEffect(() => {
		if (active) setOpen(true);
	}, [active]);
	return (
		<div>
			<button
				type="button"
				aria-expanded={open}
				aria-controls={id}
				onClick={() => setOpen((value) => !value)}
				className="group flex w-full cursor-pointer items-center gap-3 rounded-control px-2 py-2 text-left hover:bg-hover"
			>
				<span className="voice w-5 text-code-sm text-record">
					{String(index).padStart(2, "0")}
				</span>
				<span
					className={cn(
						"flex-1 text-label font-semibold",
						active ? "text-ink" : "text-ink-2 group-hover:text-ink",
					)}
				>
					{section.name}
				</span>
				<ChevronRight
					size={14}
					aria-hidden="true"
					className={cn(
						"text-ink-3 transition-transform duration-fast",
						open && "rotate-90",
					)}
				/>
			</button>
			<div
				id={id}
				hidden={!open}
				className="mt-0.5 mb-2 ml-[18px] border-l border-line pl-2"
			>
				{section.index ? (
					<PageLink
						node={section.index}
						pathname={pathname}
						onNavigate={onNavigate}
					/>
				) : null}
				<NodeList
					nodes={section.children}
					pathname={pathname}
					onNavigate={onNavigate}
				/>
			</div>
		</div>
	);
}

function NodeList({
	nodes,
	pathname,
	onNavigate,
}: {
	nodes: Node[];
	pathname: string;
	onNavigate?: () => void;
}) {
	return (
		<ul className="grid gap-px">
			{nodes.map((node, index) => {
				if (node.type === "separator")
					return (
						<li
							key={`sep-${index}`}
							className="voice mt-4 mb-1 px-2 text-micro tracking-[0.08em] text-ink-3 uppercase"
						>
							{node.name}
						</li>
					);
				if (node.type === "folder")
					return (
						<li key={node.$id ?? `folder-${index}`}>
							<FolderNode
								folder={node}
								pathname={pathname}
								onNavigate={onNavigate}
							/>
						</li>
					);
				return (
					<li key={node.url}>
						<PageLink node={node} pathname={pathname} onNavigate={onNavigate} />
					</li>
				);
			})}
		</ul>
	);
}

function FolderNode({
	folder,
	pathname,
	onNavigate,
}: {
	folder: Folder;
	pathname: string;
	onNavigate?: () => void;
}) {
	const active = contains(folder, pathname);
	const [open, setOpen] = useState(active || folder.defaultOpen === true);
	const id = useId();
	useEffect(() => {
		if (active) setOpen(true);
	}, [active]);
	const children = folder.children.filter((node) => node !== folder.index);
	const { docs: t } = useChrome();
	return (
		<div>
			<div className="flex items-center">
				{folder.index ? (
					<PageLink
						node={folder.index}
						label={folder.name}
						pathname={pathname}
						onNavigate={onNavigate}
						className="flex-1"
					/>
				) : (
					<span className="flex-1 px-2 py-1.5 text-sm text-ink-2">
						{folder.name}
					</span>
				)}
				<button
					type="button"
					aria-expanded={open}
					aria-controls={id}
					aria-label={open ? t.collapse : t.expand}
					onClick={() => setOpen((value) => !value)}
					className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-ink-3 hover:bg-hover hover:text-ink"
				>
					<ChevronRight
						size={13}
						aria-hidden="true"
						className={cn(
							"transition-transform duration-fast",
							open && "rotate-90",
						)}
					/>
				</button>
			</div>
			<div id={id} hidden={!open} className="ml-3 border-l border-line pl-2">
				<NodeList
					nodes={children}
					pathname={pathname}
					onNavigate={onNavigate}
				/>
			</div>
		</div>
	);
}

function PageLink({
	node,
	label,
	pathname,
	onNavigate,
	className,
}: {
	node: Item;
	label?: ReactNode;
	pathname: string;
	onNavigate?: () => void;
	className?: string;
}) {
	// The page-tree plugin (lib/page-tree.ts) copies sidebarTitle and sidebarBadge from frontmatter onto the node.
	const sidebarTitle =
		"sidebarTitle" in node && typeof node.sidebarTitle === "string"
			? node.sidebarTitle
			: undefined;
	const sidebarBadge =
		"sidebarBadge" in node && typeof node.sidebarBadge === "string"
			? node.sidebarBadge
			: undefined;
	const current = node.url === pathname;
	return (
		<Link
			href={node.url}
			onClick={onNavigate}
			aria-current={current ? "page" : undefined}
			className={cn(
				"flex min-h-8 items-center gap-2 rounded-control px-2 py-1.5 text-sm leading-snug no-underline transition-colors duration-fast",
				current
					? "bg-accent-tint font-medium text-accent-ink"
					: "text-ink-2 hover:bg-hover hover:text-ink",
				className,
			)}
		>
			<span className="flex-1">{sidebarTitle ?? label ?? node.name}</span>
			{sidebarBadge ? (
				<Badge size="sm" tone="info" variant="soft">
					{sidebarBadge}
				</Badge>
			) : null}
		</Link>
	);
}
