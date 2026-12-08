"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { useChrome } from "@/components/i18n-provider";
import {
	Drawer,
	DrawerContent,
	DrawerTrigger,
} from "@/components/iris/drawer/drawer";
import { DocsSidebar } from "./sidebar";

/** Under 1024px the sidebar moves into a drawer opened from a bar above the page. */
export function DocsMobileNav() {
	const [open, setOpen] = useState(false);
	const { docs: t } = useChrome();
	return (
		<div className="sticky top-16 z-10 hidden border-b border-line bg-page px-4 py-2 max-[1024px]:block">
			<Drawer open={open} onOpenChange={setOpen}>
				<DrawerTrigger className="flex cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-label text-ink-2 hover:bg-hover hover:text-ink">
					<Menu size={16} aria-hidden="true" />
					{t.menu}
				</DrawerTrigger>
				<DrawerContent
					side="left"
					title={t.navigation}
					closeLabel={t.closeMenu}
					className="[--drawer-size:20rem]"
				>
					<DocsSidebar onNavigate={() => setOpen(false)} />
				</DrawerContent>
			</Drawer>
		</div>
	);
}
