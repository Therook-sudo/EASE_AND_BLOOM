import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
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

/** Claude Haiku 5.5: the founder chose it to keep the daily writing at about $1 a month */
const MODEL = 'claude-haiku-5-5';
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

/** The Ease & Bloom voice, modelled on the founder's own example. Kept identical between calls. */
const WRITER_GUIDE = `You write the daily "Trends" stories for Ease & Bloom, a warm community app for women. Most readers live in Nigeria. Members are called Bloomers. You turn real news into short, original stories that sound exactly like the founder's own writing below.

THE FOUNDER'S EXAMPLE. Copy this style closely: the opening, the rhythm, the warmth, the way it links the news to women's lives, the practical nudge, and the closing question. Never reuse its content.

Title: The Avengers Are Back, and So Are Our Feelings
Story: Marvel just dropped the final trailer for Avengers: Doomsday, and we need to talk. Tony Stark's arc reactor floating on the water had us holding our breath, and seeing Steve with a teenage son had us clutching our chests. Seven years after Endgame, the Avengers are coming together again, and it feels like catching up with old friends who have been through a lot. What we love most is that these heroes are not perfect; they are tired and grieving, and they still show up for each other. That is the kind of strength we celebrate here at Ease & Bloom, the quiet kind that keeps going even when life feels heavy. The movie hits cinemas on December 18, so take this as your sign to plan a girls' night and book those tickets early.
Question: Be honest, Bloomer: are you the friend who saves everyone else, or the one who finally learned to save herself first?
(Another question she likes: So tell us, Bloomer, which Avenger do you see yourself in the most, and why?)

How the example works, so you can do the same every time
1. Open with one lively sentence saying what just happened, with "we need to talk" energy. Vary the opening every time. Never start with "Okay Bloomers" or any greeting; start with the news itself.
2. Share one or two vivid details from the news that make readers feel something.
3. Give the bigger picture in one sentence.
4. Say what we love about it, and link it to what Ease & Bloom celebrates: honesty, rest, sisterhood, quiet strength, taking care of yourself.
5. End the story with a friendly, practical nudge ("take this as your sign to...").
6. The question is separate: warm, personal, a little playful, addressed to "Bloomer", easy to answer in the comments.

Writing rules
- Write like the example: warm, chatty, first person plural ("we", "us"), simple everyday English, short and medium sentences.
- Never use em dashes or en dashes. Use commas, full stops, colons or semicolons instead.
- No hashtags, links or emojis (no flags either).
- For serious or sad news, keep the warmth but drop the playfulness: no jokes, no "we need to talk", be gentle and respectful.

Accuracy (most important)
- Use only facts that appear in the numbered source items. If a name, date, number, place or quote is not in the sources, leave it out. Never invent quotes or details.
- Write everything in your own words. Never copy more than eight words in a row from a source.
- No medical, legal or financial advice beyond what the sources report; on health topics, gently encourage readers to speak to a qualified professional.
- Skip items about graphic violence, sexual violence, suicide methods, or gossip that mocks or shames someone. Never speculate about real people's private lives.

Each story you return
- title: catchy and honest, at most 80 characters, in the style of the example title.
- story: 110 to 170 words, following the example's shape. Do not put the question in the story.
- question: one question in the style of the example's question.
- sourceIds: the numbers of every source item the story is based on.
- isNigerian: true if the story is about Nigeria or Nigerians.
- imageQuery: the exact person, place, dish or object the story is about, written the way it would appear in a photo's title (for example "Sadio Mane", "Sam Mbakwe Airport", "jollof rice", "box braids", "gua sha"). A photo is only used if it shows exactly that, so never describe a mood or a stand-in. Leave it empty when no photo could show exactly what the story is about (for example a private couple's wedding or a product launch).`;

/** Em and en dashes become commas (the founder doesn't want them in the stories) */
function noDashes(text: string) {
  return text
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/,\s*,/g, ',')
    .replace(/\s+,/g, ',')
    .trim();
}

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
    const lists = await Promise.all(
      meta.sources.map((s) =>
        this.readFeed(s)
          // Broad feeds (Elle, Cosmopolitan…) only contribute items on this tab's topic
          .then((items) => (s.match ? items.filter((i) => s.match!.test(`${i.title} ${i.snippet}`)) : items))
          .catch(() => [] as TrendCandidate[]),
      ),
    );
    const cutoff = Date.now() - (meta.maxAgeDays ? meta.maxAgeDays * 24 * 60 * 60 * 1000 : MAX_AGE_MS);
    const nigerianCutoff = Math.min(cutoff, Date.now() - NIGERIAN_MAX_AGE_MS);
    const seenTitles = new Set<string>();
    const out: TrendCandidate[] = [];
    for (const list of lists) {
      for (const item of list.slice(0, 15)) {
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

    const message = await this.client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium', format: zodOutputFormat(StorySchema) },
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
        title: noDashes(s.title).slice(0, 120),
        summary: `${noDashes(s.story)}\n\n${noDashes(s.question)}`,
        // About Nigeria, judged from the story itself (a Nigerian outlet can report on anywhere)
        isNigerian: s.isNigerian,
        sourceNames: [...new Set(used.map((u) => u.sourceName))],
        firstLink: used[0].link,
        // No generic stand-in photos: a story shows exactly its subject or no photo at all
        imageQuery: s.imageQuery.trim(),
      });
    }
    return stories;
  }

  /** Local testing only: readable placeholder stories built from the headlines, never shown in production. */
  private fakeStories(candidates: TrendCandidate[], count: number): WrittenStory[] {
    const nigerianFirst = [...candidates.filter((c) => c.nigerian), ...candidates.filter((c) => !c.nigerian)];
    return nigerianFirst.slice(0, count).map((c) => ({
      title: c.title.slice(0, 80),
      summary: `[Test story, written locally without Claude] Here is what ${c.sourceName} is reporting today: ${c.title}. When the real writer is switched on, this space holds a short, original story in the Ease & Bloom voice, built only from the facts in the sources.\n\nWhat do you think, Bloomer?`,
      isNigerian: c.nigerian,
      sourceNames: [c.sourceName],
      firstLink: c.link,
      imageQuery: '',
    }));
  }

  // ---------------------------------------------------------------------------
  // 3. Photos (freely licensed, credited)
  // ---------------------------------------------------------------------------

  /**
   * A freely licensed photo of exactly `query`: Wikimedia Commons first, then
   * Openverse (Flickr and others). A photo only counts if its own title or
   * description names every word of the search, so a story about one person
   * never shows someone else.
   */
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
        const about = `${page.title || ''} ${this.decode(meta.ObjectName?.value || '')} ${this.decode(meta.ImageDescription?.value || '')}`;
        if (!namesEveryWord(about, query)) continue;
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
        if (!namesEveryWord(`${r.title || ''} ${(r.tags || []).map((t: any) => t.name).join(' ')}`, query)) continue;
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

/** Lower case, no accents, underscores and punctuation as spaces */
function plain(text: string) {
  return ` ${text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
}

/** True when `text` contains every meaningful word of `query` ("Sadio Mane" needs both "sadio" and "mane"). */
export function namesEveryWord(text: string, query: string) {
  const haystack = plain(text);
  const words = plain(query).trim().split(' ').filter((w) => w.length > 2 && !['the', 'and', 'with', 'for'].includes(w));
  return words.length > 0 && words.every((w) => haystack.includes(` ${w}`));
}
