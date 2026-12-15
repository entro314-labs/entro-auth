"use client";

import { Check, Info, Minus } from "lucide-react";
import { Fragment, useState } from "react";
import SegmentedControl from "@/components/iris/segmented-control/segmented-control";
import { Tooltip } from "@/components/iris/tooltip/tooltip";
import type { Dictionary } from "@/lib/dictionaries";
import { format } from "@/lib/dictionaries/format";
import type {
	CompareRow,
	CompareSection,
	CompareValue,
	Plan,
} from "@/lib/plans";

type Labels = Omit<Dictionary["pricing"]["compare"], "sections">;

function Cell({ value, labels }: { value: CompareValue; labels: Labels }) {
	if (value === true)
		return (
			<>
				<Check
					className="inline-block size-4 text-accent-ink"
					strokeWidth={2.25}
					aria-hidden="true"
				/>
				<span className="sr-only">{labels.included}</span>
			</>
		);
	if (value === false)
		return (
			<>
				<Minus
					className="inline-block size-3.5 text-ink-3"
					aria-hidden="true"
				/>
				<span className="sr-only">{labels.notIncluded}</span>
			</>
		);
	if (typeof value === "string")
		return <span className="text-sm leading-body text-ink">{value}</span>;
	if ("addon" in value)
		return (
			<span className="grid">
				<span className="text-sm leading-body text-ink">{value.addon}</span>
				<span className="text-xs leading-body text-ink-2">{labels.addon}</span>
			</span>
		);
	const [main, note] = value;
	return (
		<span className="grid">
			<span className="text-sm leading-body text-ink">{main}</span>
			<span className="text-xs leading-body text-ink-2">{note}</span>
		</span>
	);
}

function RowLabel({ row, labels }: { row: CompareRow; labels: Labels }) {
	return (
		<span className="inline-flex items-center gap-1.5">
			{row.label}
			{row.tip ? (
				<Tooltip content={row.tip}>
					<button
						type="button"
						aria-label={format(labels.about, { label: row.label })}
						className="inline-grid size-5 place-items-center rounded-full text-ink-3 hover:text-ink"
					>
						<Info className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
					</button>
				</Tooltip>
			) : null}
		</span>
	);
}

function SectionRow({
	index,
	title,
	colSpan,
}: {
	index: number;
	title: string;
	colSpan: number;
}) {
	return (
		<tr>
			<th
				colSpan={colSpan}
				scope="colgroup"
				className={`bg-inset px-5 py-2.5 text-left ${index > 0 ? "border-t border-line" : ""}`}
			>
				<span className="voice text-xs text-record">
					{String(index + 1).padStart(2, "0")}
				</span>
				<span className="voice ml-3 text-xs text-ink">{title}</span>
			</th>
		</tr>
	);
}

/**
 * The full plan comparison: every plan side by side on wide screens, one chosen plan at a time on narrow
 * ones.
 */
export function ComparePlans({
	plans,
	sections,
	labels,
}: {
	plans: readonly Plan[];
	sections: readonly CompareSection[];
	labels: Labels;
}) {
	const [selected, setSelected] = useState<string>("plan-2");
	const selectedIndex = Math.max(
		plans.findIndex((plan) => plan.id === selected),
		0,
	);
	const selectedName = plans[selectedIndex]?.name ?? "";

	return (
		<>
			<div className="overflow-hidden rounded-surface bg-surface shadow-card max-[900px]:hidden">
				<table className="w-full table-fixed border-collapse text-left">
					<caption className="sr-only">{labels.caption}</caption>
					<colgroup>
						<col className="w-[34%]" />
						<col className="w-[22%]" />
						<col className="w-[22%]" />
						<col className="w-[22%]" />
					</colgroup>
					<thead>
						<tr>
							<th scope="col" className="px-5 py-5 align-bottom">
								<span className="sr-only">{labels.feature}</span>
							</th>
							{plans.map((plan) => (
								<th
									key={plan.id}
									scope="col"
									className="px-5 py-5 align-bottom"
								>
									<span className="display block text-[22px]">{plan.name}</span>
									<span className="voice mt-1 block text-xs font-normal text-ink-2">
										{plan.price}
										{plan.priceUnit ? ` ${plan.priceUnit}` : ""}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{sections.map((section, sectionIndex) => (
							<Fragment key={section.title}>
								<SectionRow
									index={sectionIndex}
									title={section.title}
									colSpan={4}
								/>
								{section.rows.map((row) => (
									<tr
										key={`${section.title}-${row.label}`}
										className="border-t border-line"
									>
										<th
											scope="row"
											className="px-5 py-3 align-top text-sm leading-body font-normal text-ink-2"
										>
											<RowLabel row={row} labels={labels} />
										</th>
										{row.values.map((value, index) => (
											<td
												key={plans[index]?.id ?? index}
												className="px-5 py-3 align-top"
											>
												<Cell value={value} labels={labels} />
											</td>
										))}
									</tr>
								))}
							</Fragment>
						))}
					</tbody>
				</table>
			</div>

			<div className="grid gap-4 min-[901px]:hidden">
				<SegmentedControl
					label={labels.planToCompare}
					options={plans.map((plan) => ({
						value: plan.id,
						label: plan.name,
					}))}
					value={selected}
					onValueChange={setSelected}
				/>
				<div className="overflow-hidden rounded-surface bg-surface shadow-card">
					<table className="w-full table-fixed border-collapse text-left">
						<caption className="sr-only">
							{format(labels.planCaption, { plan: selectedName })}
						</caption>
						<thead className="sr-only">
							<tr>
								<th scope="col">{labels.feature}</th>
								<th scope="col">{selectedName}</th>
							</tr>
						</thead>
						<tbody>
							{sections.map((section, sectionIndex) => (
								<Fragment key={section.title}>
									<SectionRow
										index={sectionIndex}
										title={section.title}
										colSpan={2}
									/>
									{section.rows.map((row) => (
										<tr
											key={`${section.title}-${row.label}`}
											className="border-t border-line"
										>
											<th
												scope="row"
												className="w-[56%] px-4 py-3 align-top text-sm leading-body font-normal text-ink-2"
											>
												<RowLabel row={row} labels={labels} />
											</th>
											<td className="px-4 py-3 text-right align-top">
												<Cell
													value={row.values[selectedIndex] ?? false}
													labels={labels}
												/>
											</td>
										</tr>
									))}
								</Fragment>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</>
	);
}
