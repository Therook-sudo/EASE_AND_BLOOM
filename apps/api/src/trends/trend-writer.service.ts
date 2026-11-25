import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { TrendCategoryMeta, TrendSource } from './trend-categories';

/** One news item gathered from a source feed */
export interface TrendCandidate {
  title: string;
  snippet: string;
  link: string;
  sourceName: string;
  nigerian: boolean;
  publishedAt: Date;
}

/** A finished story, ready to save */
export interface WrittenStory {
  title: string;
  summary: string;
  isNigerian: boolean;
  sourceNames: string[];
  /** First source link, kept privately so the same news isn't written twice */
  firstLink: string;
  imageQuery: string;
}

/** A licensed, credited photo */
export interface LicensedImage {
  url: string;
  credit: string;
  license: string;
  landingUrl: string;
}

const MODEL = 'claude-opus-5-5';
const STORIES_PER_DAY = 6;
const MAX_AGE_MS = 48 * 60 * 60 * 1000;
/** Nigerian outlets post less often, so their news can be a little older */
const NIGERIAN_MAX_AGE_MS = 4 * 24 * 60 * 60 * 1000;
const JUNK_TITLE = /\blyrics\b|\bmp3\b|download (audio|video|music)|\bsponsored\b|\bpromo code\b|\bcoupon\b/i;

const StorySchema = z.object({
  stories: z.array(
    z.object({
      title: z.string(),
      story: z.string(),
      question: z.string(),
      sourceIds: z.array(z.number()),
      isNigerian: z.boolean(),
      imageQuery: z.string(),
    }),
  ),
});

/** The Ease & Bloom voice. Kept identical between calls so it can be cached. */
const WRITER_GUIDE = `You write the daily "Trends" stories for Ease & Bloom, a warm, private community app for women, most of them in Nigeria. Members are called Bloomers. Your job is to turn real news into short, original stories that feel like a smart, caring friend catching you up.

Voice
- Warm, conversational and a little playful, like talking to a friend. Speak to the reader directly ("Okay Bloomers", "we need to talk").
- Connect the news to women's real lives and to what Ease & Bloom celebrates: honesty, rest, sisterhood, quiet strength, looking after yourself.
- Plain, simple English. No jargon, no hashtags, no links, no emojis in the story text.
- For serious or sad news, stay kind and respectful: no jokes, no playful tone.

Example of the voice (for tone only; never reuse its content):
Title: The Avengers Are Back, and So Are Our Feelings
Story: Okay Bloomers, Marvel just dropped the final trailer for Avengers: Doomsday, and we need to talk. Seven years after Endgame, the Avengers are coming together again, and it feels like catching up with old friends who have been through a lot. What we love most is that these heroes are not perfect; they are tired and grieving, and they still show up for each other. That is the kind of strength we celebrate here at Ease & Bloom, the quiet kind that keeps going even when life feels heavy. The movie hits cinemas on December 18, so take this as your sign to plan a girls' night and book those tickets early.
Question: Be honest, Bloomer: are you the friend who saves everyone else, or the one who finally learned to save herself first?

Accuracy and fairness (most important)
- Use only facts that appear in the numbered source items you are given. If a name, date, number, place or quote is not in the sources, leave it out. Never invent quotes.
- Write everything in your own words. Never copy more than eight words in a row from a source.
- Do not give medical, legal or financial advice beyond what the sources report; for health topics, encourage readers to talk to a qualified professional.
- Skip items about graphic violence, sexual violence, suicide methods, or gossip that mocks or shames someone. Never speculate about real people's private lives.

Each story
- title: catchy and honest, at most 80 characters, no clickbait.
- story: 110 to 170 words. Do not end it with the question.
- question: one friendly question to the reader that starts a conversation, addressed to "Bloomer".
- sourceIds: the numbers of every source item the story is based on.
- isNigerian: true if the story is about Nigeria or Nigerians.
- imageQuery: two to four words describing a generic photo that would suit the story (objects, places, food, activities). Never a specific real person, brand logo, film, artwork or event.`;

/**
 * Writes the daily Explore stories.
 *
 * 1. Reads the category's source feeds (last 48 hours).
 * 2. Asks Claude to write original stories in the Ease & Bloom voice, using only those facts.
 * 3. Finds a freely licensed photo for each (Openverse: Flickr, Wikimedia and others),
 *    credited to its creator with its licence. Publisher photos are never used.
 *
 * Needs ANTHROPIC_API_KEY. Without it, nothing is written (no filler).
 * For local testing only, TRENDS_WRITER=fake writes placeholder stories without calling Claude.
 */
@Injectable()
export class TrendWriterService {
  private readonly logger = new Logger(TrendWriterService.name);
  private client: Anthropic | null = null;

  constructor(private readonly config: ConfigService) {}

  get enabled() {
    return Boolean(this.config.get<string>('ANTHROPIC_API_KEY')) || this.fakeMode;
  }

  private get fakeMode() {
    return this.config.get<string>('TRENDS_WRITER') === 'fake' && this.config.get<string>('NODE_ENV') !== 'production';
  }

