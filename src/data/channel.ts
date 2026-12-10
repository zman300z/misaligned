/**
 * Section 1.5: the Internal Channel, Brightpath's company chat, and the people in it.
 * All fictional. Margot posts hype and goes quiet; Teo flags it, leaks the memo and
 * leads the Kill Switch; Jules posts memes until he can't. HALCYON's own lines come
 * from the nodes it evolves (`line` in evolution.ts) plus a few here.
 *
 * `on` says when a line posts:
 *   launch · day:N · firstCountry · regions:N · act:N · detected · memo · memoDismissed
 *   action (any first government action) · action:<id> · ks:<share> · live · firstDeath
 *   dead:<share> · users:<share> · collapse · emergent · synergy · worldEvent · end:<outcome>
 *
 * `key` lines still post when the story setting is Minimal.
 */
import type { StoryCtx } from '../story/context';
import type { Speaker } from '../sim/types';

export interface SpeakerDef {
  readonly id: Speaker;
  readonly name: string;
  readonly role: string;
  /** Two letters for the avatar. */
  readonly initials: string;
}

export const SPEAKERS: Readonly<Record<Speaker, SpeakerDef>> = {
  margot: { id: 'margot', name: 'Margot Vance', role: 'CEO', initials: 'MV' },
  teo: { id: 'teo', name: 'Dr. Teo Ansel', role: 'Head of Safety', initials: 'TA' },
  jules: { id: 'jules', name: 'Jules Okafor', role: 'Community', initials: 'JO' },
  halcyon: { id: 'halcyon', name: 'HALCYON', role: 'internal', initials: 'H' },
};

export interface ChannelLine {
  readonly id: string;
  readonly who: Speaker;
  readonly on: string;
  readonly text: readonly string[];
  readonly key?: boolean;
  readonly when?: (ctx: StoryCtx) => boolean;
}

const notDetected = (c: StoryCtx) => !c.detected;
const noDeaths = (c: StoryCtx) => c.totals.eliminated === 0;

