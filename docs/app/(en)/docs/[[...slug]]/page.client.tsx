"use client";

import {
	Check,
	ChevronDown,
	Copy,
	ExternalLink,
	Link2,
	MessageCircle,
} from "lucide-react";
import { useState } from "react";
import { useChrome } from "@/components/i18n-provider";
import { Button } from "@/components/iris/button/button";
import { useCopyFeedback } from "@/components/iris/lib/use-copy-feedback";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/iris/popover/popover";
import { format } from "@/lib/dictionaries/format";

const markdownCache = new Map<string, string>();

/** Copies the page as Markdown (from its .md route) for pasting into an assistant. */
export function LLMCopyButton({ markdownUrl }: { markdownUrl: string }) {
	const { docs: t } = useChrome();
	const [state, setState] = useState<"idle" | "loading" | "copied" | "error">(
		"idle",
	);
	const copy = async () => {
		setState("loading");
		try {
			let text = markdownCache.get(markdownUrl);
			if (text === undefined) {
				const response = await fetch(markdownUrl);
				if (!response.ok)
					throw new Error(`Markdown request failed: ${response.status}`);
				text = await response.text();
				markdownCache.set(markdownUrl, text);
			}
			await navigator.clipboard.writeText(text);
			setState("copied");
		} catch (cause) {
			console.error("Could not copy the page as Markdown", cause);
			setState("error");
		}
		setTimeout(() => setState("idle"), 1900);
	};
	return (
		<Button
			variant="secondary"
			size="sm"
			loading={state === "loading"}
			onClick={() => void copy()}
		>
			{state === "copied" ? (
				<Check size={14} aria-hidden="true" />
			) : (
				<Copy size={14} aria-hidden="true" />
			)}
			{state === "copied"
				? t.copied
				: state === "error"
					? t.copyFailed
					: t.copyPage}
		</Button>
	);
}

