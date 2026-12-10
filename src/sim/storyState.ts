import type { StoryState } from './types';

/** A match's story before anything has been told. */
export const EMPTY_STORY: StoryState = {
  acts: [],
  channel: [],
  papers: [],
  fired: [],
  headlines: [],
  read: [],
  lastAdvisoryDay: null,
  lastPrompt: null,
};
