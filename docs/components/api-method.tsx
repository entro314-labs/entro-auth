import { asMarkdown } from "fumadocs-core/server";
import { Link as LinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Children, isValidElement } from "react";
import { Code } from "@/components/docs/highlight";
import { Badge } from "@/components/iris/badge/badge";
import { Chip } from "@/components/iris/chip/chip";
import type { ApiMethodOptions, ApiMethodProperty } from "@/lib/api-method";
import { generateApiMethodExamples, parseApiMethod } from "@/lib/api-method";
import { apiMethodMarkdown } from "@/lib/llm-text";
import { ApiMethodTabs } from "./api-method-tabs";
import { Endpoint } from "./endpoint";

/** Flattens the highlighted code frame so it sits edge to edge inside the method card. */
const flushCode =
	"relative [&_figure]:my-0 [&_figure]:rounded-[0px] [&_figure]:border-0";

/**
 * Documents one Entro Auth endpoint from the TypeScript type written as its children: the endpoint line, notes,
 * a generated client and server call, and the parameter ledger. Client and server sit behind a segmented control;
 * `isExternalOnly` renders only the server panel.
 */
export function APIMethod({
	children,
	...options
}: ApiMethodOptions & { children: ReactNode }) {
	if (asMarkdown()) return apiMethodMarkdown(options, getTextContent(children));

	const {
		path,
		method,
		isServerOnly,
		isClientOnly,
		isExternalOnly,
		note,
		clientOnlyNote,
		serverOnlyNote,
	} = options;
	const definition = parseApiMethod(getTextContent(children));
	const examples = generateApiMethodExamples(definition, options);
	const properties = definition.properties;

	const serverPanel = (
		<>
			{isClientOnly || isServerOnly ? null : (
				<Endpoint method={method ?? "GET"} path={path} />
			)}
			<Notes note={note} extra={serverOnlyNote} />
			<div className={flushCode}>
				<Code code={examples.server} lang="ts" />
				{isClientOnly ? (
					<Unavailable>This is a client-only endpoint</Unavailable>
				) : null}
			</div>
			{!isClientOnly ? <Parameters properties={properties} isServer /> : null}
		</>
	);

	if (isExternalOnly) {
		return (
			<section className="not-prose my-6 overflow-hidden rounded-card border border-line bg-surface shadow-card">
				{serverPanel}
			</section>
		);
	}

	const pathId = path.replaceAll("/", "-");

	const clientPanel = (
		<>
			{isServerOnly ? null : <Endpoint method={method ?? "GET"} path={path} />}
			<Notes note={note} extra={clientOnlyNote} />
			<div className={flushCode}>
				<Code code={examples.client} lang="ts" />
				{isServerOnly ? (
					<Unavailable>This is a server-only endpoint</Unavailable>
				) : null}
			</div>
			{!isServerOnly ? (
				<Parameters properties={properties} isServer={false} />
			) : null}
		</>
	);

	return (
		<section
			id={`api-method${pathId}`}
			className="not-prose group/method my-6 scroll-mt-[100px] overflow-hidden rounded-card border border-line bg-surface shadow-card"
		>
			<ApiMethodTabs
				defaultValue={isServerOnly ? "server" : "client"}
				client={clientPanel}
				server={serverPanel}
				aside={
					<a
						href={`#api-method${pathId}`}
						aria-label={`Link to ${path}`}
						className="grid size-7 place-items-center rounded-button text-ink-3 transition-[color,background-color,opacity] duration-fast hover:bg-hover hover:text-ink focus-visible:opacity-100 md:opacity-0 md:group-hover/method:opacity-100"
					>
						<LinkIcon size={14} aria-hidden="true" />
					</a>
				}
			/>
		</section>
	);
}

function getTextContent(node: ReactNode): string {
	return Children.toArray(node)
		.map((child) =>
			isValidElement<{ children?: ReactNode }>(child)
				? getTextContent(child.props.children)
				: String(child),
		)
		.join("");
}

/** Covers the example of the side that cannot call this endpoint. Sits above the code frame's copy button. */
function Unavailable({ children }: { children: ReactNode }) {
	return (
		<div className="absolute inset-0 z-20 grid place-items-center bg-[color-mix(in_oklab,var(--surface)_72%,transparent)] backdrop-blur-[3px]">
			<span className="voice rounded-chip border border-line bg-surface px-3 py-1.5 text-xs text-ink-2 shadow-card">
				{children}
			</span>
		</div>
	);
}