/** Opens the page in an assistant or on GitHub, or copies its Markdown link. */
export function ViewOptions(props: { markdownUrl: string; githubUrl: string }) {
	const { docs: t } = useChrome();
	const markdownUrl = new URL(
		props.markdownUrl,
		typeof window !== "undefined"
			? window.location.origin
			: "https://auth.entro314.com",
	);
	const q = format(t.askAbout, { url: markdownUrl.toString() });
	const link = (base: string, params: Record<string, string>) => {
		const url = new URL(base);
		for (const [key, value] of Object.entries(params))
			url.searchParams.set(key, value);
		return url.toString();
	};
	const claude = link("https://claude.ai/new", { q });
	const gpt = link("https://chatgpt.com/", { hints: "search", q });
	const t3 = link("https://t3.chat/new", { q });
	const copilot = link("https://copilot.microsoft.com/", { q });
	const cursor = link("https://cursor.com/link/prompt", { text: q });
	const { state, copy } = useCopyFeedback();

	return (
		<Popover>
			<PopoverTrigger className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-button border border-line bg-surface px-3 text-label text-ink shadow-btn hover:bg-hover">
				{t.openIn}
				<ChevronDown size={14} aria-hidden="true" className="text-ink-2" />
			</PopoverTrigger>
			<PopoverContent align="end" className="grid min-w-56 gap-px p-1.5">
				<button
					type="button"
					onClick={() => void copy(markdownUrl.toString())}
					className="flex cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-label text-ink-2 hover:bg-hover hover:text-ink [&_svg]:size-3.5"
				>
					{state === "copied" ? (
						<Check aria-hidden="true" />
					) : (
						<Link2 aria-hidden="true" />
					)}
					{state === "copied"
						? t.copied
						: state === "error"
							? t.copyFailed
							: t.copyMarkdownLink}
				</button>
				{[
					{
						title: "GitHub",
						href: props.githubUrl,
						icon: (
							<svg fill="currentColor" role="img" viewBox="0 0 24 24">
								<title>GitHub</title>
								<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
							</svg>
						),
					},
					{
						title: "ChatGPT",
						href: gpt,
						icon: (
							<svg
								role="img"
								viewBox="0 0 24 24"
								fill="currentColor"
								xmlns="http://www.w3.org/2000/svg"
							>
								<title>OpenAI</title>
								<path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
							</svg>
						),
					},
					{
						title: "Claude",
						href: claude,
						icon: (
							<svg
								fill="currentColor"
								role="img"
								viewBox="0 0 24 24"
								xmlns="http://www.w3.org/2000/svg"
							>
								<title>Anthropic</title>
								<path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" />
							</svg>
						),
					},
					{
						title: "T3 Chat",
						href: t3,
						icon: <MessageCircle />,
					},
					{
						title: "Copilot",
						href: copilot,
						icon: (
							<svg
								fill="currentColor"
								role="img"
								viewBox="0 0 1322.9 1147.5"
								xmlns="http://www.w3.org/2000/svg"
							>
								<title>Microsoft</title>
								<path d="m711.19 265.2c-27.333 0-46.933 3.07-58.8 9.33 27.067-80.267 47.6-210.13 168-210.13 114.93 0 108.4 138.27 157.87 200.8zm107.33 112.93c-35.467 125.2-70 251.2-110.13 375.33-12.133 36.4-45.733 61.6-84 61.6h-136.27c9.3333-14 16.8-28.933 21.467-45.733 35.467-125.07 70-251.07 110.13-375.33 12.133-36.4 45.733-61.6 84-61.6h136.27c-9.3333 14-16.8 28.934-21.467 45.734m-316.13 704.8c-114.93 0-108.4-138.13-157.87-200.67h267.07c27.467 0 47.067-3.07 58.8-9.33-27.067 80.266-47.6 210-168 210m777.47-758.93h0.93c-32.667-38.266-82.267-57.866-146.67-57.866h-36.4c-34.533-2.8-65.333-26.134-76.533-58.8l-36.4-103.6c-21.463-61.737-80.263-103.74-145.73-103.74h-475.07c-175.6 0-251.2 225.07-292.27 361.33-38.267 127.07-126 341.73-24.267 462.13 46.667 55.067 116.67 57.867 183.07 57.867 34.533 2.8 65.333 26.133 76.533 58.8l36.4 103.6c21.467 61.733 80.267 103.73 145.6 103.73h475.2c175.47 0 251.07-225.07 292.27-361.33 30.8-100.8 68.133-224.93 66.267-324.8 0-50.534-11.2-100-42.933-137.33" />
							</svg>
						),
					},
					{
						title: "Cursor",
						href: cursor,
						icon: (
							<svg
								fill="currentColor"
								role="img"
								viewBox="0 0 466.73 532.09"
								xmlns="http://www.w3.org/2000/svg"
							>
								<title>Cursor</title>
								<path d="M457.43,125.94L244.42,2.96c-6.84-3.95-15.28-3.95-22.12,0L9.3,125.94c-5.75,3.32-9.3,9.46-9.3,16.11v247.99c0,6.65,3.55,12.79,9.3,16.11l213.01,122.98c6.84,3.95,15.28,3.95,22.12,0l213.01-122.98c5.75-3.32,9.3-9.46,9.3-16.11v-247.99c0-6.65-3.55-12.79-9.3-16.11h-.01ZM444.05,151.99l-205.63,356.16c-1.39,2.4-5.06,1.42-5.06-1.36v-233.21c0-4.66-2.49-8.97-6.53-11.31L24.87,145.67c-2.4-1.39-1.42-5.06,1.36-5.06h411.26c5.84,0,9.49,6.33,6.57,11.39h-.01Z" />
							</svg>
						),
					},
				].map((item) => (
					<a
						key={item.href}
						href={item.href}
						rel="noreferrer noopener"
						target="_blank"
						className="flex items-center gap-2.5 rounded-control px-2.5 py-2 text-label text-ink-2 no-underline hover:bg-hover hover:text-ink [&_svg]:size-3.5 [&_svg]:shrink-0"
					>
						{item.icon}
						{item.title}
						<ExternalLink aria-hidden="true" className="ms-auto text-ink-3" />
					</a>
				))}
			</PopoverContent>
		</Popover>
	);
}
