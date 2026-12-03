"use client";

import { Check, Minus } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "../button/button";
import { cn } from "../lib/utils";

export interface PermissionRole {
	id: string;
	label: string;
	/** A role whose grants this one starts from. */
	inherits?: string;
}

export interface PermissionCapability {
	id: string;
	label: string;
	/** Capabilities with the same group sit under one heading. */
	group?: string;
}

/** Explicit grants by role, then capability: `true` grants, `false` denies, missing inherits. */
export type PermissionGrants = Record<string, Record<string, boolean>>;

export interface PermissionsMatrixProps {
	roles: PermissionRole[];
	capabilities: PermissionCapability[];
	/** The saved grants. Edits stay pending until Save. */
	value: PermissionGrants;
	/** Called with the new grants when the pending changes are saved. */
	onSave: (grants: PermissionGrants) => void | Promise<void>;
	label?: string;
	className?: string;
}

/** Whether a role has a capability: its own grant, else what the role it inherits from has. */
export function effectiveGrant(
	grants: PermissionGrants,
	roles: PermissionRole[],
	roleId: string,
	capabilityId: string,
	seen = new Set<string>(),
): { granted: boolean; inherited: boolean } {
	const own = grants[roleId]?.[capabilityId];
	if (own !== undefined) return { granted: own, inherited: false };
	const parent = roles.find((role) => role.id === roleId)?.inherits;
	if (!parent || seen.has(parent)) return { granted: false, inherited: false };
	seen.add(roleId);
	return {
		granted: effectiveGrant(grants, roles, parent, capabilityId, seen).granted,
		inherited: true,
	};
}

/**
 * Roles across the top and capabilities down the side. Each cell grants or denies, shows when a
 * grant comes from an inherited role, and rows and columns can be granted or cleared at once.
 * Changes stay pending, listed in a review before Save.
 */
