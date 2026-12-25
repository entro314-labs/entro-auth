import { logSafe } from "@entro-auth/saml-idp/tools";
import chalk from "chalk";

type Status = "pass" | "warn" | "fail" | "info";

/** One fact, or several lines of them. */
type Value = string | string[];

/** What a command found: sections of facts, and checks that passed or did not. */
export interface Report {
	readonly sections: { title: string; fields: Record<string, Value> }[];
	readonly checks: { status: Status; message: string }[];
	/** For `--json` only: what a script may want in full. */
	readonly data: Record<string, unknown>;
	/** Adds a section; fields without a value are left out. */
	section(
		title: string,
		fields: Record<string, Value | number | boolean | null | undefined>,
	): void;
	pass(message: string): void;
	warn(message: string): void;
	/** A failed check: the command exits with 1. */
	fail(message: string): void;
	info(message: string): void;
}

export function createReport(): Report {
	const checks: Report["checks"] = [];
	const sections: Report["sections"] = [];
	const add = (status: Status) => (message: string) => {
		checks.push({ status, message });
	};
	return {
		sections,
		checks,
		data: {},
		section(title, fields) {
			const kept: Record<string, Value> = {};
			for (const [label, value] of Object.entries(fields)) {
				if (value === undefined || value === null) continue;
				if (value === "" || (Array.isArray(value) && !value.length)) continue;
				kept[label] = Array.isArray(value) ? value : String(value);
			}
			sections.push({ title, fields: kept });
		},
		pass: add("pass"),
		warn: add("warn"),
		fail: add("fail"),
		info: add("info"),
	};
}

export const hasFailed = (report: Report) =>
	report.checks.some((check) => check.status === "fail");

const ICON: Record<Status, string> = {
	pass: chalk.green("✓"),
	warn: chalk.yellow("!"),
	fail: chalk.red("✗"),
	info: chalk.cyan("i"),
};

/**
 * One line of a message or a server's answer. Both are someone else's text: without its line
 * breaks and control characters it can neither pass for a line of the report nor drive the
 * terminal.
 */
const line = (text: string) => logSafe(text, 4096);

export function renderText(report: Report): string {
	const lines: string[] = [];
	for (const { title, fields } of report.sections) {
		lines.push(chalk.bold(line(title)));
		const width = Math.max(0, ...Object.keys(fields).map((l) => l.length));
		for (const [label, value] of Object.entries(fields)) {
			const [first = "", ...rest] = [value].flat();
			lines.push(`  ${chalk.dim(label.padEnd(width))}  ${line(first)}`);
			for (const more of rest)
				lines.push(`  ${" ".repeat(width)}  ${line(more)}`);
		}
		lines.push("");
	}
	if (report.checks.length) {
		lines.push(chalk.bold("Checks"));
		for (const { status, message } of report.checks)
			lines.push(`  ${ICON[status]} ${line(message)}`);
	}
	return lines.join("\n").trimEnd();
}

/**
 * What a terminal acts on instead of showing: control characters other than tab and line feed,
 * and the characters that hide text or turn its direction.
 */
const UNPRINTABLE =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2028\u2029\u2060-\u2069\ufeff]/g;

/** JSON of someone else's text, safe to print. It parses to the same value. */
export const printJson = (value: unknown): string =>
	JSON.stringify(value, null, 2).replace(
		UNPRINTABLE,
		(c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);

export function renderJson(report: Report): string {
	const { sections, checks, data } = report;
	return printJson({ ok: !hasFailed(report), sections, checks, data });
}

/** Indents XML for reading. Not the message any more: a signature over it does not verify. */
export function renderXml(xml: string): string {
	let depth = 0;
	return xml
		.split(/(?<=>)\s*(?=<)/)
		.map((text) => {
			if (text.startsWith("</")) depth = Math.max(0, depth - 1);
			const indented = `${"  ".repeat(depth)}${text}`;
			if (/^<[^!?/]/.test(text) && !text.endsWith("/>") && !text.includes("</"))
				depth++;
			return indented;
		})
		.join("\n")
		.replace(UNPRINTABLE, (c) => `&#x${c.charCodeAt(0).toString(16)};`);
}
