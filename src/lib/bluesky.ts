export const postCount = 20
const actor = 'jasonlong.me'
export const profile = `https://bsky.app/profile/${actor}`

interface FeedEntry {
  reason?: unknown
  post: {
    uri: string
    author: { handle: string }
    record: { text: string; createdAt: string; reply?: unknown }
    embed?: {
      images?: { thumb: string; alt: string }[]
      thumbnail?: string
      external?: { thumb?: string; title: string }
    }
  }
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'America/New_York',
})

function preview({ post }: FeedEntry) {
  const { record, embed } = post
  const image = embed?.images?.[0]
  return {
    url: `${profile}/post/${post.uri.split('/').pop()}`,
    text:
      record.text.trim() ||
      embed?.external?.title ||
      image?.alt ||
      'View post on Bluesky',
    createdAt: record.createdAt,
    date:
      dateFormat.format(new Date(record.createdAt)) +
      (embed?.thumbnail ? ' · Video' : ''),
    thumb: image?.thumb ?? embed?.thumbnail ?? embed?.external?.thumb,
  }
}

export type Post = ReturnType<typeof preview>

export async function getPosts(): Promise<Post[]> {
  const url = new URL(
    'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed',
  )
  url.search = new URLSearchParams({
    actor,
    filter: 'posts_no_replies',
    limit: String(postCount),
  }).toString()
  const signal = AbortSignal.timeout(5000)
  const posts: Post[] = []
  // Reposts can take up slots even when replies are excluded.
  while (posts.length < postCount) {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error(`Bluesky returned ${response.status}`)
    const { feed, cursor }: { feed: FeedEntry[]; cursor?: string } =
      await response.json()
    for (const entry of feed) {
      const { post, reason } = entry
      if (reason || post.record.reply || post.author.handle !== actor) continue
      posts.push(preview(entry))
      if (posts.length === postCount) break
    }
    if (!cursor || cursor === url.searchParams.get('cursor')) break
    url.searchParams.set('cursor', cursor)
  }
  return posts
}
