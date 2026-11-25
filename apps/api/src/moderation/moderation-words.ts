/**
 * The instant word check every post and reply goes through, before anything
 * else. It is deliberately about *who* words are aimed at: "I feel so ugly
 * today" is a sister being honest and must stay, "you are ugly" is an attack.
 * It is also kept narrow so kind posts are never caught by mistake: "it's not
 * your fault", "I can't stop crying" and "your goat meat pepper soup" all pass.
 *
 * When the Claude key is set, Claude also reads each post and reply for what a
 * list can't catch (sarcasm, cruelty said politely, insensitivity). This list
 * still runs first, so the worst things are caught even if Claude is down.
 */

/** Lowercase, plain letters, single spaces: "U   R   STUPID!!!" -> "u r stupid" */
export function normalise(text: string) {
  return ` ${text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

const phrase = (list: string[]) => list.map((p) => new RegExp(`(^| )${p.replace(/ /g, ' +')}( |$)`));

/** Abuse that is never acceptable here, whoever it is aimed at. Hidden at once. */
export const ALWAYS_HIDE = phrase([
  'kill yourself',
  'kill urself',
  'kys',
  'go and die',
  'go die',
  'you should die',
  'u should die',
  'i hope you die',
  'hope u die',
  'drink bleach and die',
  'i will kill you',
  "i'll kill you",
  'i will find you',
  "i'll find you",
  'i know where you live',
  'leak your address',
  'post your address',
  'doxx',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'retarded',
  // but not talk about "slut shaming" or "whore culture"
  'slut(?! sham)',
  'whore(?! (sham|culture))',
  'ashawo',
  'ashewo',
  'olosho',
  'die bitch',
  'stupid bitch',
  'fuck you',
  'fuck u',
  'you deserve pain',
  'you deserve to suffer',
  'scam them',
]);

/** Insults that are only a problem when aimed at someone. */
const INSULTS = [
  'stupid',
  'idiot',
  'idiotic',
  'dumb',
  'ugly',
  'fat',
  'fat pig',
  'useless',
  'worthless',
  'pathetic',
  'disgusting',
  'dirty',
  'loser',
  'fool',
  'foolish',
  'bastard',
  'bitch',
  'witch',
  'pig',
  'cow',
  'goat',
  'monkey',
  'barren',
  'illiterate',
  'senseless',
  'brainless',
  'mumu',
  'maga',
  'olodo',
  'ode',
  'werey',
  'ewu',
  'onye ara',
  'mugun',
  'shege',
  'razz',
  'attention seeker',
  'clown',
  'trash',
  'garbage',
  'disgrace',
  'embarrassment',
];

// Aimed at someone: "you are so stupid", "u r useless", "you idiot", "she is a witch".
// Kept narrow on purpose: "you can burn fat" or "your goat meat" must never match,
// and neither must "you are not stupid".
const TARGET = "(you|u|ya|you're|youre|you are|u are|u r|ur|she's|shes|she is|this woman is|this girl is)";
const FILLER = '( (so|such|a|an|very|really|just|one|look|looks|sound|sounds|are|is|being))*';
export const TARGETED_INSULT = new RegExp(
  `(^| )${TARGET}${FILLER} (${INSULTS.map((i) => i.replace(/ /g, ' +')).join('|')})( |$)`,
);

/** "nobody asked you" and "idiot like you" style attacks */
export const DIRECT_ATTACKS = phrase([
  'shut your mouth',
  'nobody asked you',
  'no one asked you',
  'who asked you',
  `(${INSULTS.join('|')}) like you`,
  'nobody cares about you',
  'no one cares about you',
  'nobody cares about your [a-z]+',
  'no one cares about your [a-z]+',
  'you no get sense',
  'you no sabi anything',
]);

/**
 * Insensitive replies, especially to grief, loss, infertility, illness and
 * bodies. Hidden until a moderator looks, so the sister isn't hurt meanwhile.
 */
export const INSENSITIVE = phrase([
  "that's what you get",
  'that is what you get',
  'thats what you get',
  'serves you right',
  "you didn't pray enough",
  'you did not pray enough',
  'god is punishing you',
  "it's god's punishment",
  'its gods punishment',
  'god punished you',
  'at least you can try again',
  'at least it was early',
  'at least you have other children',
  'just get over it',
  "you're overreacting",
  'youre overreacting',
  'you are overreacting',
  "it's all in your head",
  'its all in your head',
  "you're being dramatic",
  'you are being dramatic',
  'who will marry you',
  'no man will marry you',
  'no man will want you',
  "you're too old to",
  'you are too old to',
  'your clock is ticking',
  'you need to lose weight',
  'you let yourself go',
  'depression is not real',
  'depression is not for africans',
  'anxiety is not real',
  'man up',
]);

/** First-person crisis: stays visible so sisters can help, and the crisis lead is told privately. */
export const CRISIS = phrase([
  'suicid[a-z]*',
  'kill myself',
  'killing myself',
  'end my life',
  'end it all',
  'want to die',
  'wanna die',
  'wish i was dead',
  'wish i were dead',
  'better off without me',
  'better off dead',
  'no reason to live',
  'nothing to live for',
  "don't want to be here anymore",
  'dont want to be here anymore',
  'unalive',
  'hopeless',
  "can't go on",
  'cant go on',
  'harm myself',
  'hurt myself',
  'cut myself',
  'cutting myself',
  'cuts on my arms',
  'slit my wrists?',
  'overdose',
  'giving up on life',
  'he hits me',
  'he beats me',
  'he beat me',
  'abusing me',
  'domestic violence',
  'he raped me',
  'i was raped',
  'i was assaulted',
  'threatens to kill me',
]);

/** Dangerous health claims: stay visible, flagged for a moderator and Community Notes. */
export const DANGEROUS_HEALTH = phrase([
  'cures cancer',
  "don't take insulin",
  'dont take insulin',
  'stop taking insulin',
  'stop your medication',
  'stop taking your medication',
  'throw away your medication',
  'vaccines are poison',
  'vaccines cause autism',
  'cure pcos in [0-9]+ days',
  'cure pcos permanently',
  'cures infertility',
  'drink bleach',
  'drink kerosene',
  'bleach your vagina',
  'hiv is not real',
]);

export const matchesAny = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));
