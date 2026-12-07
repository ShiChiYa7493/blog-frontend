"use client"

import { useState } from "react"
import type { ServiceState } from "@/lib/status"

export type UptimeDay = { date: string; state: ServiceState | "none" }

export type UptimeIncident = {
	title: string
	summary: string
	status: string
}

const TICK_CLASS: Record<UptimeDay["state"], string> = {
	up: "bg-emerald-500/85",
	degraded: "bg-amber-400/90",
	down: "bg-rose-500/90",
	unknown: "bg-muted-foreground/25",
	none: "bg-muted-foreground/10",
}

const STATE_LABEL: Record<UptimeDay["state"], string> = {
	up: "正常",
	degraded: "降级",
	down: "不可用",
	unknown: "未知",
	none: "无数据",
}

function formatDate(date: string): string {
	const [year, month, day] = date.split("-")
	return `${year}/${month}/${day}`
}

function statusLabel(value: string): string {
	return value === "resolved" ? "已解决" : value === "ongoing" ? "处理中" : value
}

/** One tick per day, with a hover/tap tooltip for the day state and recorded incident. */
export function UptimeBars({
	days,
	label,
	incidents,
}: {
	days: UptimeDay[]
	label: string
	incidents?: Record<string, UptimeIncident>
}) {
	const [active, setActive] = useState<number | null>(null)
	const cell = active === null ? null : days[active]
	const incident = cell && incidents ? incidents[cell.date] : undefined

	return (
		<div className="relative">
			<div
				className="mt-2 flex gap-[3px] h-6"
				role="img"
				aria-label={`${label} 最近 ${days.length} 天可用性`}
				onMouseLeave={() => setActive(null)}
			>
				{days.map((day, index) => (
					<span
						key={day.date}
						onMouseEnter={() => setActive(index)}
						onClick={() => setActive(index)}
						className={`flex-1 rounded-[2px] cursor-default transition-shadow ${TICK_CLASS[day.state]} ${
							active === index ? "ring-1 ring-foreground/50 dark:ring-white/60" : ""
						}`}
					/>
				))}
			</div>

			{cell && (
				<div
					data-uptime-tooltip=""
					className="pointer-events-none absolute bottom-full z-30 mb-2 w-64 -translate-x-1/2 rounded-md border border-border bg-popover p-2 text-[11px] leading-relaxed text-popover-foreground shadow-md"
					style={{ left: `clamp(128px, ${((active! + 0.5) / days.length) * 100}%, calc(100% - 128px))` }}
				>
					<div className="flex items-center justify-between gap-2">
						<span className="tabular-nums">{formatDate(cell.date)}</span>
						<span className="rounded-full bg-muted px-1.5 py-0.5">{STATE_LABEL[cell.state]}</span>
					</div>
					{incident ? (
						<div className="mt-1.5 border-t border-border/60 pt-1.5">
							<p className="font-medium">{incident.title}</p>
							<p className="mt-0.5 text-muted-foreground">
								{statusLabel(incident.status)} · {incident.summary}
							</p>
						</div>
					) : (
						<p className="mt-1.5 border-t border-border/60 pt-1.5 text-muted-foreground">当天无已记录的事件。</p>
					)}
				</div>
			)}
		</div>
	)
}