/** The shared note and the note for this side, joined by a line break, under a small record-coloured eyebrow. */
function Notes({ note, extra }: { note?: string; extra?: string }) {
	if (!note && !extra) return null;
	return (
		<div className="border-b border-line bg-canvas px-4 py-3">
			<p className="voice mb-1 text-micro tracking-[0.08em] text-record uppercase">
				Notes
			</p>
			<p className="text-sm leading-body text-ink-2">
				{note ? inlineCode(note) : null}
				{extra ? (
					<>
						{note ? <br /> : null}
						{inlineCode(extra)}
					</>
				) : null}
			</p>
		</div>
	);
}

/** The parameter ledger for one side: server-only parameters are hidden on the client and client-only ones on the server. */
function Parameters({
	properties,
	isServer,
}: {
	properties: ApiMethodProperty[];
	isServer: boolean;
}) {
	const visibleProperties = properties.filter(
		(property) =>
			!(property.serverOnly && isServer === false) &&
			!(property.clientOnly && isServer === true),
	);

	if (!visibleProperties.length) return null;

	return (
		<div className="border-t border-line">
			<div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-2">
				<p className="voice text-micro tracking-[0.08em] text-record uppercase">
					Parameters
				</p>
				<p className="voice text-micro text-ink-3">
					{String(visibleProperties.length).padStart(2, "0")}
				</p>
			</div>
			<PropertyList properties={visibleProperties} />
		</div>
	);
}

/** Groups each `Object` property with the properties nested under its path, then renders them as ledger rows. */
function PropertyList({
	properties,
	nested = false,
}: {
	properties: ApiMethodProperty[];
	nested?: boolean;
}) {
	const groups: {
		property: ApiMethodProperty;
		children: ApiMethodProperty[];
	}[] = [];
	let propertyIndex = 0;

	while (propertyIndex < properties.length) {
		const property = properties[propertyIndex];
		if (property.type === "Object") {
			const parentSegments = [...property.path, property.name];
			const children: ApiMethodProperty[] = [];
			propertyIndex++;
			while (
				propertyIndex < properties.length &&
				properties[propertyIndex].path.length >= parentSegments.length &&
				parentSegments.every(
					(segment, index) => properties[propertyIndex].path[index] === segment,
				)
			) {
				children.push(properties[propertyIndex]);
				propertyIndex++;
			}
			groups.push({ property, children });
		} else {
			groups.push({ property, children: [] });
			propertyIndex++;
		}
	}

	return (
		<ul className={nested ? "mt-3 ml-1 border-l border-line" : "px-4 pb-1"}>
			{groups.map((group) => (
				<li
					key={`${group.property.path.join(".")}.${group.property.name}`}
					className={
						nested
							? "border-b border-line py-3 pl-4 last:border-b-0 last:pb-0"
							: "border-t border-line py-3.5"
					}
				>
					<PropertyRow property={group.property} />
					{group.property.description ? (
						<p className="mt-1.5 max-w-[62ch] text-sm leading-body text-ink-2">
							{inlineCode(group.property.description)}
						</p>
					) : null}
					{group.children.length > 0 ? (
						<PropertyList properties={group.children} nested />
					) : null}
				</li>
			))}
		</ul>
	);
}

/** Name in the voice, type in ink-3, then the server marker and the required or optional marker at the right. */
function PropertyRow({ property }: { property: ApiMethodProperty }) {
	return (
		<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
			<code className="voice text-[13px] font-medium text-ink">
				{property.name}
			</code>
			<span className="voice min-w-0 text-xs break-words text-ink-3">
				{property.type}
				{property.nullable ? " | null" : ""}
			</span>
			<span className="ml-auto flex items-center gap-2">
				{property.serverOnly ? (
					<Badge size="sm" variant="soft">
						Server only
					</Badge>
				) : null}
				<span
					className={
						property.optional
							? "voice text-micro tracking-[0.06em] text-ink-3 uppercase"
							: "voice text-micro tracking-[0.06em] text-record uppercase"
					}
				>
					{property.optional ? "Optional" : "Required"}
				</span>
			</span>
		</div>
	);
}

/** Renders `backtick` spans of a description or note as Iris chips. */
function inlineCode(input: string): ReactNode {
	return input
		.split(/(`[^`]+`)/g)
		.map((part, index) =>
			part.startsWith("`") && part.endsWith("`") ? (
				<Chip key={index}>{part.slice(1, -1)}</Chip>
			) : (
				<span key={index}>{part}</span>
			),
		);
}
