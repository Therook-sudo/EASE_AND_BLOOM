/**
 * Editorial seed stories for Explore "Trends for you" — five per category.
 *
 * Images are Unsplash (free to use, credited in the app) and the write-ups are
 * in the Ease & Bloom voice. The API creates any missing seed on boot, so the
 * curated tabs are never empty in production; the background refresh then tops
 * each category up with fresh, attributed news stories every day.
 */
export interface TrendSeedItem {
  slug: string;
  title: string;
  summary: string;
}

export interface TrendSeedGroup {
  category: string;
  image: string;
  /** One credited photo per story; falls back to `image` when absent. */
  images?: string[];
  items: TrendSeedItem[];
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?w=900&auto=format&fit=crop&q=80`;
export const TREND_SEEDS: TrendSeedGroup[] = [
  {
    category: 'SKINCARE',
    image: unsplash('photo-1556228578-8c89e6adf883'),
    images: [
      unsplash('photo-1556228578-8c89e6adf883'),
      unsplash('photo-1570172619644-dfd03ed5d881'),
      unsplash('photo-1598440947619-2c35fc9aa908'),
      unsplash('photo-1612817288484-6f916006741a'),
      unsplash('photo-1515377905703-c4788e51af15'),
    ],
    items: [
      {
        slug: 'skin-cycling-simpler-routine',
        title: 'Skin cycling is still the routine everyone is simplifying',
        summary:
          'Four nights, one gentle rhythm: cleanse, treat, repair, repeat. Skin cycling is less about buying more and more about giving your barrier room to breathe. If your skin has felt tired lately, this slower approach might be the reset you need.',
      },
      {
        slug: 'barrier-repair-quiet-luxury',
        title: 'Barrier repair is the quiet luxury your skin is asking for',
        summary:
          'Ceramides, panthenol and a little patience are having a moment. Instead of chasing a new active every week, the trend is to strengthen the skin you already have. Gentle cleansers and a rich moisturiser are the heroes here.',
      },
      {
        slug: 'slugging-bedtime-habit',
        title: 'Slugging: the bedtime habit for soft, calm skin',
        summary:
          'A thin layer of petroleum jelly or a balm over your night cream is the last step in this trend. It seals in moisture and lets dry, irritated skin recover overnight. Patch-test first if you are prone to breakouts.',
      },
      {
        slug: 'spf-is-skincare-not-makeup',
        title: 'SPF is finally being treated as skincare, not makeup',
        summary:
          'The newest sunscreens feel like serum, sit well under makeup and leave no white cast. The trend is simple: wear it every morning, reapply when you can, and let it be the step you never skip. Your future skin will thank you.',
      },
      {
        slug: 'three-step-routine-replaces-ten',
        title: 'The three-step routine is replacing the ten-step shelf',
        summary:
          'Cleanser, moisturiser, sunscreen — and one treatment only if your skin needs it. The “less but consistent” approach is everywhere because it is kind to sensitive skin and easier to keep up with. Start there and add slowly.',
      },
    ],
  },
  {
    category: 'BEAUTY',
    image: unsplash('photo-1522335789203-aabd1fc54bc9'),
    images: [
      unsplash('photo-1522335789203-aabd1fc54bc9'),
      unsplash('photo-1512496015851-a90fb38ba796'),
      unsplash('photo-1487412947147-5cebf100ffc2'),
      unsplash('photo-1526045478516-99145907023c'),
      unsplash('photo-1596462502278-27bfdc403348'),
    ],
    items: [
      {
        slug: 'clean-girl-makeup-softened',
        title: 'Clean girl makeup is softening into something gentler',
        summary:
          'The slicked bun and glossy skin are still here, but the new version is softer: sheer blush, brushed brows and a lip that looks like yours. It is makeup that makes you look rested, not made up. The secret is less product, placed well.',
      },
      {
        slug: 'latte-makeup-cosy-look',
        title: 'Latte makeup is the warm, cosy look for right now',
        summary:
          'Browns, caramels and soft taupes around the eyes, with a nude lip and a little glow. It flatters almost everyone and feels like a warm drink on a grey day. Keep the edges blended and the skin fresh.',
      },
      {
        slug: 'skin-tint-over-heavy-foundation',
        title: 'Skin tint is winning over heavy foundation',
        summary:
          'A breathable tint evens out the complexion while letting your skin look like skin. It is quicker to apply, kinder in humidity and easy to touch up with a little concealer. The trend is coverage where you want it, not everywhere.',
      },
      {
        slug: 'blush-draping-holiday-glow',
        title: 'Blush draping is back, and it looks like a holiday',
        summary:
          'A sweep of blush from cheek to temple adds warmth and lifts the face without contour. Cream formulas melt in best and look especially lovely in natural light. Start sheer and build — it is easier to add than to take away.',
      },
      {
        slug: 'glossy-lips-finishing-touch',
        title: 'Glossy lips are the finishing touch again',
        summary:
          'A clear or tinted gloss over a soft lip liner is the look everyone is reaching for. It is low-effort, hydrating and works with almost any outfit. Keep a balm in your bag and reapply without thinking.',
      },
    ],
  },
  {
    category: 'HAIR_WIGS',
    image: unsplash('photo-1522337360788-8b13dee7a37e'),
    images: [
      unsplash('photo-1522337360788-8b13dee7a37e'),
      unsplash('photo-1560869713-7d0a29430803'),
      unsplash('photo-1605980776566-0486c3ac7617'),
      unsplash('photo-1595959183082-7b570b7e08e2'),
      unsplash('photo-1524250502761-1ac6f2e30d43'),
    ],
    items: [
      {
        slug: 'knotless-braids-curly-ends',
        title: 'Knotless braids with curly ends are everywhere this week',
        summary:
          'The neat root, the swing, the soft curls at the tip — this protective style is having a major moment. It is gentle on the hairline when installed well and looks beautiful for weeks. Book early, and ask for a braider who works with your hair density.',
      },
      {
        slug: 'glueless-lace-fronts-easier',
        title: 'Glueless lace fronts are making wig-wearing easier',
        summary:
          'Elastic bands, adjustable straps and a well-mapped hairline mean less glue and more comfort. The trend is a natural-looking install you can take off at night without a full routine. Your scalp will thank you for the breather.',
      },
      {
        slug: 'side-part-expensive-look',
        title: 'The side part is back, and it feels expensive',
        summary:
          'A deep side part with a smooth finish is the quickest way to change your look without a cut. It frames the face and pairs beautifully with a low bun or a sleek blowout. Add a little oil for shine, not crunch.',
      },
      {
        slug: 'cherry-cola-waves-colour',
        title: 'Cherry-cola waves are the colour everyone is asking for',
        summary:
          'A rich brown base with a warm red glow catches the light without going full red. It suits deep skin tones beautifully and feels cosy for the season. Ask your colourist for a gloss or toner first if you want to try it gently.',
      },
      {
        slug: 'soft-bob-curtain-bangs',
        title: 'The soft bob with curtain bangs is still winning',
        summary:
          'A chin-length bob with face-framing pieces is low-maintenance and flattering on almost every face shape. It works curly, wavy or straight, and grows out gracefully. Bring pictures and talk through your routine before the first cut.',
      },
    ],
  },
  {
    category: 'NAILS',
    image: unsplash('photo-1604654894610-df63bc536371'),
    images: [
      unsplash('photo-1604654894610-df63bc536371'),
      unsplash('photo-1610992015732-2449b76344bc'),
      unsplash('photo-1632345031435-8727f6897d53'),
      unsplash('photo-1519014816548-bf5fe059798b'),
      unsplash('photo-1607779097040-26e80aa78e66'),
    ],
    items: [
      {
        slug: 'chrome-glazed-nails-holiday',
        title: 'Chrome glazed nails: the holiday set everyone is booking',
        summary:
          'A sheer base with a pearly chrome finish looks like light on water. It is subtle enough for every day and still feels special for an event. Ask for a thin chrome layer so it stays smooth, not lumpy.',
      },
      {
        slug: 'milky-french-tips-soft-classic',
        title: 'Milky French tips are the softest take on a classic',
        summary:
          'Instead of a stark white line, the new French uses milky sheer tones and a barely-there tip. It makes short nails look polished and grows out beautifully. Perfect if you want a clean look without a full reset.',
      },
      {
        slug: 'cherry-red-almond-power-manicure',
        title: 'Cherry red almond nails are the power manicure',
        summary:
          'A deep red on a soft almond shape is timeless, flattering and surprisingly easy to wear. It looks expensive with gold jewellery and cosy knits. Keep the cuticle oil close so the colour stays glossy.',
      },
      {
        slug: 'aura-nails-wearable-art',
        title: 'Aura nails are wearable art for every day',
        summary:
          'A soft glow in the centre of each nail, blended outward, creates a dreamy halo effect. It works in pastels, warm neutrals or your favourite colour. Ask for a diffused blend rather than a hard circle.',
      },
      {
        slug: 'micro-french-quiet-luxury',
        title: 'Micro-French manicures are the quiet luxury set',
        summary:
          'A tiny tip on a short, natural nail is neat, modern and low-maintenance. It is ideal if you type all day or prefer your nails on the shorter side. The secret is a steady hand and a sheer base.',
      },
    ],
  },
  {
    category: 'FASHION',
    image: unsplash('photo-1483985988355-763728e1935b'),
    images: [
      unsplash('photo-1483985988355-763728e1935b'),
      unsplash('photo-1490481651871-ab68de25d43d'),
      unsplash('photo-1445205170230-053b83016050'),
      unsplash('photo-1529139574466-a303027c1d8b'),
      unsplash('photo-1487222477894-8943e31ef7b2'),
    ],
    items: [
      {
        slug: 'ballet-flats-comfortable-return',
        title: 'Ballet flats are back, and they are comfortable again',
        summary:
          'The flat has returned with softer leather, square toes and cushioning that actually supports. It pairs with everything from wide-leg trousers to midi skirts. This is the trend that chooses your feet first.',
      },
      {
        slug: 'longline-blazer-everyday-layer',
        title: 'The longline blazer is the new everyday layer',
        summary:
          'A relaxed blazer that hits below the hip makes jeans look intentional and dresses look grounded. Wear it open over a simple tee or belted for shape. Look for a soft shoulder and a fabric that moves with you.',
      },
      {
        slug: 'barrel-leg-jeans-replace-skinny',
        title: 'Barrel-leg jeans are replacing the skinny fit',
        summary:
          'A curved leg with room through the thigh and a tapered ankle feels fresh and easy. They balance a fitted top beautifully and look great with flats or sneakers. Take your time finding the rise that sits right on you.',
      },
      {
        slug: 'butter-yellow-lifting-outfits',
        title: 'Butter yellow is the colour lifting every outfit',
        summary:
          'A soft, creamy yellow adds warmth without shouting. Try it in a knit, a bag or a simple tee next to denim and white. If bright colour feels like a lot, start with an accessory.',
      },
      {
        slug: 'layered-slip-dresses-evening',
        title: 'Layered slip dresses are the easy evening formula',
        summary:
          'A slip dress over a tee, under a cardigan or with a sheer layer is the styling trick everyone is using. It turns a summer piece into something you can wear all year. Keep the layers light so it still moves.',
      },
    ],
  },
  {
    category: 'BAGS',
    image: unsplash('photo-1584917865442-de89df76afd3'),
    images: [
      unsplash('photo-1584917865442-de89df76afd3'),
      unsplash('photo-1548036328-c9fa89d128fa'),
      unsplash('photo-1553062407-98eeb64c6a62'),
      unsplash('photo-1590874103328-eac38a683ce7'),
      unsplash('photo-1566150905458-1bf1fc113f0d'),
    ],
    items: [
      {
        slug: 'mini-top-handle-bags-return',
        title: 'Mini top-handle bags are back',
        summary:
          'Small, structured and carried by the handle, this bag is the polished finishing touch for everyday outfits. It holds the essentials and forces a little editing. Look for a detachable strap so you have options.',
      },
      {
        slug: 'shoulder-bag-quiet-revival',
        title: 'The shoulder bag is having a quiet revival',
        summary:
          'A soft, slouchy bag tucked under the arm feels effortless and a little nostalgic. It works with tailoring and with denim, and it leaves your hands free. Choose a strap width that feels comfortable on your shoulder.',
      },
      {
        slug: 'woven-raffia-totes-city',
        title: 'Woven raffia totes are no longer just for the beach',
        summary:
          'A structured raffia bag brings texture to city outfits and makes summer styling feel considered. It pairs beautifully with linen, white and warm neutrals. Keep the shape crisp so it reads intentional.',
      },
      {
        slug: 'baguette-bags-throwback',
        title: 'Baguette bags are the throwback we are happy to see',
        summary:
          'The short-strap shoulder bag is back in soft leather and playful colours. It sits close to the body and looks lovely with a simple outfit. This is a good place to try a bold colour if you usually play it safe.',
      },
      {
        slug: 'slouchy-hobos-roomy-comfort',
        title: 'Slouchy hobos are the comfortable, roomy choice',
        summary:
          'A relaxed hobo bag holds more than it looks and feels easy on the shoulder. The new versions come in soft leather and suede with a clean, uncluttered shape. It is the bag for long days and last-minute plans.',
      },
    ],
  },
  {
    category: 'CELEBRITY',
    image: unsplash('photo-1494790108377-be9c29b29330'),
    images: [
      unsplash('photo-1494790108377-be9c29b29330'),
      unsplash('photo-1524504388940-b1c1722653e1'),
      unsplash('photo-1534528741775-53994a69daeb'),
      unsplash('photo-1517841905240-472988babdf9'),
      unsplash('photo-1531123897727-8f129e1688ce'),
    ],
    items: [
      {
        slug: 'quiet-luxury-red-carpet',
        title: 'The quiet-luxury red carpet is here to stay',
        summary:
          'Less noise, better fabric and one beautiful detail — the red carpet has shifted toward understated elegance. The looks that stay with us are the ones that feel like the person wearing them. Take notes for your next event outfit.',
      },
      {
        slug: 'comfort-rewatches-celebrity-interviews',
        title: 'Comfort rewatches are the celebrity interview trend',
        summary:
          'More and more stars are talking about the shows and films they return to when they need to feel grounded. It is a reminder that comfort content is self-care too. What is your forever rewatch?',
      },
      {
        slug: 'behind-the-scenes-documentaries',
        title: 'Behind-the-scenes documentaries are having a moment',
        summary:
          'We are getting closer to the people behind the performances: the rehearsals, the quiet moments, the real conversations. It makes the final work feel richer. Add one to your watchlist for a slow evening.',
      },
      {
        slug: 'comeback-era-begin-again',
        title: 'The comeback era is reminding us to begin again',
        summary:
          'Artists and actors are returning to the spotlight with new perspective and a softer kind of confidence. It is a gentle reminder that a pause is not the end of the story. What would you try again if you gave yourself permission?',
      },
      {
        slug: 'celebrity-wellness-more-honest',
        title: 'Celebrity wellness routines are getting more honest',
        summary:
          'The newest conversations are less about perfection and more about sleep, boundaries and small habits that actually last. It is refreshing to see the unglamorous parts of feeling well. Take what helps and leave the rest.',
      },
    ],
  },
  {
    category: 'MUSIC',
    image: unsplash('photo-1493225457124-a3eb161ffa5f'),
    images: [
      unsplash('photo-1493225457124-a3eb161ffa5f'),
      unsplash('photo-1511671782779-c97d3d27a1d4'),
      unsplash('photo-1470225620780-dba8ba36b745'),
      unsplash('photo-1506157786151-b8491531f063'),
      unsplash('photo-1516280440614-37939bbacd81'),
    ],
    items: [
      {
        slug: 'love-song-comeback',
        title: 'The love song is having a comeback',
        summary:
          'After a long stretch of club-ready singles, slow, honest love songs are filling playlists again. There is something comforting about a song that says the tender thing plainly. Make a little evening playlist and see how it feels.',
      },
      {
        slug: 'afrobeats-global-conversation',
        title: 'Afrobeats is still leading the global conversation',
        summary:
          'The sound keeps travelling, blending with pop, R&B and dance in ways that feel fresh. It is a reminder that the music coming out of West Africa has always been a global language. Add a new artist to your rotation this week.',
      },
      {
        slug: 'live-albums-capture-room',
        title: 'Live albums are capturing the room again',
        summary:
          'There is a new appetite for recordings that keep the crowd, the mistakes and the atmosphere in the mix. It feels closer to being there than a polished studio version ever could. Headphones and a quiet hour are all you need.',
      },
      {
        slug: 'women-headlining-festivals',
        title: 'Women are headlining the festival season',
        summary:
          'The top of the bill is looking different, and the crowds are showing up for it. These sets are becoming the moments people talk about for years. If you are planning a festival, build your day around the women you want to see.',
      },
      {
        slug: 'vinyl-revival-slow-down',
        title: 'The vinyl revival is about slowing down',
        summary:
          'Putting on a record asks you to be present for a whole side at a time. The ritual is part of the appeal, not a rejection of streaming. Choose one album you love and listen without skipping.',
      },
    ],
  },
  {
    category: 'FOOD',
    image: unsplash('photo-1504674900247-0877df9cc836'),
    images: [
      unsplash('photo-1504674900247-0877df9cc836'),
      unsplash('photo-1546069901-ba9599a7e63c'),
      unsplash('photo-1512621776951-a57141f2eefd'),
      unsplash('photo-1490645935967-10de6ba17061'),
      unsplash('photo-1467003909585-2f8a72700288'),
    ],
    items: [
      {
        slug: 'one-pan-dinners-weeknight',
        title: 'One-pan dinners are the weeknight reset',
        summary:
          'Protein, vegetables and a good sauce in one tray means less washing up and more time to rest. The trend is less about a strict recipe and more about building a balanced plate with what you have. Start with a favourite seasoning and go from there.',
      },
      {
        slug: 'high-protein-breakfasts-soft-easy',
        title: 'High-protein breakfasts are getting softer and easier',
        summary:
          'Eggs, Greek yoghurt, beans or a simple smoothie are being treated as a gentle way to start the day steady. The goal is feeling full, not hitting a number. Add one protein source to your usual breakfast and notice the difference.',
      },
      {
        slug: 'nigerian-comfort-food-remixed',
        title: 'Nigerian comfort food is being remixed in lighter ways',
        summary:
          'Familiar flavours are showing up in bowls, wraps and one-pot versions that fit a busy week. The soul of the dish stays, even when the method changes. Cook the version that makes you feel good and keeps the tradition close.',
      },
      {
        slug: 'cold-foam-at-home',
        title: 'Cold foam at home is the little luxury everyone is making',
        summary:
          'A splash of milk, a little sweetness and a quick whisk turns an ordinary coffee into a treat. It is cheaper than the queue and easy to make your own. Try it with cinnamon or vanilla on a slow morning.',
      },
      {
        slug: 'chia-pudding-make-ahead',
        title: 'Chia pudding is the make-ahead breakfast that still works',
        summary:
          'A jar of chia, milk and fruit in the fridge means tomorrow morning is already handled. It is gentle, filling and easy to adapt to what you like. Make three at once and give yourself a softer start to the week.',
      },
    ],
  },
];
