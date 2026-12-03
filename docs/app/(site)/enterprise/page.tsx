import type { Metadata } from "next";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { createMetadata } from "@/lib/metadata";
import { plans } from "../pricing/_components/plans";
import { EnterpriseContactForm } from "./enterprise-client";

export const metadata: Metadata = createMetadata({
	title: "Enterprise",
	description:
		"Entro Auth for enterprise: SSO, SAML, audit logs and dedicated support. Write to us about your requirements.",
});

const enterprise = plans.find((plan) => plan.name === "Enterprise");

/** Enterprise: what the planned Enterprise plan covers, and a contact form that writes to the team. */
export default function EnterprisePage() {
	return (
		<section className="relative isolate -mt-16 overflow-hidden pt-16">
			<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
			<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-start gap-14 px-8 pt-20 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12">
				<div className="grid gap-7">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						Enterprise
					</p>
					<h1 className="display text-[64px] max-[900px]:text-[42px]">
						Own your auth at scale.
					</h1>
					<p className="max-w-[44ch] text-[17px] leading-[1.6] text-ink-2">
						Keep your users on your own infrastructure with enterprise-grade
						auth, SSO, RBAC and dedicated support.
					</p>
					<div className="flex flex-wrap gap-3">
						<Button href="/pricing" variant="secondary">
							View pricing
						</Button>
					</div>

					{enterprise ? (
						<div className="grid gap-4 pt-4">
							<div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
								<h2 className="voice text-[17px] text-ink">
									The Enterprise plan
								</h2>
								<Badge tone="warning" variant="soft" size="sm">
									In development
								</Badge>
							</div>
							<p className="max-w-[56ch] text-sm leading-body text-ink-2">
								Enterprise is a plan of Entro Auth Infrastructure, the hosted
								dashboard that is in development. This is what it is planned to
								include.
							</p>
							<ol className="grid grid-cols-2 gap-x-8 max-[600px]:grid-cols-1">
								{enterprise.features.map((feature, index) => {
									const [main, note] =
										typeof feature === "string" ? [feature, null] : feature;
									return (
										<li
											key={main}
											className="grid grid-cols-[32px_1fr] items-baseline gap-2 border-b border-line py-2.5"
										>
											<span className="voice text-xs text-record">
												{String(index + 1).padStart(2, "0")}
											</span>
											<span className="text-sm leading-body text-ink">
												{main}
												{note ? (
													<span className="text-ink-2"> · {note}</span>
												) : null}
											</span>
										</li>
									);
								})}
							</ol>
						</div>
					) : null}
				</div>

				<div className="grid gap-6 rounded-window bg-surface p-8 shadow-raised max-[600px]:p-5">
					<div className="grid gap-2 border-b border-line pb-4">
						<h2 className="voice text-[20px] text-ink">Get in touch</h2>
						<p className="text-sm leading-body text-ink-2">
							Tell us what you are building, and someone from our team will
							reply by email.
						</p>
					</div>
					<EnterpriseContactForm />
				</div>
			</div>
		</section>
	);
}
