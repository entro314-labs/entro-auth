"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import SegmentedControl from "@/components/iris/segmented-control/segmented-control";

type Side = "client" | "server";

const sides = [
	{ value: "client", label: "Client" },
	{ value: "server", label: "Server" },
];

/**
 * The client and server switch of an API method card. Both panels are rendered on the server and stay in the
 * document; the one not chosen is hidden.
 */
export function ApiMethodTabs({
	defaultValue,
	client,
	server,
	aside,
}: {
	defaultValue: Side;
	client: ReactNode;
	server: ReactNode;
	/** Shown at the right end of the switch bar, such as the link to this method. */
	aside?: ReactNode;
}) {
	const [side, setSide] = useState<Side>(defaultValue);
	return (
		<>
			<div className="flex items-center justify-between gap-3 border-b border-line bg-canvas px-3 py-2">
				<SegmentedControl
					size="sm"
					label="Example"
					options={sides}
					value={side}
					onValueChange={(value) =>
						setSide(value === "server" ? "server" : "client")
					}
				/>
				{aside}
			</div>
			<div hidden={side !== "client"}>{client}</div>
			<div hidden={side !== "server"}>{server}</div>
		</>
	);
}
