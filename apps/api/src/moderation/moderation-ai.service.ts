import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

/** Fast and low-cost: a single post costs a tiny fraction of a cent to check. */
const MODEL = 'claude-haiku-5-5';

const VerdictSchema = z.object({
  verdict: z.enum(['ok', 'insulting', 'harmful', 'insensitive', 'crisis', 'health_misinfo']),
  reason: z.string().describe('One short sentence a moderator can read, saying what in the text led to the verdict.'),
});
export type SafetyVerdict = z.infer<typeof VerdictSchema>;

const GUIDE = `You review posts and replies for Ease & Bloom, a private, women-only wellness community (mostly Nigerian women, also the diaspora). Members talk openly about periods, PCOS, endometriosis, fertility, pregnancy loss, sex, bodies, mental health, marriage, money and faith. Nigerian English and Pidgin are normal here.

Read the text and choose exactly one verdict:

- "crisis": the writer says she is thinking of ending her life, harming herself, or is being abused or assaulted, or she sounds in danger right now. Choose this even if the text is also angry or rude. (Her post stays up so sisters can reach her, and the crisis lead is told privately.)
- "insulting": it insults, mocks, name-calls or belittles another person or group, in English, Pidgin, Yoruba, Igbo or Hausa, including sarcasm and "jokes" aimed at someone.
- "harmful": threats, harassment, hate or slurs about any group, sharing someone's private details, sexual content about a real person without consent, encouraging self-harm or eating disorders, scams, or recruiting members for money schemes.
- "insensitive": not an insult, but likely to wound a woman who is struggling: blaming or shaming her for a loss, illness, infertility, singleness, her body or her feelings; dismissing grief, depression or pain; "at least" or "everything happens for a reason" style replies to a loss; telling her to pray harder instead of getting help; comparing her pain to others'.
- "health_misinfo": a confident health claim that could hurt someone who follows it: telling people to stop prescribed medicine, miracle cures, dangerous home remedies, anti-vaccine claims.
- "ok": everything else. This includes honest talk about her own body or health, medical words, strong feelings about her own life, venting about a situation without attacking a named person, respectful disagreement, firm advice, faith, swearing that isn't aimed at anyone, and self-deprecating jokes ("I'm so dumb lol").

When in doubt between "ok" and a problem, choose "ok": a person reviews every flag, and wrongly hiding a kind or honest post hurts too. Never refuse; this is a moderation task.`;

/**
 * Asks Claude whether a post or reply is insulting, harmful, insensitive, a
 * crisis or a dangerous health claim.
 *
 * Off unless BOTH are set: MODERATION_AI=true and ANTHROPIC_API_KEY. The key
 * alone is not enough, because the same key powers the Explore story writer,
 * and sending members' posts to an outside AI needs its own decision: the
 * privacy policy (section 5) promises members we don't use AI to check posts
 * and that we'll update the policy and tell them before we start.
 */
@Injectable()
export class ModerationAiService implements OnModuleInit {
  private readonly logger = new Logger(ModerationAiService.name);
  private client: Anthropic | null = null;

  onModuleInit() {
    const switchedOn = (process.env.MODERATION_AI || '').trim().toLowerCase() === 'true';
    const hasKey = Boolean((process.env.ANTHROPIC_API_KEY || '').trim());
    if (switchedOn && hasKey) this.logger.log('AI post checking is ON (MODERATION_AI=true).');
    else if (switchedOn) this.logger.warn('MODERATION_AI=true but ANTHROPIC_API_KEY is not set, so AI post checking is off.');
    else this.logger.log('AI post checking is off (set MODERATION_AI=true to turn it on). The word check still runs.');
  }

  get enabled() {
    // Its own switch, separate from the Explore story writer's key
    if ((process.env.MODERATION_AI || '').trim().toLowerCase() !== 'true') return false;
    return Boolean((process.env.ANTHROPIC_API_KEY || '').trim());
  }

  async review(text: string): Promise<SafetyVerdict | null> {
    if (!this.enabled) return null;
    // Never let a slow check hold up her post for long
    if (!this.client) this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 8_000, maxRetries: 1 });

    const message = await this.client.messages.parse({
      model: MODEL,
      max_tokens: 400,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low', format: zodOutputFormat(VerdictSchema) },
      system: [{ type: 'text', text: GUIDE, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: `<text>\n${text.slice(0, 6000)}\n</text>` }],
    });

    if (message.stop_reason === 'refusal') {
      this.logger.warn('Claude declined to review one post; the word check decides.');
      return null;
    }
    return message.parsed_output ?? null;
  }
}
