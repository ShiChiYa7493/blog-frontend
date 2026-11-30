'use strict'
const fs = require('node:fs')
const path = require('node:path')

const file = process.env.CHANGELOG_STATE_FILE?.trim() || '/var/lib/shichiya-changelog/auto.json'
const notice = Buffer.from(process.env.CHANGELOG_NOTICE_B64 || '', 'base64').toString('utf8')
if (!notice.trim()) {
  console.error('CHANGELOG_NOTICE_B64 为空')
  process.exit(2)
}

const lines = notice.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
const title = (process.env.CHANGELOG_TITLE || lines.shift() || '咪娅机器人更新').slice(0, 120)
const items = lines.slice(0, 8).map((line) => line.slice(0, 200))
const date = process.env.CHANGELOG_DATE || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date())
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('CHANGELOG_DATE 必须是 YYYY-MM-DD')
const type = process.env.CHANGELOG_TYPE || '改进'
if (!['新增', '改进', '修复', '数据'].includes(type)) throw new Error('CHANGELOG_TYPE 无效')

let data = { entries: [] }
try {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (Array.isArray(parsed.entries)) data = parsed
} catch {}

const entries = data.entries.filter((entry) => entry && typeof entry === 'object' && typeof entry.date === 'string' && typeof entry.title === 'string')
if (entries.some((entry) => entry.date === date && entry.title === title)) {
  console.log('duplicate ' + date + ' ' + title)
  process.exit(0)
}

entries.push({ product: 'miya', date, type, title, ...(items.length ? { items } : {}) })
fs.mkdirSync(path.dirname(file), { recursive: true })
const temp = file + '.tmp-' + process.pid
fs.writeFileSync(temp, JSON.stringify({ entries }, null, 2) + '\n', 'utf8')
fs.renameSync(temp, file)
try { fs.chmodSync(file, 0o644) } catch {}
console.log('appended ' + date + ' ' + title)
