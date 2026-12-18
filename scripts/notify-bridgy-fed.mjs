#!/usr/bin/env node
// Avisa a Bridgy Fed de los posts nuevos para que los publique en el fediverso
// y en Bluesky.
//
// Uso:
//   node scripts/notify-bridgy-fed.mjs src/content/blog/2026-12-17-mi-post.md ...
//
// Recibe los archivos agregados (normalmente de `git diff --diff-filter=A`),
// busca su URL en el feed publicado (que usa la misma lógica que las páginas)
// y manda una webmention a Bridgy Fed por cada uno.

const site = process.env.SITE_URL ?? "https://halivert.dev"
const bridgyFed = "https://fed.brid.gy/"
const attempts = 10
const delayMs = 30_000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Solo posts en español (los de primer nivel); las traducciones viven en
// subcarpetas como `en/`.
const slugs = process.argv
	.slice(2)
	.map((file) => file.match(/^src\/content\/blog\/\d{4}-\d{2}-\d{2}-([^/]+)\.md$/))
	.filter(Boolean)
	.map((match) => match[1])

if (!slugs.length) {
	console.log("No hay posts nuevos.")
	process.exit(0)
}

// Espera a que GitHub Pages sirva la versión nueva (su CDN puede tardar).
async function fetchOk(url) {
	for (let i = 1; i <= attempts; i++) {
		const response = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" })
		if (response.ok) return response
		console.log(`${url} -> ${response.status}, reintento ${i}/${attempts}`)
		await sleep(delayMs)
	}
	throw new Error(`No se pudo obtener ${url}`)
}

async function findPostUrl(slug) {
	for (let i = 1; i <= attempts; i++) {
		const feed = await (await fetchOk(`${site}/rss.xml`)).text()
		const url = [...feed.matchAll(/<link>([^<]+)<\/link>/g)]
			.map((match) => match[1])
			.find((link) => link.endsWith(`/${slug}/`))
		if (url) return url
		console.log(`${slug} aún no está en el feed, reintento ${i}/${attempts}`)
		await sleep(delayMs)
	}
	throw new Error(`No encontré ${slug} en el feed`)
}

let failed = false

for (const slug of slugs) {
	try {
		const source = await findPostUrl(slug)
		await fetchOk(source)

		const response = await fetch(`${bridgyFed}webmention`, {
			method: "POST",
			body: new URLSearchParams({ source, target: bridgyFed }),
		})
		const body = await response.text()
		console.log(`${source} -> ${response.status} ${body.slice(0, 300)}`)
		if (!response.ok) failed = true
	} catch (error) {
		console.error(error.message)
		failed = true
	}
}

process.exit(failed ? 1 : 0)
