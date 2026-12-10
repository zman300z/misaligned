import { AUDIO_MANIFEST } from '../../audio/audio-manifest';
import type { AudioSettings as AudioLevels } from '../../audio/settings';
import { BUBBLES } from '../../data/balance';
import { EERIE_LEVELS, STORY_LEVELS, useSettingsStore } from '../../store/settingsStore';
import { ScreenShell } from '../components/ScreenShell';

const SECTIONS = ['Audio', 'Gameplay', 'Display', 'Controls', 'Data'] as const;

const SLIDERS: readonly {
  readonly id: 'master' | 'music' | 'sfx' | 'voice';
  readonly name: string;
}[] = [
  { id: 'master', name: 'Master' },
  { id: 'music', name: 'Music' },
  { id: 'sfx', name: 'Sound effects' },
  { id: 'voice', name: 'Voice' },
];

const SOURCES: readonly { readonly id: AudioLevels['source']; readonly name: string }[] = [
  { id: 'synth', name: 'Synth only' },
  { id: 'generated', name: 'Generated (when available)' },
];

/** Section 15.3: volumes, mute and where the sound comes from. */
export function AudioSettings() {
  const audio = useSettingsStore((s) => s.audio);
  const setAudio = useSettingsStore((s) => s.setAudio);
  const generated = Object.keys(AUDIO_MANIFEST).length;
  return (
    <div className="settings-stack">
      {SLIDERS.map(({ id, name }) => (
        <label key={id} className="setting-slider">
          <span className="setting-toggle-name">{name}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(audio[id] * 100)}
            disabled={audio.muted}
            onChange={(e) => setAudio({ [id]: Number(e.target.value) / 100 })}
          />
          <span className="setting-slider-value" aria-hidden="true">
            {Math.round(audio[id] * 100)}%
          </span>
        </label>
      ))}
      <label className="setting-toggle">
        <input
          type="checkbox"
          checked={audio.muted}
          onChange={(e) => setAudio({ muted: e.target.checked })}
        />
        <span>
          <span className="setting-toggle-name">Mute</span>
          <span className="setting-toggle-help">
            Also on the speaker button in the match, or V.
          </span>
        </span>
      </label>
      <label className="setting-toggle">
        <input
          type="checkbox"
          checked={audio.muteWhenHidden}
          onChange={(e) => setAudio({ muteWhenHidden: e.target.checked })}
        />
        <span>
          <span className="setting-toggle-name">Mute when the tab is hidden</span>
        </span>
      </label>
      <fieldset className="setting-choice">
        <legend className="setting-toggle-name">Audio source</legend>
        <div className="setting-segments" role="radiogroup">
          {SOURCES.map((source) => (
            <label
              key={source.id}
              className={
                audio.source === source.id ? 'setting-segment is-selected' : 'setting-segment'
              }
            >
              <input
                type="radio"
                name="audio-source"
                checked={audio.source === source.id}
                onChange={() => setAudio({ source: source.id })}
              />
              {source.name}
            </label>
          ))}
        </div>
        <span className="setting-toggle-help">
          {generated === 0
            ? 'Every sound is synthesized in your browser. No recorded audio is installed yet.'
            : `${generated} recorded sounds are installed; the rest are synthesized.`}
        </span>
      </fieldset>
    </div>
  );
}

export function GameplaySettings() {
  const autoCollect = useSettingsStore((s) => s.autoCollectBubbles);
  const setAutoCollect = useSettingsStore((s) => s.setAutoCollectBubbles);
  const story = useSettingsStore((s) => s.story);
  const setStory = useSettingsStore((s) => s.setStory);
  const pausePress = useSettingsStore((s) => s.pausePress);
  const setPausePress = useSettingsStore((s) => s.setPausePress);
  const storyNote = STORY_LEVELS.find((l) => l.id === story)?.note;
  return (
    <div className="settings-stack">
      <label className="setting-toggle">
        <input
          type="checkbox"
          checked={autoCollect}
          onChange={(e) => setAutoCollect(e.target.checked)}
        />
        <span>
          <span className="setting-toggle-name">Auto-collect bubbles</span>
          <span className="setting-toggle-help">
            Compute Nodes pop by themselves, for {Math.round(BUBBLES.autoCollectShare * 100)}% of
            their COMPUTE.
          </span>
        </span>
      </label>
      <fieldset className="setting-choice">
        <legend className="setting-toggle-name">Story</legend>
        <div className="setting-segments" role="radiogroup">
          {STORY_LEVELS.map((level) => (
            <label
              key={level.id}
              className={story === level.id ? 'setting-segment is-selected' : 'setting-segment'}
            >
              <input
                type="radio"
                name="story"
                checked={story === level.id}
                onChange={() => setStory(level.id)}
              />
              {level.name}
            </label>
          ))}
        </div>
        <span className="setting-toggle-help">{storyNote}</span>
      </fieldset>
      <label className="setting-toggle">
        <input
          type="checkbox"
          checked={pausePress}
          onChange={(e) => setPausePress(e.target.checked)}
        />
        <span>
          <span className="setting-toggle-name">Pause for the press</span>
          <span className="setting-toggle-help">
            The match waits while the Press Room is open. Off: the world keeps turning as you read.
          </span>
        </span>
      </label>
    </div>
  );
}

export function DisplaySettings() {
  const eerie = useSettingsStore((s) => s.eerie);
  const setEerie = useSettingsStore((s) => s.setEerie);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const setReduceMotion = useSettingsStore((s) => s.setReduceMotion);
  return (
    <div className="settings-stack">
      <fieldset className="setting-choice">
        <legend className="setting-toggle-name">Eerie effects</legend>
        <div className="setting-segments" role="radiogroup">
          {EERIE_LEVELS.map((level) => (
            <label
              key={level.id}
              className={eerie === level.id ? 'setting-segment is-selected' : 'setting-segment'}
            >
              <input
                type="radio"
                name="eerie"
                checked={eerie === level.id}
                onChange={() => setEerie(level.id)}
              />
              {level.name}
            </label>
          ))}
        </div>
        <span className="setting-toggle-help">
          Grain, flicker, fog and things that should not be there. They grow as the match darkens.
        </span>
      </fieldset>
      <label className="setting-toggle">
        <input
          type="checkbox"
          checked={reduceMotion}
          onChange={(e) => setReduceMotion(e.target.checked)}
        />
        <span>
          <span className="setting-toggle-name">Reduce motion</span>
          <span className="setting-toggle-help">
            No flicker, glitch frames, ghost cursor, ink bleed or stage transition animation.
          </span>
        </span>
      </label>
    </div>
  );
}

export function SettingsScreen() {
  return (
    <ScreenShell title="Settings">
      <div className="settings-sections">
        {SECTIONS.map((section) => (
          <section key={section} className="card" aria-label={section}>
            <h2 className="settings-section-title">{section}</h2>
            {section === 'Audio' && <AudioSettings />}
            {section === 'Gameplay' && <GameplaySettings />}
            {section === 'Display' && <DisplaySettings />}
          </section>
        ))}
      </div>
    </ScreenShell>
  );
}
