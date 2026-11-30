import { promises as fs } from "node:fs"
import raw from "@/content/changelog.json"

export type ChangelogEntryType = "新增" | "改进" | "修复" | "数据"

export type ChangelogEntry = {
	date: string
	type: ChangelogEntryType
	title: string
	items?: string[]
}

export type ChangelogProduct = {
	id: string
	name: string
	summary: string
	badges?: string[]
	home?: string
	entries: ChangelogEntry[]
}

export type ChangelogFile = {
	updatedAt: string
	products: ChangelogProduct[]
}

type AutoEntry = ChangelogEntry & { product?: string }

const AUTO_FILE = process.env.CHANGELOG_STATE_FILE?.trim() || "/var/lib/shichiya-changelog/auto.json"
const ENTRY_TYPES = new Set<ChangelogEntryType>(["新增", "改进", "修复", "数据"])

function byDateDesc(a: ChangelogEntry, b: ChangelogEntry) {
	return a.date < b.date ? 1 : a.date > b.date ? -1 : 0
}

function validEntry(value: unknown): value is AutoEntry {
	if (!value || typeof value !== "object") return false
	const entry = value as Record<string, unknown>
	if (typeof entry.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return false
	if (typeof entry.title !== "string" || !entry.title.trim() || entry.title.length > 200) return false
	if (typeof entry.type !== "string" || !ENTRY_TYPES.has(entry.type as ChangelogEntryType)) return false
	if (entry.items !== undefined && (!Array.isArray(entry.items) || entry.items.some((item) => typeof item !== "string" || !item.trim() || item.length > 300))) return false
	if (entry.product !== undefined && typeof entry.product !== "string") return false
	return true
}

/** Auto entries are appended by the bot deploy script; a missing/corrupt file must not break the page. */
async function readAutoEntries(): Promise<AutoEntry[]> {
	try {
		const text = await fs.readFile(AUTO_FILE, "utf8")
		const parsed = JSON.parse(text) as { entries?: unknown }
		return Array.isArray(parsed.entries) ? parsed.entries.filter(validEntry) : []
	} catch {
		return []
	}
}

/** Loads the curated changelog plus release entries written by the deploy script. */
export async function getChangelog(): Promise<ChangelogFile> {
	const file = raw as ChangelogFile
	const auto = await readAutoEntries()
	const products = file.products.map((product) => {
		const entries = [...product.entries]
		if (product.id === "miya") {
			const seen = new Set(entries.map((entry) => entry.date + "|" + entry.title))
			for (const entry of auto) {
				if (entry.product && entry.product !== "miya") continue
				const key = entry.date + "|" + entry.title
				if (seen.has(key)) continue
				seen.add(key)
				entries.push({ date: entry.date, type: entry.type, title: entry.title, ...(entry.items ? { items: entry.items } : {}) })
			}
		}
		return { ...product, entries: entries.sort(byDateDesc) }
	})
	const autoLatest = auto.map((entry) => entry.date).sort().at(-1)
	const updatedAt = autoLatest && autoLatest > file.updatedAt ? autoLatest : file.updatedAt
	return { updatedAt, products }
}

export function getLatestEntry(file: ChangelogFile): { product: ChangelogProduct; entry: ChangelogEntry } | null {
	let latest: { product: ChangelogProduct; entry: ChangelogEntry } | null = null
	for (const product of file.products) {
		const entry = product.entries[0]
		if (!entry) continue
		if (!latest || entry.date > latest.entry.date) latest = { product, entry }
	}
	return latest
}

export function formatEntryDate(iso: string): string {
	const [year, month, day] = iso.split("-")
	if (!year || !month || !day) return iso
	return year + "." + month + "." + day
}
