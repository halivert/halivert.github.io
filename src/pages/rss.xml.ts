import rss from "@astrojs/rss"
import type { APIContext } from "astro"
import { getCollection } from "astro:content"
import { getPostUrlParts } from "@/ts/functions"

export async function GET(context: APIContext) {
	const posts = (
		await getCollection("posts", (post) => !post.id.includes("/"))
	).sort((a, b) => b.data.date.getTime() - a.data.date.getTime())

	return rss({
		title: "Halivert",
		description: "Blog de Halí Velázquez",
		site: context.site ?? context.url.origin,
		items: posts.map((post) => ({
			title: post.data.title,
			pubDate: post.data.date,
			description: post.rendered?.html.split("<!-- Seguir leyendo -->")[0],
			link: `/blog/${getPostUrlParts(post).join("/")}/`,
		})),
	})
}