export function PermissionsMatrix({
	roles,
	capabilities,
	value,
	onSave,
	label = "Permissions",
	className,
}: PermissionsMatrixProps) {
	const uid = useId();
	const [draft, setDraft] = useState<PermissionGrants>(value);
	const [saving, setSaving] = useState(false);
	const set = (pairs: Array<[string, string, boolean]>) =>
		setDraft((current) => {
			const next: PermissionGrants = { ...current };
			for (const [role, capability, granted] of pairs)
				next[role] = { ...next[role], [capability]: granted };
			return next;
		});

	const changes = roles.flatMap((role) =>
		capabilities.flatMap((capability) => {
			const before = effectiveGrant(
				value,
				roles,
				role.id,
				capability.id,
			).granted;
			const after = effectiveGrant(
				draft,
				roles,
				role.id,
				capability.id,
			).granted;
			return before === after ? [] : [{ role, capability, after }];
		}),
	);
	const groups = capabilities.reduce<
		Array<{ label?: string; items: PermissionCapability[] }>
	>((runs, capability) => {
		const last = runs.at(-1);
		if (last && last.label === capability.group) last.items.push(capability);
		else runs.push({ label: capability.group, items: [capability] });
		return runs;
	}, []);

	return (
		<section
			aria-labelledby={`${uid}-label`}
			className={cn("grid min-w-0 gap-4 font-body text-ink", className)}
		>
			<h3 id={`${uid}-label`} className="m-0 text-sm font-medium">
				{label}
			</h3>
			{/* A rounded tray: the head sits on it, the rows on a card inside it whose corners run
          concentric with the tray's. */}
			<div className="min-w-0 rounded-window bg-canvas px-1 pb-1">
				<div className="overflow-x-auto rounded-card">
					<table className="w-full border-separate border-spacing-0 text-sm [&>tbody:first-of-type>tr:first-child>*:first-child]:rounded-tl-card [&>tbody:first-of-type>tr:first-child>*:last-child]:rounded-tr-card [&>tbody:last-of-type>tr:last-child>*]:border-b-0 [&>tbody:last-of-type>tr:last-child>*:first-child]:rounded-bl-card [&>tbody:last-of-type>tr:last-child>*:last-child]:rounded-br-card">
						<caption className="sr-only">{label}: capabilities by role</caption>
						<thead>
							<tr>
								<th
									scope="col"
									className="relative h-12 px-4 text-left text-xs font-medium text-ink-2 after:absolute after:top-1/2 after:right-0 after:h-4 after:w-px after:-translate-y-1/2 after:bg-line-strong after:content-[''] last:after:hidden"
								>
									Capability
								</th>
								{roles.map((role) => {
									const all = capabilities.every(
										(capability) =>
											effectiveGrant(draft, roles, role.id, capability.id)
												.granted,
									);
									return (
										<th
											key={role.id}
											aria-label={role.label}
											scope="col"
											className="relative h-12 px-3 text-center after:absolute after:top-1/2 after:right-0 after:h-4 after:w-px after:-translate-y-1/2 after:bg-line-strong after:content-[''] last:after:hidden"
										>
											<span className="grid justify-items-center gap-0.5">
												<span className="text-sm font-medium">
													{role.label}
												</span>
												<button
													type="button"
													onClick={() =>
														set(
															capabilities.map((capability) => [
																role.id,
																capability.id,
																!all,
															]),
														)
													}
													className="cursor-pointer rounded-chip border-0 bg-transparent px-1 text-caption font-normal text-ink-2 hover:bg-hover hover:text-ink"
												>
													{all ? "Clear all" : "Grant all"}
													<span className="sr-only"> for {role.label}</span>
												</button>
											</span>
										</th>
									);
								})}
							</tr>
						</thead>
						{groups.map((group) => (
							<tbody key={group.label ?? group.items[0]?.id}>
								{group.label ? (
									<tr>
										<th
											scope="colgroup"
											colSpan={roles.length + 1}
											className="h-8 border-b border-line-soft bg-inset px-4 text-left text-xs font-medium text-ink-2"
										>
											{group.label}
										</th>
									</tr>
								) : null}
								{group.items.map((capability) => {
									const all = roles.every(
										(role) =>
											effectiveGrant(draft, roles, role.id, capability.id)
												.granted,
									);
									return (
										<tr key={capability.id}>
											<th
												scope="row"
												className="h-11 border-b border-line-soft bg-surface px-4 text-left font-normal"
											>
												<span className="flex items-center justify-between gap-3">
													{capability.label}
													<button
														type="button"
														onClick={() =>
															set(
																roles.map((role) => [
																	role.id,
																	capability.id,
																	!all,
																]),
															)
														}
														className="flex-none cursor-pointer rounded-chip border-0 bg-transparent px-1 text-caption text-ink-2 hover:bg-hover hover:text-ink"
													>
														{all ? "Clear row" : "Grant row"}
														<span className="sr-only">
															{" "}
															for {capability.label}
														</span>
													</button>
												</span>
											</th>
											{roles.map((role) => {
												const { granted, inherited } = effectiveGrant(
													draft,
													roles,
													role.id,
													capability.id,
												);
												const changed =
													effectiveGrant(value, roles, role.id, capability.id)
														.granted !== granted;
												const parent = roles.find(
													(other) => other.id === role.inherits,
												);
												return (
													<td
														key={role.id}
														className="border-b border-line-soft bg-surface px-3 text-center"
													>
														<button
															type="button"
															role="checkbox"
															aria-checked={granted}
															aria-label={`${capability.label}, ${role.label}${inherited && parent ? `, from ${parent.label}` : ""}`}
															title={
																inherited && parent
																	? `Inherited from ${parent.label}`
																	: undefined
															}
															onClick={() =>
																set([[role.id, capability.id, !granted]])
															}
															className={cn(
																"relative inline-grid size-[22px] cursor-pointer place-items-center rounded-chip border transition-[background-color,border-color] duration-fast ease-standard motion-reduce:transition-none",
																granted
																	? inherited
																		? "border-line-strong bg-hover text-ink-2"
																		: "border-control-on bg-control-on text-control-glyph"
																	: "border-line-strong bg-surface text-ink-3",
																changed &&
																	"shadow-[0_0_0_2px_var(--accent-tint)]",
															)}
														>
															{granted ? (
																<Check
																	size={14}
																	strokeWidth={2.4}
																	aria-hidden="true"
																/>
															) : inherited ? (
																<Minus
																	size={14}
																	strokeWidth={2}
																	aria-hidden="true"
																/>
															) : null}
														</button>
													</td>
												);
											})}
										</tr>
									);
								})}
							</tbody>
						))}
					</table>
				</div>
			</div>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
				<span className="inline-flex items-center gap-1.5">
					<span
						className="inline-grid size-3.5 place-items-center rounded-chip bg-control-on text-control-glyph"
						aria-hidden="true"
					>
						<Check size={10} strokeWidth={3} />
					</span>
					Granted
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span
						className="inline-grid size-3.5 place-items-center rounded-chip border border-line-strong bg-hover"
						aria-hidden="true"
					>
						<Check size={10} strokeWidth={3} />
					</span>
					Inherited
				</span>
			</div>
			{changes.length ? (
				<div
					className="grid gap-3 rounded-card border border-line bg-surface p-4"
					role="region"
					aria-label="Pending changes"
				>
					<span className="text-sm font-medium">
						{changes.length} {changes.length === 1 ? "change" : "changes"} to
						save
					</span>
					<ul className="m-0 grid list-none gap-1 p-0 text-sm">
						{changes.map((change) => (
							<li
								key={`${change.role.id}-${change.capability.id}`}
								className="flex gap-2"
							>
								<span className={change.after ? "text-green" : "text-red"}>
									{change.after ? "Grant" : "Remove"}
								</span>
								<span>
									{change.capability.label}{" "}
									<span className="text-ink-2">for</span> {change.role.label}
								</span>
							</li>
						))}
					</ul>
					<div className="flex gap-2">
						<Button
							size="sm"
							loading={saving}
							onClick={async () => {
								setSaving(true);
								try {
									await onSave(draft);
								} finally {
									setSaving(false);
								}
							}}
						>
							Save changes
						</Button>
						<Button size="sm" variant="ghost" onClick={() => setDraft(value)}>
							Discard
						</Button>
					</div>
				</div>
			) : null}
		</section>
	);
}

export default PermissionsMatrix;
