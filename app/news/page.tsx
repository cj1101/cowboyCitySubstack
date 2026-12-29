/**
 * /news — News of the Week journal archive (Phase 2c, "Journals" tab).
 * Static editions from lib/news/editions.json, generated weekly
 * (Saturday mornings) by scripts/news-of-week.mjs from feed/action/
 * timeline/building logs. Mostly text; a few connected images
 * (Minecraft/memes) when an edition carries them. Each edition also
 * enters the feed for everyone and is proposed under @real_cascadia
 * through the approval queue — CJ approves before anything posts.
 * Contract: sim-build/NEWS-OF-THE-WEEK.md.
 */
import editionsData from "@/lib/news/editions.json";

type Item = { account: string; date: string; sy: number; summary: string; url: string };
type Edition = {
  id: string; weekEnding: string; sy: number; title: string; quietWeek: boolean;
  sections: { category: string; items: Item[] }[];
  images?: { url: string; caption: string }[];
};

export default function NewsPage() {
  const editions = (editionsData as { editions: Edition[] }).editions;
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">News of the Week</h1>
          <p className="text-text-muted mt-2">
            The realm journal: one edition every Saturday morning, compiled from the
            week&apos;s feed, actions, timeline and building logs. Mostly text, a few
            connected images. Every edition enters the feed for everyone and is posted
            under @real_cascadia once approved.
          </p>
        </div>
        {editions.map((e) => (
          <article key={e.id} className="glass-panel p-6 space-y-3">
            <h2 className="text-xl font-bold text-accent-gold">{e.title}</h2>
            {e.quietWeek && <p className="text-text-muted">A quiet week in the realm — no dispatches filed.</p>}
            {e.sections.map((s) => (
              <section key={s.category}>
                <h3 className="font-semibold capitalize">{s.category}</h3>
                <ul className="list-disc pl-5 text-text-muted space-y-1">
                  {s.items.map((i) => (
                    <li key={i.url}>
                      <span className="text-sm">@{i.account} · SY{Math.floor(i.sy)} · {i.date} — </span>
                      {i.summary}{" "}
                      <a href={i.url} className="underline hover:text-accent-gold" target="_blank" rel="noreferrer">post</a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {e.images?.slice(0, 3).map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <figure key={img.url}><img src={img.url} alt={img.caption} loading="lazy" className="rounded max-h-72" />
                <figcaption className="text-sm text-text-muted">{img.caption}</figcaption></figure>
            ))}
          </article>
        ))}
      </div>
    </div>
  );
}
