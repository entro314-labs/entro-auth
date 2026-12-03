"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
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
import { contactSchema } from "@/lib/enterprise-contact";

type ContactValues = z.infer<typeof contactSchema>;

const companySizes = ["1-10", "11-50", "51-200", "201-500", "501+"];
const genericFailure = "Something went wrong. Please try again.";

const subscribeNothing = () => () => {};

/**
 * The enterprise contact form. It posts to `/api/enterprise/contact`, maps a 422 to the email field, shows
 * other failures inline and confirms a sent message with a toast.
 */
export function EnterpriseContactForm() {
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
						label="Full name"
						placeholder="Your name"
						autoComplete="name"
						error={errors.fullName?.message}
						{...form.register("fullName")}
					/>
					<Input
						label="Company"
						placeholder="Company name"
						autoComplete="organization"
						error={errors.company?.message}
						{...form.register("company")}
					/>
				</div>
				<Input
					label="Company email"
					type="email"
					placeholder="name@company.com"
					autoComplete="email"
					error={errors.email?.message}
					{...form.register("email")}
				/>
				<Controller
					control={form.control}
					name="companySize"
					render={({ field }) => (
						<Select
							label="Company size"
							placeholder="Choose a size"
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
					label="What do you need help with?"
					rows={5}
					placeholder="Tell us about your project and requirements"
					error={errors.description?.message}
					{...form.register("description")}
				/>
				{failure ? (
					<Alert tone="danger" title="Your message wasn’t sent">
						{failure}
					</Alert>
				) : null}
				<Button
					type="submit"
					variant="primary"
					size="lg"
					loading={isSubmitting}
				>
					Send message
				</Button>
				<p className="text-xs leading-body text-ink-2">
					By sending this form you agree to our{" "}
					<Link href="/legal/terms" className="text-accent-ink">
						terms of service
					</Link>{" "}
					and{" "}
					<Link href="/legal/privacy" className="text-accent-ink">
						privacy policy
					</Link>
					.
				</p>
			</form>
			{hydrated
				? createPortal(
						<div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 *:pointer-events-auto">
							<Toast
								open={sent}
								onOpenChange={setSent}
								title="Message sent"
								description="Thanks for reaching out. We’ll be in touch soon."
							/>
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
