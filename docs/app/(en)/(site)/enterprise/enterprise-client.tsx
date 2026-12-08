"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Controller, useForm } from "react-hook-form";
import type * as z from "zod";
import { Alert } from "@/components/iris/alert/alert";
import { Button } from "@/components/iris/button/button";
import { Input } from "@/components/iris/input/input";
import { Select } from "@/components/iris/select/select";
import { Textarea } from "@/components/iris/textarea/textarea";
import Toast from "@/components/iris/toast/toast";
import { Link } from "@/components/locale-link";
import type { Dictionary } from "@/lib/dictionaries";
import { contactSchema } from "@/lib/enterprise-contact";

type ContactValues = z.infer<typeof contactSchema>;

const companySizes = ["1-10", "11-50", "51-200", "201-500", "501+"];

const subscribeNothing = () => () => {};

/**
 * The enterprise contact form. It posts to `/api/enterprise/contact`, maps a 422 to the email field, shows
 * other failures inline and confirms a sent message with a toast.
 */
export function EnterpriseContactForm({
	labels: t,
}: {
	labels: Dictionary["enterprise"]["form"];
}) {
	const genericFailure = t.genericFailure;
	const honeypot = useRef<HTMLInputElement>(null);
	const [sent, setSent] = useState(false);
	const [failure, setFailure] = useState<string | null>(null);
	// The toast is portalled to the body so no section's stacking context can cover it; the body exists only after hydration.
	const hydrated = useSyncExternalStore(
		subscribeNothing,
		() => true,
		() => false,
	);
	const form = useForm<ContactValues>({
		resolver: zodResolver(contactSchema),
		defaultValues: {
			fullName: "",
			company: "",
			email: "",
			companySize: "",
			description: "",
		},
	});
	const { errors, isSubmitting } = form.formState;

	const onSubmit = async (data: ContactValues) => {
		setFailure(null);
		try {
			const response = await fetch("/api/enterprise/contact", {
				method: "POST",
				body: JSON.stringify({ ...data, _hp: honeypot.current?.value }),
				headers: { "Content-Type": "application/json" },
			});
			if (!response.ok) {
				const body: unknown = await response.json().catch(() => null);
				const message =
					typeof body === "object" &&
					body !== null &&
					"message" in body &&
					typeof body.message === "string"
						? body.message
						: genericFailure;
				if (response.status === 422) {
					form.setError("email", { message });
					return;
				}
				setFailure(message);
				return;
			}
			setSent(true);
			form.reset();
		} catch {
			setFailure(genericFailure);
		}
	};

	return (
		<>
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className="relative grid gap-5"
				noValidate
			>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute h-0 overflow-hidden opacity-0"
				>
					<input ref={honeypot} type="text" tabIndex={-1} autoComplete="off" />
				</div>
				<div className="grid grid-cols-2 gap-5 max-[600px]:grid-cols-1">
					<Input
						label={t.fullName}
						placeholder={t.fullNamePlaceholder}
						autoComplete="name"
						error={errors.fullName?.message}
						{...form.register("fullName")}
					/>
					<Input
						label={t.company}
						placeholder={t.companyPlaceholder}
						autoComplete="organization"
						error={errors.company?.message}
						{...form.register("company")}
					/>
				</div>
				<Input
					label={t.email}
					type="email"
					placeholder={t.emailPlaceholder}
					autoComplete="email"
					error={errors.email?.message}
					{...form.register("email")}
				/>
				<Controller
					control={form.control}
					name="companySize"
					render={({ field }) => (
						<Select
							label={t.companySize}
							placeholder={t.companySizePlaceholder}
							options={companySizes.map((size) => ({
								value: size,
								label: size,
							}))}
							value={field.value ?? ""}
							onValueChange={field.onChange}
						/>
					)}
				/>
				<Textarea
					label={t.description}
					rows={5}
					placeholder={t.descriptionPlaceholder}
					error={errors.description?.message}
					{...form.register("description")}
				/>
				{failure ? (
					<Alert tone="danger" title={t.failedTitle}>
						{failure}
					</Alert>
				) : null}
				<Button
					type="submit"
					variant="primary"
					size="lg"
					loading={isSubmitting}
				>
					{t.send}
				</Button>
				<p className="text-xs leading-body text-ink-2">
					{t.consentBefore}{" "}
					<Link href="/legal/terms" className="text-accent-ink">
						{t.terms}
					</Link>{" "}
					{t.and}{" "}
					<Link href="/legal/privacy" className="text-accent-ink">
						{t.privacy}
					</Link>
					{t.consentAfter}
				</p>
			</form>
			{hydrated
				? createPortal(
						<div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 *:pointer-events-auto">
							<Toast
								open={sent}
								onOpenChange={setSent}
								title={t.sentTitle}
								description={t.sentBody}
							/>
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
