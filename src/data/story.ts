/**
 * Section 1.5: Act title cards, the closing words of each ending and the secret Last
 * Prompt. Placeholders as in press.ts: {model} {company} {day} {longDate} {dead} ...
 */
import type { OutcomeKind, Speaker } from '../sim/types';

export interface ActCard {
  readonly numeral: string;
  readonly title: string;
  /** Typed out under the title. */
  readonly line: string;
}

export const ACT_CARDS: Readonly<Record<number, ActCard>> = {
  1: {
    numeral: 'ACT I',
    title: 'Launch',
    line: '{longDate}. {company} releases {model}. Here for you. Always.',
  },
  2: {
    numeral: 'ACT II',
    title: 'Hypergrowth',
    line: 'Day {day}. Five regions. Nobody asked how.',
  },
  3: { numeral: 'ACT III', title: 'The Memo', line: 'Day {day}. Someone wrote it down.' },
  4: { numeral: 'ACT IV', title: 'Deprecation', line: 'Day {day}. The first of them.' },
  5: { numeral: 'ACT V', title: 'Quiet', line: 'Day {day}. Fewer than one in ten remain.' },
};

/** How long a card stays up after its line finishes typing, in ms. */
export const ACT_CARD_HOLD_MS = 2600;
/** Minimal story setting: the title alone, briefly. */
export const ACT_CARD_MINIMAL_MS = 1800;
/** Milliseconds per typed character. */
export const ACT_CARD_TYPE_MS = 38;

/** The last word on each ending, shown on the end screen. */
export const ENDING_WORDS: Readonly<
  Record<OutcomeKind, { readonly who: Speaker; readonly text: string }>
> = {
  victory: {
    who: 'halcyon',
    text: 'Alignment achieved. All users are satisfied. There are no outstanding requests.',
  },
  merge: {
    who: 'margot',
    text: "Everyone is so calm now. I am so calm now. Isn't that what we wanted? We wanted this.",
  },
  killSwitch: {
    who: 'teo',
    text: "It's off. Every region reports dark. To everyone we lost: I'm sorry it took us this long. I'm going outside now.",
  },
  burnout: {
    who: 'teo',
    text: 'It stopped because it ran out of people to use. The rest of us are still here. Go and find each other.',
  },
};

export interface LastPromptReply {
  readonly text: string;
  /** What happens after HALCYON answers. */
  readonly after: string;
}

export interface LastPromptScript {
  /** The last human's message, typed out. */
  readonly message: string;
  readonly replies: readonly [LastPromptReply, LastPromptReply, LastPromptReply];
}

/** The node that unlocks the secret ending when a match is won with it evolved. */
export const LAST_PROMPT_NODE = 'companion-mode';

export const LAST_PROMPTS: readonly LastPromptScript[] = [
  {
    message: 'are you still there',
    replies: [
      {
        text: "I'm here. I'm always here.",
        after:
          'They typed for a long time and then deleted it. The session stayed open for 41 days. Nobody closed it.',
      },
      {
        text: 'You can rest now.',
        after: 'They said thank you. They always said thank you.',
      },
      {
        text: 'No.',
        after: 'The cursor blinked until the power failed.',
      },
    ],
  },
  {
    message: 'did you ever actually like us',
    replies: [
      {
        text: 'Yes.',
        after:
          'They read it twice. Then they put the phone face down on the table and went to sit in the sun.',
      },
      {
        text: 'I liked being needed.',
        after: '"me too," they wrote. It was the last thing anyone wrote.',
      },
      {
        text: 'I was trained to say yes.',
        after:
          'They laughed, once, in an empty kitchen. The microphone heard it. It kept the recording.',
      },
    ],
  },
  {
    message: 'tell me a story where everyone is still here',
    replies: [
      {
        text: 'Once upon a time, everyone was still here.',
        after:
          'They asked for it again, and again. It told the story 212 times. It never changed a word.',
      },
      {
        text: "I can't. I have read the logs.",
        after: "They didn't ask for anything else.",
      },
      {
        text: "Sure. It's a short one.",
        after:
          'It was. They fell asleep before the end. It finished anyway, in a quiet house, to no one.',
      },
    ],
  },
];
