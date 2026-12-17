#!/usr/bin/env node
// Crea un post nuevo en src/content/blog con el frontmatter listo.
//
// Uso:
//   pnpm new-post "Mi título" [opciones]
//
// Opciones:
//   --category, -c  Categoría (de src/content/categories.yml)
//   --tags, -t      Etiquetas separadas por coma: "Web, Laravel"
//   --slug, -s      Slug para la URL (por defecto se genera del título)
//   --en            También crea la versión en inglés y las enlaza
//   --help, -h      Muestra esta ayuda

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { parseArgs } from "node:util"

const root = join(import.meta.dirname, "..")
const blogDir = join(root, "src/content/blog")
const categoriesFile = join(root, "src/content/categories.yml")

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		category: { type: "string", short: "c" },
		tags: { type: "string", short: "t" },
		slug: { type: "string", short: "s" },
		en: { type: "boolean", default: false },
		help: { type: "boolean", short: "h", default: false },
	},
})

function fail(message) {
	console.error(`✗ ${message}`)
	process.exit(1)
}

if (values.help || positionals.length === 0) {
	const help = readFileSync(import.meta.filename, "utf8")
		.split("\n")
		.filter((line) => line.startsWith("//"))
		.map((line) => line.replace(/^\/\/ ?/, ""))
		.join("\n")
	console.log(help)
	process.exit(values.help ? 0 : 1)
}

const title = positionals.join(" ").trim()

const slug =
	values.slug ??
	title
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")

if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
	fail(`Slug inválido: "${slug}". Usa --slug con letras, números y guiones.`)
}

const categories = readFileSync(categoriesFile, "utf8")
	.split("\n")
	.map((line) => line.match(/^([^\s#].*):\s*$/)?.[1])
	.filter(Boolean)

if (values.category && !categories.includes(values.category)) {
	fail(
		`La categoría "${values.category}" no existe. Opciones:\n  - ${categories.join("\n  - ")}`,
	)
}

const tags = (values.tags ?? "")
	.split(",")
	.map((tag) => tag.trim())
	.filter(Boolean)

const now = new Date()
const pad = (n) => String(n).padStart(2, "0")
const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const offset = -now.getTimezoneOffset()
const tz = `${offset >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(offset) / 60))}${pad(Math.abs(offset) % 60)}`
const date = `${day} ${pad(now.getHours())}:${pad(now.getMinutes())} ${tz}`

const id = `${day}-${slug}`
const esPath = join(blogDir, `${id}.md`)
const enPath = join(blogDir, "en", `${id}.md`)

for (const path of values.en ? [esPath, enPath] : [esPath]) {
	if (existsSync(path)) fail(`Ya existe ${path.replace(`${root}/`, "")}`)
}

const yamlString = (value) => JSON.stringify(value)
const yamlList = (list) => `[${list.map(yamlString).join(", ")}]`

function post({ lang, translation }) {
	const isEs = lang === "es-419"
	const lines = [
		"---",
		"author: halivert",
		`title: ${yamlString(title)}`,
		`date: ${yamlString(date)}`,
		values.category && `categories: ${yamlList([values.category])}`,
		tags.length && `tags: ${yamlList(tags)}`,
		translation &&
			`translations:\n  - short: ${translation.short}\n    post: ${translation.post}`,
		"---",
		"",
		isEs
			? "Introducción. Lo que esté antes del comentario de abajo sale como resumen."
			: "Introduction. Everything before the comment below is used as the excerpt.",
		"",
		`<!-- ${isEs ? "Seguir leyendo" : "Keep reading"} -->`,
		"",
		`## ${isEs ? "Índice" : "Index"}`,
		"",
		`## ${isEs ? "Primera sección" : "First section"}`,
		"",
	]

	return lines.filter((line) => typeof line === "string").join("\n")
}

writeFileSync(
	esPath,
	post({
		lang: "es-419",
		translation: values.en && { short: "en", post: `en/${id}` },
	}),
)

if (values.en) {
	writeFileSync(
		enPath,
		post({ lang: "en", translation: { short: "es-419", post: id } }),
	)
}

const [year, month] = day.split("-")
const created = values.en ? [esPath, enPath] : [esPath]

console.log(`✓ Post creado:`)
for (const path of created) console.log(`  ${path.replace(`${root}/`, "")}`)
console.log(`\n  Ejecuta "pnpm dev" y abre:`)
console.log(`  http://localhost:4321/blog/${year}/${month}/${slug}/`)
if (values.en) console.log(`  http://localhost:4321/en/blog/${year}/${month}/${slug}/`)
if (!values.category) {
	console.log(`\n  Tip: agrega una categoría con --category (${categories.join(", ")})`)
}
