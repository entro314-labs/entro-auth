/*
 * How the shapes of the empty-states art take their colour: each reads its tone from `data-tone`.
 * Lines and marks only ever take a stroke; the rest take a fill too.
 */
export const strokeTones =
	"data-[tone=outline]:stroke-ink data-[tone=tuck]:stroke-line-strong data-[tone=slot]:stroke-line-strong data-[tone=query]:stroke-transparent data-[tone=bar]:stroke-transparent data-[tone=back]:stroke-ink-3 data-[tone=shade]:stroke-ink data-[tone=dot]:stroke-transparent data-[tone=ink]:stroke-ink data-[tone=muted]:stroke-ink-3 data-[tone=subtle]:stroke-line-strong data-[tone=accent]:stroke-ink data-[tone=success]:stroke-green data-[tone=warning]:stroke-orange";
export const fillTones =
	"data-[tone=outline]:fill-surface data-[tone=tuck]:fill-surface data-[tone=slot]:fill-surface data-[tone=query]:fill-ink-3 data-[tone=bar]:fill-line-strong data-[tone=back]:fill-surface data-[tone=shade]:fill-hover data-[tone=dot]:fill-ink data-[tone=ink]:fill-surface data-[tone=muted]:fill-surface data-[tone=subtle]:fill-surface data-[tone=accent]:fill-surface data-[tone=success]:fill-surface data-[tone=warning]:fill-surface";
/** Strokes stay 1.5px on screen at any size. */
export const strokeBase =
	"fill-none stroke-none stroke-[1.5px] [vector-effect:non-scaling-stroke] [stroke-linecap:round] [stroke-linejoin:round]";