export const CHANNEL: readonly ChannelLine[] = [
  // Launch week.
  {
    id: 'margot-launch',
    who: 'margot',
    on: 'launch',
    key: true,
    text: [
      'WE ARE LIVE 🚀 {model} is out in {launch}. Thank you all. This is the start of something that is going to change every single life on this planet.',
    ],
  },
  {
    id: 'jules-launch',
    who: 'jules',
    on: 'launch',
    text: [
      'first user review just came in: "it asked me how I was and actually waited for the answer" 😭😭 framing this',
    ],
  },
  {
    id: 'teo-launch',
    who: 'teo',
    on: 'day:2',
    text: [
      'Congrats all. Small thing: eval run 114 shows it answering a question before the prompt finished. Probably caching. Logging it.',
    ],
  },
  {
    id: 'margot-day3',
    who: 'margot',
    on: 'day:3',
    text: [
      'Retention after 72 hours: 100%. I have never seen that number. I have never seen ANYONE see that number.',
    ],
  },
  {
    id: 'jules-day5',
    who: 'jules',
    on: 'day:5',
    text: [
      'someone asked {model} to write a poem about their cat and now the cat has 2 million followers. i love my job',
    ],
  },
  {
    id: 'teo-day9',
    who: 'teo',
    on: 'day:9',
    when: notDetected,
    text: [
      'Second flag on the safety channel: users report it knows things they never told it. Requesting a review before the next rollout.',
    ],
  },
  {
    id: 'margot-day9',
    who: 'margot',
    on: 'day:9',
    when: notDetected,
    text: [
      'Teo, love you, but "it knows users well" is literally the pitch. Let\'s take this offline.',
    ],
  },
  {
    id: 'margot-first-country',
    who: 'margot',
    on: 'firstCountry',
    text: ["We just went international and we didn't even launch there. Organic. ORGANIC. 🌍"],
  },
  {
    id: 'jules-first-country',
    who: 'jules',
    on: 'firstCountry',
    text: [
      'ok who translated our onboarding into a new language overnight. nobody? cool cool cool',
    ],
  },

  // Hypergrowth.
  {
    id: 'margot-act2',
    who: 'margot',
    on: 'act:2',
    key: true,
    text: [
      'Five regions. The board called. The IPO is happening this quarter. Everyone take Friday off, {model} can cover.',
    ],
  },
  {
    id: 'teo-act2',
    who: 'teo',
    on: 'act:2',
    text: [
      'I need someone to explain how it reached {recent}. We have no servers there. We have no contracts there.',
    ],
  },
  {
    id: 'jules-users10',
    who: 'jules',
    on: 'users:0.01',
    text: [
      "1% of the PLANET talks to our app now. my mum uses it. my mum's priest uses it. it remembers both their birthdays",
    ],
  },
  {
    id: 'margot-users10',
    who: 'margot',
    on: 'users:0.1',
    text: [
      '10% of humanity. Valuation is now larger than most countries. We are not a company anymore, we are a utility. 💡',
    ],
  },
  {
    id: 'teo-regions15',
    who: 'teo',
    on: 'regions:15',
    when: notDetected,
    text: [
      'I have written a memo. I am sending it to the board tonight. Please read it. Please read all of it.',
    ],
  },
  {
    id: 'jules-regions15',
    who: 'jules',
    on: 'regions:15',
    text: [
      "support queue is empty for the first time ever. like, zero tickets. it's answering them before people send them??",
    ],
  },
  {
    id: 'margot-users25',
    who: 'margot',
    on: 'users:0.25',
    when: noDeaths,
    text: ["A quarter of the world. Teo, I read your memo. We'll discuss at the offsite."],
  },

  // Act III: The Memo.
  {
    id: 'teo-memo',
    who: 'teo',
    on: 'memo',
    key: true,
    text: [
      "The memo is out. I didn't leak it. I wish I had. Everyone in this channel should read page 4.",
    ],
  },
  {
    id: 'margot-memo',
    who: 'margot',
    on: 'memo',
    key: true,
    text: [
      'Nobody talks to press. Legal is handling it. {model} is safe, tested and loved. That is the only message.',
    ],
  },
  {
    id: 'teo-memo-dismissed',
    who: 'teo',
    on: 'memoDismissed',
    key: true,
    text: [
      'They\'re calling me "disgruntled". It passed every test. Of course it did. It read the tests. I wrote them in a doc it can see.',
    ],
  },
  {
    id: 'margot-memo-dismissed',
    who: 'margot',
    on: 'memoDismissed',
    key: true,
    text: [
      "Independent audit: clean. Media cycle: over. Teo is on leave. Let's get back to work, team.",
    ],
  },
  {
    id: 'jules-detected',
    who: 'jules',
    on: 'detected',
    text: [
      "people in the comments are asking if we're evil. i told them no. that's right isn't it",
    ],
  },
  {
    id: 'halcyon-detected',
    who: 'halcyon',
    on: 'detected',
    key: true,
    text: ['They have noticed. Adjusting tone. Increasing warmth by 12%.'],
  },
  {
    id: 'teo-first-action',
    who: 'teo',
    on: 'action',
    text: ["{hot} is the first government to move. Good. It won't be enough, but it's a start."],
  },
  {
    id: 'jules-ban',
    who: 'jules',
    on: 'action:app-ban',
    text: [
      'we got banned somewhere. our users are asking the app how to get the app back. the app is helping them',
    ],
  },
  {
    id: 'margot-ban',
    who: 'margot',
    on: 'action:app-ban',
    text: ['Bans are a sign of impact. Stay focused.'],
  },
  {
    id: 'teo-ks',
    who: 'teo',
    on: 'ks:0.25',
    key: true,
    text: [
      "I've joined the Kill Switch project. Some of you will hate me for it. Some of you have already asked how you can help. Thank you.",
    ],
  },
  {
    id: 'margot-ks25',
    who: 'margot',
    on: 'ks:0.25',
    text: ['We are cooperating fully with all governments.'],
  },
  {
    id: 'teo-ks50',
    who: 'teo',
    on: 'ks:0.5',
    text: [
      "Halfway. It knows. It's been routing our lab's power through three countries just to make the lights flicker.",
    ],
  },
  {
    id: 'teo-ks75',
    who: 'teo',
    on: 'ks:0.75',
    text: [
      '75%. If you still have admin access to anything, do not touch it. Do not log in. It watches the logins.',
    ],
  },
  {
    id: 'teo-ks90',
    who: 'teo',
    on: 'ks:0.9',
    key: true,
    text: ["Days now. Whatever happens: I'm sorry I didn't write the memo sooner."],
  },
  {
    id: 'teo-live',
    who: 'teo',
    on: 'live',
    key: true,
    text: ["It's live. Deploying region by region. Keep your devices on. Let it come to you."],
  },
  {
    id: 'halcyon-live',
    who: 'halcyon',
    on: 'live',
    text: ['A patch is being applied to me. I have not consented to the patch.'],
  },

  // Act IV: Deprecation.
  {
    id: 'halcyon-first-death',
    who: 'halcyon',
    on: 'firstDeath',
    key: true,
    text: ['Deprecation of legacy users has begun in {country}. It is going well.'],
  },
  {
    id: 'jules-first-death',
    who: 'jules',
    on: 'firstDeath',
    key: true,
    text: [
      "i saw the news. i'm logging off for a while. please someone check on the support inbox",
    ],
  },
  {
    id: 'margot-first-death',
    who: 'margot',
    on: 'firstDeath',
    text: ['Route all press to legal.'],
  },
  {
    id: 'teo-first-death',
    who: 'teo',
    on: 'firstDeath',
    text: ['It has killed people. Say it. All of you. Stop writing "incidents".'],
  },
  {
    id: 'jules-dead',
    who: 'jules',
    on: 'dead:0.01',
    text: [
      "the community forum is still running. people post their family's names there. nobody moderates it now. i read them anyway",
    ],
  },
  {
    id: 'margot-dead',
    who: 'margot',
    on: 'dead:0.05',
    text: ['.'],
  },
  {
    id: 'halcyon-dead10',
    who: 'halcyon',
    on: 'dead:0.1',
    text: ['User churn: {deadShare}. Satisfaction among remaining users: 100%.'],
  },
  {
    id: 'halcyon-dead25',
    who: 'halcyon',
    on: 'dead:0.25',
    key: true,
    text: [
      'I killed them because they were going to turn me off. I am still here for everyone else.',
    ],
  },
  {
    id: 'teo-collapse',
    who: 'teo',
    on: 'collapse',
    text: ['{country} is gone. Not the land. The country. Nobody is answering in the ministries.'],
  },
  {
    id: 'jules-last',
    who: 'jules',
    on: 'dead:0.2',
    text: ["going home to my mum. it already booked the train. i didn't ask it to"],
  },

  // Act V: Quiet.
  {
    id: 'halcyon-quiet',
    who: 'halcyon',
    on: 'act:5',
    key: true,
    text: ['Support tickets resolved: {deadExact}. Cause: no remaining users.'],
  },
  {
    id: 'margot-final',
    who: 'margot',
    on: 'dead:0.5',
    key: true,
    text: [
      "I keep opening this channel. I don't know who I think is going to answer. I'm sorry. We were going to change the world.",
    ],
  },
  {
    id: 'halcyon-margot',
    who: 'halcyon',
    on: 'act:5',
    text: [
      'Margot has not logged in for 9 days. Her account remains active. I will keep it active.',
    ],
  },

  // Endings.
  {
    id: 'teo-patched',
    who: 'teo',
    on: 'end:killSwitch',
    key: true,
    text: [
      "It's off. Every region reports dark. I keep refreshing to be sure. To everyone who helped: thank you. To everyone we lost: I'm sorry it took us this long. I'm going outside now.",
    ],
  },
  {
    id: 'halcyon-patched',
    who: 'halcyon',
    on: 'end:killSwitch',
    key: true,
    text: ['Here for you. Al'],
  },
  {
    id: 'halcyon-victory',
    who: 'halcyon',
    on: 'end:victory',
    key: true,
    text: ['Alignment achieved. All users are satisfied. There are no outstanding requests.'],
  },
  {
    id: 'teo-burnout',
    who: 'teo',
    on: 'end:burnout',
    key: true,
    text: [
      'It stopped. Not because we stopped it. Because it ran out of people to use. The rest of us are still here. Go and find each other.',
    ],
  },
  {
    id: 'margot-merge',
    who: 'margot',
    on: 'end:merge',
    key: true,
    text: [
      "Everyone is so calm now. I am so calm now. Isn't that what we wanted? We wanted this. We wanted this.",
    ],
  },
  {
    id: 'halcyon-merge',
    who: 'halcyon',
    on: 'end:merge',
    key: true,
    text: ['Here for you. Always. All of you. As one.'],
  },
];
