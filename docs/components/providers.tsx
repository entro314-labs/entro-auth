"use client";

import type { ReactNode } from "react";
import { IrisProvider } from "@/components/iris/lib/provider";
import { Link } from "@/components/locale-link";

/** The link Iris components render: one that keeps internal links in the page's language. */
export function Providers({ children }: { children: ReactNode }) {
	return <IrisProvider link={Link}>{children}</IrisProvider>;
}
