"use client";

import { Check, Languages } from "lucide-react";
import { usePathname } from "next/navigation";
import { useChrome, useLang } from "@/components/i18n-provider";
import { cn } from "@/components/iris/lib/utils";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/iris/popover/popover";
import { i18n, languageInfo, switchLanguagePath } from "@/lib/i18n";

/**
 * Links to the current page in every language, each named in its own language. Plain anchors: English and the
 * prefixed languages have separate root layouts, so switching loads the whole document anyway.
 */
function LanguageLinks({ className }: { className?: string }) {
	const pathname = usePathname() ?? "/";
	const lang = useLang();
	return (
		<ul className={className}>
			{i18n.languages.map((target) => {
				const current = target === lang;
				return (
					<li key={target}>
						<a
							href={switchLanguagePath(pathname, target)}
							hrefLang={languageInfo[target].tag}
							lang={languageInfo[target].tag}
							aria-current={current ? "true" : undefined}
							className={cn(
								"flex items-center gap-2.5 rounded-control px-2.5 py-2 text-label no-underline",
								current
									? "font-medium text-ink"
									: "text-ink-2 hover:bg-hover hover:text-ink",
							)}
						>
							<span className="flex-1">{languageInfo[target].name}</span>
							{current ? <Check size={14} aria-hidden="true" /> : null}
						</a>
					</li>
				);
			})}
		</ul>
	);
}

/** The header's language menu: the current language's code, opening the same page in the others. */
export function LanguageSwitcher() {
	const lang = useLang();
	const { language } = useChrome();
	return (
		<Popover>
			<PopoverTrigger
				aria-label={language.choose}
				className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-button px-2 text-label text-ink-2 hover:bg-hover hover:text-ink"
			>
				<Languages size={16} aria-hidden="true" />
				<span className="voice text-micro uppercase">{lang}</span>
			</PopoverTrigger>
			<PopoverContent align="end" className="min-w-44 p-1.5">
				<LanguageLinks className="grid gap-px" />
			</PopoverContent>
		</Popover>
	);
}

/** The footer's language row: every language as a plain link. */
export function LanguageList() {
	const { language } = useChrome();
	return (
		<nav
			aria-label={language.label}
			className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-8 py-4 max-[900px]:px-5"
		>
			<span className="voice text-micro tracking-[0.1em] text-ink-3 uppercase">
				{language.label}
			</span>
			<LanguageLinks className="flex flex-wrap gap-1" />
		</nav>
	);
}
