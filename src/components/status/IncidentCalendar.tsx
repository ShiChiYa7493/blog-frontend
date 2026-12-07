"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { ServiceState } from "@/lib/status"

export type Incident = {
	date: string
	service: string
	level: "major" | "minor" | "info"
	status: string
	title: string
	summary: string
	/** 由状态采样自动生成，而非 incidents.json 的人工记录。 */
	auto?: boolean
}

export type DayStatus = {
	state: ServiceState
	services: { name: string; state: ServiceState }[]
}

const STATE_LABEL: Record<ServiceState, string> = {
	up: "正常",
	degraded: "降级",
	down: "不可用",
	unknown: "未知",
}

function monthOf(date: string): string {
	return date.slice(0, 7)
}

function currentMonth(): string {
	return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" }).format(new Date())
}

function shiftMonth(ym: string, delta: number): string {
	const [year, month] = ym.split("-").map(Number)
	const date = new Date(Date.UTC(year, month - 1 + delta, 1))
	return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

function monthLabel(ym: string): string {
	const [year, month] = ym.split("-").map(Number)
	return `${year}年${month}月`
}

function buildCalendar(ym: string): (string | null)[] {
	const [year, month] = ym.split("-").map(Number)
	const first = new Date(Date.UTC(year, month - 1, 1))
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
	const leading = (first.getUTCDay() + 6) % 7 // Monday-first grid
	const cells: (string | null)[] = Array.from({ length: leading }, () => null)
	for (let day = 1; day <= daysInMonth; day += 1) {
		cells.push(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`)
	}
	while (cells.length % 7 !== 0) cells.push(null)
	return cells
}

function statusLabel(value: string): string {
	return value === "resolved" ? "已解决" : value === "ongoing" ? "处理中" : value
}

function toneOf(status: DayStatus | undefined, incident: Incident | undefined): "down" | "degraded" | null {
	if (status?.state === "down") return "down"
	if (status?.state === "degraded") return "degraded"
	if (incident) return incident.level === "major" ? "down" : "degraded"
	return null
}

/**
 * Month switching is local state on purpose: navigating with a Link re-renders
 * the route and jumps the page back to the top.
 */
export function IncidentCalendar({ incidents, dayStatus }: { incidents: Incident[]; dayStatus?: Record<string, DayStatus> }) {
	const current = currentMonth()
	// 默认停在最近一条人工事件所在月份，保留编辑过的历史内容；
	// 自动记录的异常日通过下方提示跳转，避免把人工事件挤出视野。
	const manualIncidents = incidents.filter((incident) => !incident.auto)
	const latestMonth = manualIncidents.length > 0 ? monthOf(manualIncidents[0].date) : null
	const firstAuto = incidents.find((incident) => incident.auto)
	const latestAutoMonth = firstAuto ? monthOf(firstAuto.date) : null
	const [month, setMonth] = useState(() => latestMonth ?? latestAutoMonth ?? current)
	const [activeDate, setActiveDate] = useState<string | null>(null)
	const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
	const cells = buildCalendar(month)
	const monthIncidents = incidents.filter((incident) => monthOf(incident.date) === month)
	const byDate = new Map(monthIncidents.map((incident) => [incident.date, incident]))

	function tooltip(date: string): string {
		const status = dayStatus?.[date]
		const incident = byDate.get(date)
		const abnormal = status?.services.filter((service) => service.state !== "up") ?? []
		const lines = [date, `当日状态：${status ? STATE_LABEL[status.state] : "无采样记录"}`]
		if (abnormal.length > 0) lines.push(`异常服务：${abnormal.map((service) => `${service.name}（${STATE_LABEL[service.state]}）`).join("、")}`)
		if (incident) lines.push(`事件：${incident.title}（${incident.level === "major" ? "重大" : "一般"}，${statusLabel(incident.status)}）\n${incident.summary}`)
		else lines.push("事件：无已记录事件")
		return lines.join("\n")
	}

	return (
		<>
			<header className="flex items-center justify-between px-5 py-3 border-b border-border/60">
				<h2 className="text-sm font-semibold">事件日历</h2>
				<div className="flex items-center gap-1 text-xs text-muted-foreground">
					{month !== current && (
						<button
							type="button"
							onClick={() => setMonth(current)}
							className="rounded px-1.5 py-0.5 hover:bg-muted transition-colors"
						>
							本月
						</button>
					)}
					<button
						type="button"
						onClick={() => setMonth((value) => shiftMonth(value, -1))}
						className="p-1 rounded hover:bg-muted transition-colors"
						aria-label="上个月"
					>
						<ChevronLeft className="h-4 w-4" />
					</button>
					<span className="tabular-nums mx-1 w-[86px] text-center">{monthLabel(month)}</span>
					<button
						type="button"
						onClick={() => setMonth((value) => shiftMonth(value, 1))}
						className="p-1 rounded hover:bg-muted transition-colors"
						aria-label="下个月"
					>
						<ChevronRight className="h-4 w-4" />
					</button>
				</div>
			</header>

			<div className="px-5 py-4">
				<div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground mb-2">
					{["一", "二", "三", "四", "五", "六", "日"].map((day) => (
						<span key={day}>{day}</span>
					))}
				</div>
				<div className="grid grid-cols-7 gap-y-1.5 text-center text-xs">
					{cells.map((date, index) => {
						if (!date) return <span key={`blank-${index}`} />
						const incident = byDate.get(date)
						const status = dayStatus?.[date]
						const tone = toneOf(status, incident)
						const isToday = date === today
						const column = index % 7
						const align = column < 2 ? "left-0" : column > 4 ? "right-0" : "left-1/2 -translate-x-1/2"
						return (
							<span key={date} className="relative flex items-center justify-center">
								<button
									type="button"
									aria-label={tooltip(date)}
									onMouseEnter={() => setActiveDate(date)}
									onMouseLeave={() => setActiveDate((value) => (value === date ? null : value))}
									onFocus={() => setActiveDate(date)}
									onBlur={() => setActiveDate((value) => (value === date ? null : value))}
									className={[
										"flex h-7 w-7 items-center justify-center rounded-full tabular-nums transition-colors",
										tone === "down"
											? "border border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400"
											: tone === "degraded"
												? "border border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400"
												: "text-muted-foreground",
										isToday && !tone ? "bg-primary/10 text-foreground font-medium" : "",
									].join(" ")}
								>
									{Number(date.slice(8))}
								</button>
								{activeDate === date && (
									<div
										className={`pointer-events-none absolute bottom-full z-30 mb-2 w-64 rounded-lg border border-border bg-popover p-2.5 text-left text-[11px] leading-relaxed text-popover-foreground shadow-lg ${align}`}
									>
										<div className="flex items-center justify-between gap-2">
											<span className="tabular-nums">{date}</span>
											<span className="rounded-full bg-muted px-1.5 py-0.5">{status ? STATE_LABEL[status.state] : "无采样"}</span>
										</div>
										{status && status.services.some((service) => service.state !== "up") && (
											<p className="mt-1 text-muted-foreground">
												{status.services
													.filter((service) => service.state !== "up")
													.map((service) => `${service.name}（${STATE_LABEL[service.state]}）`)
													.join("、")}
											</p>
										)}
										<div className="mt-1.5 border-t border-border/60 pt-1.5">
											{incident ? (
												<>
													<p className="font-medium">{incident.title}</p>
													<p className="mt-0.5 text-muted-foreground">
														{incident.level === "major" ? "重大" : "一般"} · {statusLabel(incident.status)}
													</p>
													<p className="mt-1 text-muted-foreground">{incident.summary}</p>
												</>
											) : (
												<p className="text-muted-foreground">当天无已记录的事件。</p>
											)}
										</div>
									</div>
								)}
							</span>
						)
					})}
				</div>

				<p className="mt-3 text-[11px] text-muted-foreground/80">
					悬停日期查看当日状态与事件详情。红色表示不可用或重大事件，黄色表示降级或一般事件。
				</p>

				<div className="mt-4 space-y-2">
					{monthIncidents.length === 0 ? (
						<p className="text-xs text-muted-foreground">
							本月无已记录的事件。
							{latestMonth && latestMonth !== month && (
								<button
									type="button"
									onClick={() => setMonth(latestMonth)}
									className="ml-2 underline underline-offset-2 hover:text-foreground transition-colors"
								>
									查看最近事件（{monthLabel(latestMonth)}）
								</button>
							)}
						</p>
					) : (
						monthIncidents.map((incident) => (
							<div key={`${incident.date}-${incident.title}`} className="rounded-lg border border-border/60 px-3 py-2">
								<div className="flex items-center gap-2 text-xs">
									<span className={`h-1.5 w-1.5 rounded-full ${incident.level === "major" ? "bg-rose-500" : "bg-amber-500"}`} />
									<span className="tabular-nums text-muted-foreground">{incident.date}</span>
									<span className="text-[11px] text-muted-foreground">· {statusLabel(incident.status)}</span>
								</div>
								<p className="text-sm mt-1">{incident.title}</p>
								<p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{incident.summary}</p>
							</div>
						))
					)}
				</div>

				{(() => {
					const otherAuto = incidents.filter((incident) => incident.auto && monthOf(incident.date) !== month)
					if (otherAuto.length === 0) return null
					const latest = otherAuto[0]
					return (
						<p className="mt-3 text-[11px] text-muted-foreground">
							状态记录中另有 {otherAuto.length} 天异常（{otherAuto.map((incident) => incident.date).join("、")}）。
							<button
								type="button"
								onClick={() => setMonth(monthOf(latest.date))}
								className="ml-2 underline underline-offset-2 hover:text-foreground transition-colors"
							>
								查看 {monthLabel(monthOf(latest.date))}
							</button>
						</p>
					)
				})()}
			</div>
		</>
	)
}
