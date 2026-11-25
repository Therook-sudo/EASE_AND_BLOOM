/**
 * Explore stories written by the Ease & Bloom team for days when the automatic
 * writer is not switched on (no ANTHROPIC_API_KEY yet).
 *
 * Every fact comes from the outlets named in `sources`; the wording is our own.
 * The API adds any story that is missing on start, with a credited, openly
 * licensed photo, so the stories appear as soon as this code is deployed.
 * No em dashes, no flags, no links.
 */
export interface EditorialStory {
  slug: string;
  category: string;
  title: string;
  story: string;
  question: string;
  sources: string[];
  /** Search used to find an openly licensed photo */
  imageQuery: string;
}

export const EDITORIAL_BATCH: EditorialStory[] = [
  // ---------------------------------------------------------------- NEWS
  {
    slug: 'pete-edochie-dies-at-79',
    category: 'NEWS',
    title: 'Goodbye to Okonkwo: Pete Edochie Has Died at 79',
    story:
      'Nollywood has lost one of its biggest voices. Pete Edochie, the actor many of us first met as Okonkwo in the 1987 TV adaptation of Things Fall Apart, has died at the age of 79. Enugu State Governor Peter Mbah called him "a titan, legend, and icon" and described his passing as a personal loss to the state. Although he hailed from Nteje in Anambra State, he always spoke about his lifelong ties to Enugu, which he often called his birthplace. For many of us, his voice was the sound of Sunday afternoons with family, that deep, steady tone that made every line feel like wisdom. Legends like him remind us that the work we do with our whole hearts can outlive us. Tonight might be a good night to watch one of his films and tell the younger ones who he was.',
    question: 'Bloomer, which Pete Edochie role will you always remember, and who did you watch it with?',
    sources: ['BBC News', 'Premium Times'],
    imageQuery: 'Pete Edochie',
  },
  {
    slug: 'senegal-reinstated-afcon-2025-champions',
    category: 'NEWS',
    title: 'Senegal Gets Its AFCON Crown Back',
    story:
      'The longest final in African football finally has an ending. On Tuesday, November 24, the Court of Arbitration for Sport ruled that Senegal are the champions of the 2025 Africa Cup of Nations, overturning a CAF Appeal Board decision that had stripped them of the title and handed Morocco a 3 to 0 win. Senegal captain Sadio Mané released a statement full of joy soon after the ruling. Morocco captain Achraf Hakimi had said earlier that Senegal should not have left the pitch the way they did during the final, so not everyone is celebrating. Whatever side you are on, there is something moving about a team waiting months to hear if the thing they fought for still belongs to them. Some wins arrive late, and they still count.',
    question: 'Be honest, Bloomer: have you ever had to wait a long time for something you knew you had earned?',
    sources: ['notJustOk'],
    imageQuery: 'Sadio Mane Senegal',
  },
  {
    slug: 'sam-mbakwe-airport-reopens',
    category: 'NEWS',
    title: 'Owerri Airport Is Open Again, but Only by Day',
    story:
      'If you have been waiting to fly into Owerri, here is good news. Sam Mbakwe Airport has reopened after five weeks of runway rehabilitation. There is a catch, though. The Federal Airports Authority of Nigeria says flights will run in daylight only for now, under Visual Flight Rules, until the new runway lighting is installed and checked. With December travel around the corner, many families in the South East will be planning trips home, so this matters. If you are booking, choose morning or early afternoon flights, keep some room in your plans in case of delays, and confirm your flight time with the airline before you leave the house. Getting home for the holidays should feel like rest, not stress.',
    question: 'Bloomer, are you travelling home this December, or staying put and resting?',
    sources: ['Premium Times'],
    imageQuery: 'Sam Mbakwe Airport',
  },
  {
    slug: 'dunamis-overhead-bridge-abuja',
    category: 'NEWS',
    title: 'A New Bridge in Abuja Has Traders Smiling',
    story:
      'Crossing that busy road by Dunamis church may finally get safer. A new overhead bridge there has residents and traders excited, Premium Times reports. Some told the paper that the bridge will put an end to the endless accidents and deaths on that stretch of road, and that it should also boost business and make daily life more enjoyable. It is a reminder of how much a simple, safe way to cross the road can change things, especially for the women who walk with children, carry goods to market, or cross there every day on the way to work. Safety is not a luxury; it is what lets a community breathe. If you live or work nearby, take the bridge, even when the road looks clear.',
    question: 'Bloomer, what is one small change in your area that would make your daily life feel safer?',
    sources: ['Premium Times'],
    imageQuery: 'pedestrian bridge Abuja',
  },
  {
    slug: 'nigeria-first-national-care-policy',
    category: 'NEWS',
    title: 'Care Work Is Finally Being Counted in Nigeria',
    story:
      'This one is for every woman who has ever been told that looking after children and family is "not real work". The Federal Executive Council has approved Nigeria\'s first National Care Policy and Implementation Plan for 2026 to 2030. According to Caring Africa, the policy sets national standards for childcare, defines care work in Nigerian law for the first time, and classifies care as a formal sector of the economy. That is a big shift. Care work has always held our homes and communities together, and most of it has been done by women, often unpaid and unseen. A policy on paper is only the beginning, so keep an eye on how it is rolled out where you live.',
    question: 'So tell us, Bloomer, who was the person whose care held your home together growing up?',
    sources: ['Nigeria Health Watch'],
    imageQuery: 'mother and child Nigeria',
  },

  // ---------------------------------------------------------------- ENTERTAINMENT
  {
    slug: '2baba-oldest-young-man-album',
    category: 'ENTERTAINMENT',
    title: '2Baba Is Back With "Oldest Young Man"',
    story:
      'Clear your Friday playlist. 2Baba has revealed the tracklist for his new album, Oldest Young Man, which arrives on Friday, November 27. The 15-track project brings in a mix of Nigerian artistes, including Kunmie, Fave, Mavo, Jumabee and Magnito. The title alone made us smile. After decades of music that soundtracked our school days, weddings and long drives, 2Baba is still here, still creating, and still young at heart. There is something comforting about an artist who grew up with us and is now making room for younger voices on his album. It feels like a big brother handing over the mic without leaving the stage. Plan a calm evening this weekend, play it from start to finish, and see which song finds you.',
    question: 'Be honest, Bloomer: which 2Baba song takes you straight back to a special moment in your life?',
    sources: ['notJustOk'],
    imageQuery: '2face Idibia',
  },
  {
    slug: 'noomi-rapace-boom-films',
    category: 'ENTERTAINMENT',
    title: 'Noomi Rapace Starts a Film Company for Women\'s Stories',
    story:
      'More women\'s stories are on the way. Noomi Rapace, the actor many of us first noticed for her fierce performances, has launched Boom Films, a film and TV production company dedicated to female-driven projects. She co-founded it with her longtime manager and production partner Stella Härnström, and the company will be based in London and Stockholm, backed by Lumina Media. What we love here is the partnership. Two women who have worked together for years have decided to build something of their own instead of waiting to be chosen. That is a lesson for all of us: sometimes the seat at the table is the one you build yourself. If there is an idea you and a trusted friend keep talking about, maybe this is your sign to write the first page.',
    question: 'So tell us, Bloomer, if you could see one woman\'s story on screen, whose story would it be?',
    sources: ['Variety'],
    imageQuery: 'Noomi Rapace',
  },
  {
    slug: 'john-travolta-thanks-his-audience',
    category: 'ENTERTAINMENT',
    title: 'John Travolta Gave His Award to the People Who Watched Him',
    story:
      'This one is sweet. At the Torino Film Festival, John Travolta received a lifetime achievement award, and instead of keeping the moment for himself, he dedicated it to his audience. With his voice trembling, he thanked the people watching for giving him "the most beautiful career" and told them they had allowed him to fly. After 50 years in the business, he chose gratitude. It made us think about the people who have quietly cheered us on: the friend who shared our first post, the aunty who bought from our small business, the sister who reads every long message. Success rarely belongs to one person. Before the week ends, send a short thank-you to someone who believed in you early.',
    question: 'Bloomer, who is the first person you would thank if you won an award for your life so far?',
    sources: ['Variety'],
    imageQuery: 'John Travolta',
  },
  {
    slug: 'hanuman-ansh-flop-to-hit',
    category: 'ENTERTAINMENT',
    title: 'Called a Flop in Week One, Now a $48 Million Hit',
    story:
      'Never judge your story by its first week. Hanuman Ansh, a spiritual drama from India, was made for about $180,000 and was declared a flop within its first week in cinemas. Today it has made about $48 million, according to its director, Vishal Chaturvedi, who shared the story at WAVES Film Bazaar, held alongside the International Film Festival of India in Goa. That is a huge turnaround for a small film people had already written off. We think about this whenever a new business, a fitness plan or a fresh start feels slow. Early numbers are not the final numbers. Keep showing up, keep telling people about what you have made, and give it time to find its people.',
    question: 'Be honest, Bloomer: what is one thing you almost gave up on that turned out better than you expected?',
    sources: ['Variety'],
    imageQuery: 'cinema audience India',
  },
  {
    slug: 'guardiola-ronaldo-portugal-farewell',
    category: 'ENTERTAINMENT',
    title: 'Pep Guardiola Wants Ronaldo to Leave on His Own Terms',
    story:
      'Even rivals know a legend when they see one. Manchester City manager Pep Guardiola has called on the Portuguese Football Federation to give Cristiano Ronaldo a dignified farewell, saying the forward deserves to end his international career on his own terms. Guardiola said Ronaldo\'s huge contributions to Portuguese football should not be overshadowed by disagreements involving a few people. Whether you love football or just hear it from the living room every weekend, there is something tender about this. Everyone deserves to close a chapter with respect, whether it is a career, a job or a friendship. Goodbyes matter. If a chapter in your life is ending soon, plan how you want to leave it, and leave it well.',
    question: 'So tell us, Bloomer, what does a good goodbye look like to you?',
    sources: ['notJustOk'],
    imageQuery: 'Cristiano Ronaldo Portugal',
  },

  // ---------------------------------------------------------------- SKINCARE
  {
    slug: 'ipledge-accutane-rules-relaxed',
    category: 'SKINCARE',
    title: 'Getting Acne Treatment Just Got a Little Easier in the US',
    story:
      'If you have ever been on Accutane, you know the routine of tests and paperwork. Allure reports that major updates have been made to iPledge, the screening programme in the United States that every patient prescribed isotretinoin must go through, and the pregnancy test requirements have been relaxed. Isotretinoin is a strong acne medicine, and it is not safe to take during pregnancy, which is why the checks exist in the first place. Whatever country you live in, the lesson is the same: strong treatments need a doctor in the loop. Please do not buy acne pills from a market stall or an online seller. If stubborn acne is getting you down, book a dermatologist and ask about your options.',
    question: 'Bloomer, what is the one skin struggle you wish someone had explained to you earlier?',
    sources: ['Allure'],
    imageQuery: 'skin cream jar',
  },
  {
    slug: 'la-roche-posay-living-lab-lagos',
    category: 'SKINCARE',
    title: 'La Roche-Posay Brought Its Skin Lab to Lagos',
    story:
      'Skin science came to Victoria Island this month. La Roche-Posay held its first Living Lab experience in Nigeria from November 4 to 6 at Oasis by The Five Palm, welcoming more than 500 guests over a three-day programme, BellaNaija reports. The idea comes from the original Living Lab in Paris and brings the brand\'s research closer to the people who use its products. We love seeing global skincare brands take Nigerian skin seriously enough to show up in person. Our skin deals with heat, humidity and dark spots that do not always get attention in research. Next time you shop, read the label, check that the product is made for your concerns, and do not skip sunscreen.',
    question: 'Be honest, Bloomer: what is the one skincare product you would never travel without?',
    sources: ['BellaNaija Beauty'],
    imageQuery: 'La Roche-Posay',
  },
  {
    slug: 'each-and-every-citrus-body-wash',
    category: 'SKINCARE',
    title: 'The Body Wash That Smells Like a Fresh Start',
    story:
      'Skincare does not stop at your face. Allure\'s editors have been testing Each & Every\'s natural fragrance body wash, which pairs a citrus-inspired scent with gentle cleansers to leave skin smelling fresh and feeling soft. We are here for anything that turns a regular shower into a small moment of care. After a long day, a warm bath with a scent you love can tell your body that it is time to slow down. If your skin feels dry or tight after bathing, your soap may be too harsh. Look for gentle cleansers, keep showers warm rather than hot, and put on body cream while your skin is still a little damp.',
    question: 'So tell us, Bloomer, what is your favourite shower scent, and what does it remind you of?',
    sources: ['Allure'],
    imageQuery: 'body wash shower',
  },
  {
    slug: 'k-beauty-black-friday-deals',
    category: 'SKINCARE',
    title: 'Glass Skin on Sale: K-Beauty Black Friday Is Here',
    story:
      'If you have been eyeing that Korean serum for months, this might be your week. Elle has rounded up Black Friday deals on K-beauty, with editor-tested picks for glowing, glass-like winter skin, and Cosmopolitan says early sales already include LED masks and viral skincare. It is tempting to fill the cart, but your skin does not need ten new products. Make a short list before you shop: one cleanser, one moisturiser, one sunscreen, and maybe one treatment for your main concern. Check that you are buying from an official store, because fake skincare is everywhere during big sales. A deal is only a deal if you actually needed it.',
    question: 'Bloomer, what is one skincare product you have been waiting to buy on sale?',
    sources: ['Elle', 'Cosmopolitan'],
    imageQuery: 'Korean skincare products',
  },
  {
    slug: 'best-gua-sha-tools',
    category: 'SKINCARE',
    title: 'Five Minutes of Gua Sha Might Be the Calm You Need',
    story:
      'Gua sha is still everywhere, and Vogue has picked the best tools for it, from brands like Lanshin and Osea. These smooth stones are used to massage the face, and Vogue says they can help contour the skin, boost circulation and support lymphatic drainage for a glowing look. Honestly, our favourite part is the slowness. Five minutes of gently moving a cool stone over your face, with a little oil, is a quiet break from your phone and your to-do list. Always use it on clean skin with a facial oil or serum, keep the pressure gentle, and wash the tool after every use. Think of it as self-care first and sculpting second.',
    question: 'Be honest, Bloomer: do you have a gua sha sitting in your drawer that you keep forgetting to use?',
    sources: ['Vogue'],
    imageQuery: 'gua sha',
  },

  // ---------------------------------------------------------------- BEAUTY
  {
    slug: 'new-rules-of-complexion-makeup',
    category: 'BEAUTY',
    title: 'Your Skin, but Better: The New Rules of Foundation',
    story:
      'The days of searching three stores for a foundation shade that matches you may finally be ending. Vogue\'s Beauty Board says complexion makeup has entered a new era: from skin tints to full-coverage foundations, expect better shade ranges, lightweight textures and finishes that look like your own skin, only better. For so many of us, finding the right match has been a struggle for years. More shades mean more women can walk into a store and feel seen. Before you buy, test the shade on your jawline, not your hand, and check it in daylight. Your skin has its own beauty; makeup should simply help it shine.',
    question: 'So tell us, Bloomer, are you a full-coverage girl or a skin-tint girl?',
    sources: ['Vogue'],
    imageQuery: 'foundation makeup shades',
  },
  {
    slug: 'elf-black-friday-deals',
    category: 'BEAUTY',
    title: 'e.l.f. Black Friday Deals Have Arrived',
    story:
      'Your favourite budget beauty brand is having its moment. Glamour has rounded up e.l.f. Beauty\'s Black Friday deals and gifts with purchase, from primers to mascaras to holiday kits, while Harper\'s Bazaar says early beauty sales elsewhere go up to 50 percent off brands like Dyson and Prada Beauty. Sales are fun, but they can also empty an account faster than you planned. Before you add to cart, check your makeup bag. Do you really need a fourth mascara, or do you need to replace the one that is past its best? Old mascara can irritate your eyes, so this is a good time to clear out and buy only what you will use.',
    question: 'Be honest, Bloomer: what is the one makeup product you always end up buying again?',
    sources: ['Glamour', "Harper's Bazaar"],
    imageQuery: 'makeup products',
  },
  {
    slug: 'miss-universe-2026-african-queens',
    category: 'BEAUTY',
    title: '17 African Queens Are Taking the Miss Universe Stage',
    story:
      'The continent is showing up. Seventeen African women are competing at the 75th Miss Universe finale in San Juan, Puerto Rico, BellaNaija reports, including Jessi Kalambayi from DR Congo, Charene Labuschagne from Namibia and Dabilo Moses from Botswana. Representing Nigeria is Danielle Adewusi, who arrived with a national costume she designed herself, inspired by the royalty of the Benin Kingdom. Seeing so many African women on one global stage, each with her own look and her own story, is a beautiful reminder that there is no single kind of beauty. Whether you watch pageants or not, cheer for a sister this week. Confidence is contagious.',
    question: 'So tell us, Bloomer, if you walked a world stage, what would your national costume look like?',
    sources: ['BellaNaija Beauty'],
    imageQuery: 'Miss Universe',
  },
  {
    slug: 'brittany-snow-press-tour-glow',
    category: 'BEAUTY',
    title: 'The Secret Behind That Press-Tour Glow',
    story:
      'Ever wondered how celebrities look so fresh on a busy press tour? Brittany Snow told Elle that she is embracing a more intentional beauty routine, with help from RéVive Skincare. The word that stayed with us is "intentional". It is not about doing more; it is about doing the right things on purpose. When your week is packed, a full face of makeup can feel like a chore. A simple routine you actually enjoy, like a good moisturiser, a little concealer, some lip colour and plenty of water, often looks better than ten rushed steps. Glow starts with rest, too, so protect your sleep this week.',
    question: 'Bloomer, what is the one beauty step you never skip, even on your busiest days?',
    sources: ['Elle'],
    imageQuery: 'natural makeup look',
  },
  {
    slug: 'gift-ideas-they-would-never-buy',
    category: 'BEAUTY',
    title: 'The Best Gifts Are the Little Luxuries',
    story:
      'Gift season is coming, and Glamour has a smart rule for it: give the things people would never buy for themselves. Think designer hand soap, a fancy hair brush or a beautiful marble wine chiller. We love this, because the women in our lives often buy everything for everyone else and nothing nice for themselves. A lovely hand cream for your mum, a silk scrunchie for your sister or a scented candle for the friend who works too hard can say "I see you" in a way money alone cannot. You do not have to spend a lot. Write a short note to go with it, because the words are often the part she keeps.',
    question: 'Be honest, Bloomer: what small luxury would you love to receive but would never buy for yourself?',
    sources: ['Glamour'],
    imageQuery: 'gift wrapping',
  },

  // ---------------------------------------------------------------- HAIR & WIGS
  {
    slug: 'temi-nkem-braided-updo',
    category: 'HAIR_WIGS',
    title: 'Temi Nkem\'s Braided Crown Is Your Next Salon Inspo',
    story:
      'If your next braid appointment is coming up, take notes. Big Brother Naija 2026 winner Temi Nkem wore her thick braids in a high, sculptural updo, with oversized loops arranged into a crown, BellaNaija reports. She paired it with a matte-gold leather corset and a black velvet skirt, and the whole look felt regal. It is a great idea if you are tired of the usual ponytail or bun and want your braids to do something new. Before you sit down for hours, show your stylist a photo, ask for the braids to be fairly light so the updo does not pull, and tell her if anything feels too tight. Your edges will thank you.',
    question: 'So tell us, Bloomer, what is your go-to style when you want to feel like a queen?',
    sources: ['BellaNaija Beauty'],
    imageQuery: 'box braids',
  },
  {
    slug: 'hair-routine-eczema-darker-skin',
    category: 'HAIR_WIGS',
    title: 'Could Your Edge Control Be Irritating Your Skin?',
    story:
      'This one might explain that itchy hairline. Dermatologists told Allure that some common styling habits can irritate darker skin and worsen eczema, from edge control to synthetic braids. Many of us have felt that sting around the hairline after laying our edges or the itch that comes with a fresh install, and we just pushed through. It is worth listening to your skin. If you notice redness, flaking or bumps around your hairline, neck or ears, take a break from heavy gels, rinse synthetic braiding hair before installing, and give your scalp some days off between styles. If it does not settle, see a dermatologist.',
    question: 'Be honest, Bloomer: have you ever kept a hairstyle in even though it was itching you?',
    sources: ['Allure'],
    imageQuery: 'African woman natural hair',
  },
  {
    slug: 'strength-train-your-hair',
    category: 'HAIR_WIGS',
    title: 'Can Products Really Make Weak Hair Stronger?',
    story:
      'Hair products promising to "strengthen" weak strands are everywhere, and Women\'s Health asked dermatologists and beauty scientists whether they actually work. Their advice is to know what to look for in the haircare aisle instead of buying whatever has the boldest label. Before spending money, think about what is causing the breakage in the first place. Tight styles, too much heat, harsh relaxers and skipping deep conditioning all take a toll. Gentle habits, like satin at night, regular trims and moisture, protect your hair better than any single bottle. If your hair is suddenly shedding a lot, see a doctor, because it can be a sign that something else is going on.',
    question: 'So tell us, Bloomer, what is one habit that changed your hair for the better?',
    sources: ["Women's Health"],
    imageQuery: 'hair care products',
  },
  {
    slug: 'black-friday-hair-tools',
    category: 'HAIR_WIGS',
    title: 'Black Friday Is the Time to Upgrade Your Hair Dryer',
    story:
      'If your blow dryer sounds like a generator, help may be on the way. Harper\'s Bazaar says early Black Friday beauty deals go up to 50 percent off on brands like Dyson, and Cosmopolitan has spotted hair dryers among the best sales right now. A good dryer can cut drying time and reduce heat damage, which matters a lot for natural hair and wigs alike. Before you buy, check that the dryer has heat settings you can control and a comb attachment if you stretch your natural hair. Always use a heat protectant, keep the dryer moving, and give your hair heat-free days in between.',
    question: 'Bloomer, are you team blow-dry or team air-dry?',
    sources: ["Harper's Bazaar", 'Cosmopolitan'],
    imageQuery: 'hair dryer',
  },
  {
    slug: 'hunger-games-hair-transformations',
    category: 'HAIR_WIGS',
    title: 'The Hair Magic Behind the New Hunger Games Film',
    story:
      'Hair and makeup can tell a whole story before anyone speaks. For Hunger Games: Sunrise on the Reaping, the film\'s hair and makeup designer broke down for Allure how they created transformations, both extreme and subtle, that connect the new cast to beloved characters from the original series. We love when the people behind the chair get their flowers. A good stylist can make you feel like a new person or like the truest version of yourself, and that is real artistry. Next time you leave the salon feeling amazing, say thank you, leave a kind review and tell your friends.',
    question: 'Be honest, Bloomer: who is the hairstylist you would trust with your hair any day?',
    sources: ['Allure'],
    imageQuery: 'hairstylist salon',
  },

  // ---------------------------------------------------------------- FASHION & BAGS
  {
    slug: 'danielle-adewusi-benin-national-costume',
    category: 'FASHION',
    title: 'Danielle Adewusi Took Benin Royalty to Miss Universe',
    story:
      'A little Benin royalty has landed in Puerto Rico. Miss Universe Nigeria 2026, Danielle Adewusi, walked the National Costume runway at the 75th Miss Universe in San Juan in Daughter of the Coral Throne, an Edo-inspired look she designed herself, BellaNaija reports. The costume features a sweeping circular halo backpiece and a floor-length beaded train. What makes this special is that she designed it herself. She did not just wear the culture; she told its story with her own hands. If you have a creative idea rooted in where you come from, do not wait for permission to make it. Your heritage is a beautiful place to start.',
    question: 'So tell us, Bloomer, what part of your culture would you proudly wear on a world stage?',
    sources: ['BellaNaija Style'],
    imageQuery: 'coral beads Benin',
  },
  {
    slug: 'mitchel-ukachukwu-expecting-first-child',
    category: 'FASHION',
    title: 'Baby News in Royal Blue for Mitchel Ukachukwu',
    story:
      'Congratulations are in order. Mitchel Ukachukwu, the former Most Beautiful Girl in Nigeria and Miss Universe Nigeria titleholder, is expecting her first child, BellaNaija reports. She shared the news in a strapless, pleated royal blue gown with a neck scarf, and the photos are glowing. We love a maternity shoot that feels like a celebration. Pregnancy can be beautiful and hard at the same time, and every woman deserves to feel gorgeous in her changing body. If you are expecting, choose fabrics that breathe and stretch with you, and do not let anyone rush you back into the old you. This version of you is worth celebrating.',
    question: 'Bloomer, what colour would you wear for your own big announcement?',
    sources: ['BellaNaija Style'],
    imageQuery: 'pregnant woman',
  },
  {
    slug: 'mercy-aigbe-green-lace-asoebi',
    category: 'FASHION',
    title: 'Green Asoebi? Do It Like Mercy Aigbe',
    story:
      'If a green dress code just landed for your next wedding, Mercy Aigbe has your blueprint. The Nollywood star and filmmaker wore an olive and sage green lace asoebi with structured tailoring, playing with different shades of one colour, BellaNaija reports. The trick is keeping the look fresh instead of heavy. Green can be tricky, but mixing two tones of it makes the outfit feel modern and intentional. Talk to your tailor about structure in the bodice, keep accessories simple so the lace can shine, and pick a lip colour that warms up your face. Asoebi should make you feel like you, only dressed up.',
    question: 'Be honest, Bloomer: what is the most difficult asoebi colour you have ever had to style?',
    sources: ['BellaNaija Style'],
    imageQuery: 'Nigerian lace fabric',
  },
  {
    slug: 'diana-eneje-pascal-godwin-introduction',
    category: 'FASHION',
    title: 'Royal Blue Romance: Diana and Pascal\'s Introduction',
    story:
      'The wedding countdown has started for Diana Eneje and Pascal Godwin. Three months after Pascal proposed in Cape Town, surrounded by mountains and vineyards, in August 2026, the Nigerian fashion influencer and entrepreneur and her Lagos-based businessman fiancé celebrated their introduction, BellaNaija reports. Diana wore Dova Bridals, Pascal wore Rogue, and the couple matched in royal blue, styled by Emmanuel Goodnews Icon. An introduction is where two families start becoming one, and it is lovely to see a couple make it feel this special. If you are planning yours, choose one colour you both love and let the families fill in the rest.',
    question: 'So tell us, Bloomer, what colour would you and your partner match in?',
    sources: ['BellaNaija Style'],
    imageQuery: 'Nigerian traditional wedding',
  },
  {
    slug: 'julianne-hough-dwts-fashion-era',
    category: 'FASHION',
    title: 'Julianne Hough Has Entered Her Leading Lady Era',
    story:
      'Sometimes a new chapter starts with your wardrobe. Glamour reports that stylist Brad Goreski helped Dancing with the Stars co-host Julianne Hough move beyond safe neutrals into bolder pieces, including Haider Ackermann and archival Cavalli, looks that usher in what they call her "leading lady era". People noticed, and she knows it. We love the idea of a leading lady era, because so many of us dress to blend in. You do not need designer pieces to step into yours. Start with one bold thing, a colour you usually avoid or a statement bag, and wear it on an ordinary day.',
    question: 'Be honest, Bloomer: what is the one bold piece you own but are still too shy to wear?',
    sources: ['Glamour'],
    imageQuery: 'red carpet fashion',
  },

  // ---------------------------------------------------------------- FOOD & RECIPES
  {
    slug: 'kano-mothers-tom-brown-malnutrition',
    category: 'FOOD',
    title: 'In Kano, Mothers Are Fighting Malnutrition With Tom Brown',
    story:
      'Some of the strongest work in our communities happens in a pot. Women in Kano communities are fighting severe malnutrition in their children one batch of Tom Brown at a time, Nigeria Health Watch reports. Tom Brown is the nourishing blend of grains and legumes many of us grew up eating as pap. The report follows families like Hauwa Ado, whose two-year-old daughter Maryam fell very ill in 2025. Stories like this remind us how much power sits in a mother\'s kitchen when she has the right knowledge. If you have little ones, a home-made Tom Brown with grains, beans and groundnuts is an affordable way to add protein, and a clinic visit is always worth it when a child seems unwell.',
    question: 'So tell us, Bloomer, what was the comfort food your mum made when you were sick?',
    sources: ['Nigeria Health Watch'],
    imageQuery: 'porridge grains',
  },
  {
    slug: 'suqaar-digaag-chicken-saute',
    category: 'FOOD',
    title: 'Suqaar Digaag: A Juicy Somali Chicken Dinner',
    story:
      'Bored of the same chicken every week? Bon Appétit has a recipe for suqaar digaag, a Somali chicken and vegetable sauté. The chicken is cooked covered so it stays juicy and moist, and it is seasoned with xawaash, a warm Somali spice blend, plus bright peppers. We love how close this feels to the pepper-rich cooking many of us already know. If you cannot find xawaash, a mix of cumin, coriander, black pepper and a little cinnamon will point you in the right direction. Cut the chicken into small pieces so it cooks fast, and serve it with rice, flatbread or even a side of plantain.',
    question: 'Bloomer, what is the one spice you cannot cook without?',
    sources: ['Bon Appétit'],
    imageQuery: 'chicken stir fry peppers',
  },
  {
    slug: 'sheet-pan-chicken-caesar-salad',
    category: 'FOOD',
    title: 'One Tray, One Dinner: Sheet-Pan Chicken Caesar',
    story:
      'This one is for the tired days. Bon Appétit has a sheet-pan chicken Caesar salad that uses roasted chicken thighs and makes the whole salad on the same tray. Fewer dishes, less standing at the stove, and dinner still feels special. We love meals like this, because looking after yourself should not always mean an hour in the kitchen. Chicken thighs stay juicier than breast, so they are forgiving if you get distracted. Roast them with a little oil and seasoning, then add your greens and dressing once the tray has cooled slightly. Make extra and pack it for lunch tomorrow.',
    question: 'Be honest, Bloomer: what is your go-to meal when you are too tired to cook?',
    sources: ['Bon Appétit'],
    imageQuery: 'caesar salad',
  },
  {
    slug: 'charred-cabbage-yogurt-hot-sauce',
    category: 'FOOD',
    title: 'Cabbage, but Make It the Main Event',
    story:
      'If you think cabbage is boring, Bon Appétit wants to change your mind. Their charred cabbage with yogurt and hot sauce is cooked hard until it turns smoky and almost meaty, so it becomes the star of the plate. Cabbage is one of the most affordable vegetables in our markets, and most of us only ever meet it in coleslaw or stir-fry. Charring it in a very hot pan, cut-side down, brings out a sweetness you might not expect. Add a spoon of plain yogurt and some of your favourite pepper sauce, and you have a side dish that might steal attention from the meat.',
    question: 'So tell us, Bloomer, what vegetable did you hate as a child but love now?',
    sources: ['Bon Appétit'],
    imageQuery: 'charred cabbage',
  },
  {
    slug: 'turkey-kale-grana-padano-rotolo',
    category: 'FOOD',
    title: 'Got Leftover Turkey or Chicken? Make This',
    story:
      'The festive season means leftovers, and BBC Good Food has a comforting answer. Their turkey, kale and Grana Padano rotolo uses leftover turkey, or cooked chicken if you prefer, rolled into pasta, with Grana Padano cheese in the filling and grated on top for a golden finish. We love any recipe that saves money and stops good food from going to waste. If you cannot find kale, spinach or ugu will work well, and any hard, salty cheese can stand in. Leftovers are not second best; they are a head start on tomorrow\'s dinner.',
    question: 'Bloomer, what is the best thing you have ever made from leftovers?',
    sources: ['BBC Good Food'],
    imageQuery: 'baked pasta dish',
  },

  // ---------------------------------------------------------------- HEALTH
  {
    slug: 'nigeria-antimicrobial-resistance',
    category: 'HEALTH',
    title: 'Why You Should Finish Your Antibiotics',
    story:
      'This is the health story we all need to hear. Nigeria ranks 20th in the world for deaths linked to antimicrobial resistance, and in 2021 more than 50,000 deaths were directly attributed to bacterial drug resistance, Nigeria Health Watch reports. Antimicrobial resistance happens when germs stop responding to the medicines meant to kill them. A big part of the problem is how we use antibiotics: buying them without a prescription, stopping halfway when we feel better, or sharing them with family. Please only take antibiotics a health worker has prescribed for you, finish the full course, and never save leftovers for "next time".',
    question: 'Be honest, Bloomer: have you ever stopped taking your medicine as soon as you felt better?',
    sources: ['Nigeria Health Watch'],
    imageQuery: 'antibiotics pills',
  },
  {
    slug: 'lagos-private-health-insurance',
    category: 'HEALTH',
    title: 'Can Health Insurance Ease the Hospital Bill Worry?',
    story:
      'For many Nigerians, going to the hospital is as much a money decision as a health one. Nigeria Health Watch looked at how Lagos is trying to change that by using private insurance to help finance public healthcare, so fewer people have to pay everything at the point of care. One unexpected diagnosis or a long treatment can put serious pressure on a household, and women often carry the stress of finding the money for family care. It is worth asking your employer if they offer health insurance, or checking what your state scheme covers. Paying a little regularly can protect you from paying a lot at once.',
    question: 'So tell us, Bloomer, do you have health insurance, or is it on your to-do list?',
    sources: ['Nigeria Health Watch'],
    imageQuery: 'hospital Lagos',
  },
  {
    slug: 'five-ways-brain-health',
    category: 'HEALTH',
    title: 'Five Ways to Look After Your Brain',
    story:
      'We talk about skin, hair and weight all the time, but what about our brains? Women\'s Health has shared five ways to take care of your cognitive health, from understanding your risk factors to building brain-healthy routines. The message is to be proactive instead of waiting until something feels wrong. Good sleep, regular movement, managing blood pressure, staying social and keeping your mind busy with something new all help. Even small things count, like a daily walk, a book you look forward to or a phone call with a friend. Your brain carries you through every single day, so it deserves some care too.',
    question: 'Bloomer, what is one thing you do that keeps your mind sharp?',
    sources: ["Women's Health"],
    imageQuery: 'woman reading book',
  },
  {
    slug: 'heartbreak-playlist',
    category: 'HEALTH',
    title: 'Healing a Broken Heart Might Start With Your Playlist',
    story:
      'Ever noticed how one song can send you straight back to the person you are trying to forget? Relationship experts told Women\'s Health that your choice of music can either help you move forward faster or replay the pain over and over. That is why the sad songs you play on repeat after a breakup can keep the wound fresh. You do not have to delete everything, but be gentle with yourself. Make a new playlist with songs that make you feel strong, calm or hopeful, and save the old ones for a day when they no longer hurt. Healing is not linear, and that is okay.',
    question: 'Be honest, Bloomer: which song got you through your hardest heartbreak?',
    sources: ["Women's Health"],
    imageQuery: 'headphones music',
  },
  {
    slug: 'dyslexia-at-work',
    category: 'HEALTH',
    title: 'Why Some People Hide Dyslexia at Work',
    story:
      'Many dyslexic people say it affects their confidence at work, and some do not tell potential employers about it, according to a report covered by BBC News. Dyslexia is a learning difference that affects reading and spelling. It has nothing to do with intelligence, yet many people grew up being called lazy or slow. If you or your child struggles with reading, it is worth asking for an assessment instead of carrying shame. Simple tools, like text-to-speech, extra time or a good spell checker, can make a huge difference. Everyone deserves a workplace where they can be honest about how they learn best.',
    question: 'So tell us, Bloomer, what is one strength you have that school never measured?',
    sources: ['BBC News'],
    imageQuery: 'woman working laptop',
  },

  // ---------------------------------------------------------------- MONEY & CAREER
  {
    slug: 'young-nigerians-need-platforms',
    category: 'MONEY',
    title: 'Young Nigerians Have Ideas; They Need Platforms',
    story:
      'Elisabeth Agbiti-Douglas, Director of the Nigeria Youth Futures Fund, says young Nigerians need more platforms that help them turn ideas into actionable plans, BusinessDay reports. We agree. So many of us have a business idea sitting in our notes app, waiting for the right time, the right money or the right person to believe in it. Platforms help, but you can also start small. Write your idea in one sentence, list the first three steps, and tell one person you trust so they can keep you accountable. Look out for youth funds, grants and training programmes, and apply even if you think you are not ready.',
    question: 'Be honest, Bloomer: what is the idea sitting in your notes app right now?',
    sources: ['BusinessDay'],
    imageQuery: 'young woman entrepreneur',
  },
  {
    slug: 'fg-n50bn-seed-fund',
    category: 'MONEY',
    title: 'A ₦50 Billion Fund to Help Farmers Grow',
    story:
      'The Federal Government has proposed a ₦50 billion Catalytic Seed Fund to reduce the risk of investing in agribusiness and ease credit problems in seed production, BusinessDay reports. Seeds may not sound exciting, but good seeds mean better harvests, and better harvests can mean steadier food prices in our markets. Many women farm, process or sell food, often without access to loans. If you are in agribusiness, keep an eye on how this fund is rolled out and who can apply. It helps to keep simple records of your sales and costs now, because lenders will ask for them.',
    question: 'So tell us, Bloomer, would you ever start a farm or food business?',
    sources: ['BusinessDay'],
    imageQuery: 'Nigerian farmer',
  },
  {
    slug: 'bauchi-n16bn-hotel-project',
    category: 'MONEY',
    title: 'Bauchi Is Building a ₦16 Billion Hotel',
    story:
      'Bauchi State has started building a ₦16 billion international hotel, conference centre and serviced apartment complex, and the state government is taking a 15 percent stake in it, BusinessDay reports. Big projects like this can bring jobs, visitors and new business to a city, from cleaning and catering to events and transport. If you live in Bauchi or nearby, think about how you might benefit. Could you supply food, décor or event services? Could you train for hospitality work? When a city grows, the women who are ready often find the first opportunities.',
    question: 'Bloomer, if a big hotel opened in your area, what business would you start around it?',
    sources: ['BusinessDay'],
    imageQuery: 'hotel construction',
  },
  {
    slug: 'uk-energy-bills-rise-26-percent',
    category: 'MONEY',
    title: 'Energy Bills Are Going Up 26% in the UK',
    story:
      'For our sisters in the UK, brace yourselves. Energy bills are set to rise by 26 percent from January after a surge in gas prices, BBC News reports. A household using a typical amount of energy would see its yearly bill go from £1,723 to £2,166 if prices stay at this level. The BBC also spoke to people about how they are coping, including one person who only uses the washing machine on a Sunday. Wherever you live, small habits add up. Switch off appliances at the wall, wash full loads, and check whether your provider offers a fixed deal or support for struggling households.',
    question: 'Be honest, Bloomer: what is your best money-saving trick at home?',
    sources: ['BBC News'],
    imageQuery: 'electricity meter',
  },
  {
    slug: 'tiny-cars-young-drivers-europe',
    category: 'MONEY',
    title: 'Young People Are Choosing Tiny Cars',
    story:
      'Once seen as a car for older people in rural areas, tiny cars are now being embraced by younger drivers across Europe, BBC News reports. The appeal makes sense: they are cheaper to buy, cheaper to run and easier to park. We love the mindset behind it, choosing what fits your life instead of what impresses other people. Whether it is a car, a phone or an apartment, the most expensive option is not always the smartest one. Before your next big purchase, ask yourself what you really need it to do, and let that guide your budget, not the pressure to keep up.',
    question: 'So tell us, Bloomer, what is one thing you bought for the gram that you regret?',
    sources: ['BBC News'],
    imageQuery: 'small city car',
  },
];