  // ---------------------------------------------------------------------------
  // 1. Gather
  // ---------------------------------------------------------------------------

  async gather(meta: TrendCategoryMeta, alreadyUsedLinks: Set<string>): Promise<TrendCandidate[]> {
    const lists = await Promise.all(meta.sources.map((s) => this.readFeed(s).catch(() => [] as TrendCandidate[])));
    const cutoff = Date.now() - MAX_AGE_MS;
    const nigerianCutoff = Date.now() - NIGERIAN_MAX_AGE_MS;
    const seenTitles = new Set<string>();
    const out: TrendCandidate[] = [];
    for (const list of lists) {
      for (const item of list.slice(0, 12)) {
        if (item.publishedAt.getTime() < (item.nigerian ? nigerianCutoff : cutoff)) continue;
        if (alreadyUsedLinks.has(item.link)) continue;
        // Lyrics pages, song downloads and adverts aren't news
        if (JUNK_TITLE.test(item.title)) continue;
        const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60);
        if (!key || seenTitles.has(key)) continue;
        seenTitles.add(key);
        out.push(item);
      }
    }
    return out.slice(0, 60);
  }

  private async readFeed(source: TrendSource): Promise<TrendCandidate[]> {
    const xml = await this.fetchText(source.url, 10_000);
    const blocks = [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    const items: TrendCandidate[] = [];
    for (const block of blocks) {
      let title = this.tag(block, 'title');
      const link = this.tag(block, 'link') || (block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ?? '');
      if (!title || !link) continue;

      // Google News: the outlet is in <source>, and its description is only a list of links
      const googleSource = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
      const outlet = googleSource ? this.decode(googleSource[1]) : source.name;
      if (googleSource && title.endsWith(` - ${outlet}`)) title = title.slice(0, -(outlet.length + 3));
      const snippet = googleSource
        ? ''
        : (this.tag(block, 'content:encoded') || this.tag(block, 'description')).slice(0, 700);

      const dateText = this.tag(block, 'pubDate') || this.tag(block, 'dc:date') || this.tag(block, 'published');
      const publishedAt = dateText ? new Date(dateText) : new Date();
      items.push({
        title: title.trim(),
        snippet: snippet.trim(),
        link: link.trim(),
        sourceName: outlet.trim() || source.name,
        nigerian: source.nigerian,
        publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
      });
    }
    return items;
  }

  // ---------------------------------------------------------------------------
  // 2. Write
  // ---------------------------------------------------------------------------

  async write(
    meta: TrendCategoryMeta,
    candidates: TrendCandidate[],
    recentTitles: string[],
    count = STORIES_PER_DAY,
  ): Promise<WrittenStory[]> {
    if (candidates.length === 0) return [];
    if (this.fakeMode) return this.fakeStories(candidates, count);

    if (!this.client) this.client = new Anthropic({ apiKey: this.config.get<string>('ANTHROPIC_API_KEY') });

    const hasNigerian = candidates.some((c) => c.nigerian);
    const list = candidates
      .map((c, i) => {
        const age = Math.max(1, Math.round((Date.now() - c.publishedAt.getTime()) / 3_600_000));
        return `[${i + 1}] ${c.nigerian ? '(NIGERIAN SOURCE) ' : ''}${c.sourceName}, ${age}h ago\nHeadline: ${c.title}${
          c.snippet ? `\nDetails: ${c.snippet}` : '\nDetails: (headline only; use only if another item gives details)'
        }`;
      })
      .join('\n\n');

    const request = `Today's tab: ${meta.label}. ${meta.brief}

Write ${count} stories, each about a different news event, using only the source items below.
${
  hasNigerian
    ? '- At least one story must be about Nigeria or Nigerians, based on a NIGERIAN SOURCE item.'
    : '- There are no Nigerian items today, so choose stories from different parts of the world.'
}
- Keep a global mix: do not let American stories make up more than two of the ${count}. Prefer Africa, the UK, Europe, Asia and elsewhere for the rest when the items allow.
- Prefer items with real details over headline-only items.
${recentTitles.length ? `- These stories were already written in the last few days; do not repeat them:\n${recentTitles.map((t) => `  • ${t}`).join('\n')}` : ''}

Source items:
${list}`;

    const message = await this.client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      // If Claude declines (rare), the API retries on another model in the same call
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(StorySchema) },
      system: [{ type: 'text', text: WRITER_GUIDE, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: request }],
    });

    if (message.stop_reason === 'refusal') {
      this.logger.warn(`Story writer declined the ${meta.key} batch.`);
      return [];
    }
    const parsed = message.parsed_output;
    if (!parsed) {
      this.logger.warn(`Story writer returned no usable stories for ${meta.key} (stop: ${message.stop_reason}).`);
      return [];
    }

    const stories: WrittenStory[] = [];
    for (const s of parsed.stories) {
      const used = s.sourceIds.map((id) => candidates[id - 1]).filter(Boolean);
      if (used.length === 0 || !s.title.trim() || s.story.trim().length < 200) continue;
      stories.push({
        title: s.title.trim().slice(0, 120),
        summary: `${s.story.trim()}\n\n${s.question.trim()}`,
        // About Nigeria, judged from the story itself (a Nigerian outlet can report on anywhere)
        isNigerian: s.isNigerian,
        sourceNames: [...new Set(used.map((u) => u.sourceName))],
        firstLink: used[0].link,
        imageQuery: s.imageQuery.trim() || meta.fallbackImageQuery,
      });
    }
    return stories;
  }

  /** Local testing only: readable placeholder stories built from the headlines, never shown in production. */
  private fakeStories(candidates: TrendCandidate[], count: number): WrittenStory[] {
    const nigerianFirst = [...candidates.filter((c) => c.nigerian), ...candidates.filter((c) => !c.nigerian)];
    return nigerianFirst.slice(0, count).map((c) => ({
      title: c.title.slice(0, 80),
      summary: `[Test story, written locally without Claude] Okay Bloomers, here is what ${c.sourceName} is reporting today: ${c.title}. When the real writer is switched on, this space holds a short, original story in the Ease & Bloom voice, built only from the facts in the sources.\n\nWhat do you think, Bloomer?`,
      isNigerian: c.nigerian,
      sourceNames: [c.sourceName],
      firstLink: c.link,
      imageQuery: '',
    }));
  }

  // ---------------------------------------------------------------------------
  // 3. Photos (freely licensed, credited)
  // ---------------------------------------------------------------------------

  /** A freely licensed photo: Wikimedia Commons first, then Openverse (Flickr and others). */
  async findImage(query: string, usedUrls: Set<string>): Promise<LicensedImage | null> {
    if (!query.trim()) return null;
    return (await this.fromWikimediaCommons(query, usedUrls)) || (await this.fromOpenverse(query, usedUrls));
  }

  private async fromWikimediaCommons(query: string, usedUrls: Set<string>): Promise<LicensedImage | null> {
    try {
      const params = new URLSearchParams({
        action: 'query',
        generator: 'search',
        gsrnamespace: '6',
        gsrsearch: `${query} filetype:bitmap`,
        gsrlimit: '15',
        prop: 'imageinfo',
        iiprop: 'url|extmetadata',
        iiurlwidth: '900',
        format: 'json',
      });
      const data = JSON.parse(await this.fetchText(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, 12_000));
      const pages: any[] = Object.values(data?.query?.pages || {}).sort((a: any, b: any) => (a.index || 0) - (b.index || 0));
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        const meta = info?.extmetadata || {};
        const url: string = info?.thumburl || info?.url;
        const license: string = (meta.LicenseShortName?.value || '').trim();
        // Only licences that allow reuse with credit (no "non-commercial" or "no derivatives")
        if (!url || usedUrls.has(url) || !/^(CC BY|CC0|Public domain|PD)/i.test(license) || /NC|ND/.test(license)) continue;
        const artist = this.decode(meta.Artist?.value || '').slice(0, 60) || 'Unknown creator';
        return {
          url,
          credit: `${artist} / Wikimedia Commons`,
          license,
          landingUrl: info?.descriptionurl || '',
        };
      }
    } catch (err: any) {
      this.logger.warn(`Wikimedia photo search failed for "${query}": ${err?.message || err}`);
    }
    return null;
  }

  private async fromOpenverse(query: string, usedUrls: Set<string>): Promise<LicensedImage | null> {
    try {
      const params = new URLSearchParams({
        q: query,
        license_type: 'commercial',
        mature: 'false',
        page_size: '20',
      });
      const data = JSON.parse(await this.fetchText(`https://api.openverse.org/v1/images/?${params.toString()}`, 15_000));
      for (const r of data?.results || []) {
        const url: string = r.url;
        if (!url || usedUrls.has(url) || !/^https:\/\//.test(url)) continue;
        if (r.width && r.width < 500) continue;
        const license = String(r.license || '').toLowerCase();
        const licenseLabel =
          license === 'cc0' ? 'CC0' : license === 'pdm' ? 'Public domain' : `CC ${license.toUpperCase()} ${r.license_version || ''}`.trim();
        const where = r.provider || r.source || 'Openverse';
        const platform = where.charAt(0).toUpperCase() + where.slice(1);
        return {
          url,
          credit: `${(r.creator || 'Unknown creator').toString().slice(0, 60)} / ${platform}`,
          license: licenseLabel,
          landingUrl: r.foreign_landing_url || '',
        };
      }
    } catch (err: any) {
      this.logger.warn(`Openverse photo search failed for "${query}": ${err?.message || err}`);
    }
    return null;
  }

  // ---------------------------------------------------------------------------

  private async fetchText(url: string, timeoutMs: number): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'EaseAndBloom/1.0 (+https://easeandbloom.org)',
          Accept: 'application/rss+xml,application/xml,application/json;q=0.9,*/*;q=0.8',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  private tag(block: string, name: string): string {
    const safe = name.replace(':', '\\:');
    const match = block.match(new RegExp(`<${safe}[^>]*>([\\s\\S]*?)<\\/${safe}>`, 'i'));
    return match ? this.decode(match[1]) : '';
  }

  private decode(value: string): string {
    return value
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
      .replace(/\s+/g, ' ')
      .trim();
  }
}
