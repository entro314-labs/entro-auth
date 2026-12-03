"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IrisProvider } from "@/components/iris/lib/provider";

/** The link Iris components render. */
export function Providers({ children }: { children: ReactNode }) {
	return <IrisProvider link={Link}>{children}</IrisProvider>;
}
