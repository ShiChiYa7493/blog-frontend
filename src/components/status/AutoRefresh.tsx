"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

/** Re-renders the server-rendered status snapshot without a full page reload. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
	const router = useRouter()
	useEffect(() => {
		const timer = window.setInterval(() => router.refresh(), seconds * 1000)
		return () => window.clearInterval(timer)
	}, [router, seconds])
	return null
}
