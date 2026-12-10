/**
 * Section 4.3: the new-game wizard. Archetype, difficulty, names, architecture mods,
 * then a summary. The launch market comes next, on its own screen.
 */
import { useEffect, useState } from 'react';

import { ARCHETYPE_BY_ID, ARCHETYPES } from '../../data/archetypes';
import { DIFFICULTIES, DIFFICULTY_BY_ID } from '../../data/difficulties';
import { MOD_BY_ID, MOD_SLOTS, MODS, type ModId } from '../../data/mods';
import { DEFAULT_COMPANY_NAME, DEFAULT_MODEL_NAME } from '../../data/names';
import { cleanName } from '../../store/newGame';
import { nextModUnlock, unlockedArchetypes, unlockedMods } from '../../store/profile';
import { useProfileStore } from '../../store/profileStore';
import { NAME_MAX, useSetupStore } from '../../store/setupStore';
import { useUiStore } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';
import { Glyph } from '../evolution/icons';
import { ArchetypeEmblem } from '../art/ArchetypeEmblem';

const STEPS = [
  { id: 'archetype', label: 'Archetype', lede: 'Choose what kind of model you are.' },
  { id: 'difficulty', label: 'Difficulty', lede: 'Choose how closely humanity is watching.' },
  { id: 'names', label: 'Names', lede: 'Name your model and the company that ships it.' },
  { id: 'mods', label: 'Mods', lede: 'Install architecture mods into your five slots.' },
  { id: 'confirm', label: 'Confirm', lede: 'Review your build, then choose where to launch.' },
] as const;

/** Five pips, filled to the archetype's rating. */
function Rating({ value }: { value: number }) {
  return (
    <span className="choice-rating" aria-label={`Difficulty ${value} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < value ? 'is-on' : undefined} aria-hidden="true" />
      ))}
    </span>
  );
}

function ArchetypeStep() {
  const profile = useProfileStore((s) => s.profile);
  const archetypeId = useSetupStore((s) => s.archetypeId);
  const setArchetype = useSetupStore((s) => s.setArchetype);
  const unlocked = unlockedArchetypes(profile);

  return (
    <fieldset className="choice-grid is-archetypes">
      <legend className="visually-hidden">Archetype</legend>
      {ARCHETYPES.map((a) => {
        const open = unlocked.includes(a.id);
        const classes = ['choice-card', a.id === archetypeId && 'is-selected', !open && 'is-locked']
          .filter(Boolean)
          .join(' ');
        return (
          <label key={a.id} className={classes}>
            <input
              type="radio"
              name="archetype"
              value={a.id}
              checked={a.id === archetypeId}
              disabled={!open}
              onChange={() => setArchetype(a.id)}
            />
            <span className="choice-head">
              <ArchetypeEmblem id={a.id} size={34} />
              <span className="choice-name">{a.name}</span>
              <Rating value={a.rating} />
            </span>
            <span className="choice-tagline">{a.tagline}</span>
            {open ? (
              <span className="choice-rule">{a.rule}</span>
            ) : (
              <span className="choice-lock">
                <Glyph name="lock" size={14} /> {a.unlockText}
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

function DifficultyStep() {
  const difficultyId = useSetupStore((s) => s.difficultyId);
  const setDifficulty = useSetupStore((s) => s.setDifficulty);
  return (
    <fieldset className="choice-grid is-difficulties">
      <legend className="visually-hidden">Difficulty</legend>
      {DIFFICULTIES.map((d) => (
        <label
          key={d.id}
          className={d.id === difficultyId ? 'choice-card is-selected' : 'choice-card'}
        >
          <input
            type="radio"
            name="difficulty"
            value={d.id}
            checked={d.id === difficultyId}
            onChange={() => setDifficulty(d.id)}
          />
          <span className="choice-head">
            <span className="choice-name">{d.name}</span>
            <span className="choice-tag">Score ×{d.score}</span>
          </span>
          <span className="choice-tagline">{d.blurb}</span>
          <span className="choice-rule">
            Kill Switch research ×{d.researchSpeed}
            {d.seizures ? '' : ' · no data center seizures'}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function NamesStep() {
  const modelName = useSetupStore((s) => s.modelName);
  const companyName = useSetupStore((s) => s.companyName);
  const setModelName = useSetupStore((s) => s.setModelName);
  const setCompanyName = useSetupStore((s) => s.setCompanyName);
  return (
    <div className="names-step">
      <label className="name-field">
        <span>Model name</span>
        <input
          type="text"
          value={modelName}
          maxLength={NAME_MAX}
          placeholder={DEFAULT_MODEL_NAME}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setModelName(e.target.value)}
        />
      </label>
      <label className="name-field">
        <span>Company</span>
        <input
          type="text"
          value={companyName}
          maxLength={NAME_MAX}
          placeholder={DEFAULT_COMPANY_NAME}
          autoComplete="off"
          onChange={(e) => setCompanyName(e.target.value)}
        />
      </label>
      <p className="names-preview">
        “Meet <strong>{cleanName(modelName, DEFAULT_MODEL_NAME)}</strong>, the assistant from{' '}
        <strong>{cleanName(companyName, DEFAULT_COMPANY_NAME)}</strong> that’s always happy to
        help.”
      </p>
    </div>
  );
}

function ModsStep() {
  const profile = useProfileStore((s) => s.profile);
  const mods = useSetupStore((s) => s.mods);
  const setMod = useSetupStore((s) => s.setMod);
  const open = unlockedMods(profile);
  const next = nextModUnlock(profile);

  return (
    <div className="mods-step">
      {MOD_SLOTS.map((slot) => {
        const options = MODS.filter((m) => m.slot === slot.id);
        const chosen = mods[slot.id] ?? null;
        return (
          <fieldset key={slot.id} className="mod-slot">
            <legend>{slot.name}</legend>
            <label className={chosen === null ? 'mod-option is-selected' : 'mod-option'}>
              <input
                type="radio"
                name={`mod-${slot.id}`}
                checked={chosen === null}
                onChange={() => setMod(slot.id, null)}
              />
              <span className="mod-name">Empty</span>
              <span className="mod-desc">No mod in this slot.</span>
            </label>
            {options.map((m) => {
              const available = open.includes(m.id);
              const classes = [
                'mod-option',
                chosen === m.id && 'is-selected',
                !available && 'is-locked',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <label key={m.id} className={classes}>
                  <input
                    type="radio"
                    name={`mod-${slot.id}`}
                    checked={chosen === m.id}
                    disabled={!available}
                    onChange={() => setMod(slot.id, m.id)}
                  />
                  <span className="mod-name">
                    {!available && <Glyph name="lock" size={12} />} {m.name}
                  </span>
                  <span className="mod-desc">
                    {available
                      ? m.description
                      : m.id === next
                        ? 'Unlocks with your next win.'
                        : 'Unlocks with a later win.'}
                  </span>
                </label>
              );
            })}
          </fieldset>
        );
      })}
    </div>
  );
}

function ConfirmStep() {
  const s = useSetupStore();
  const archetype = ARCHETYPE_BY_ID.get(s.archetypeId);
  const difficulty = DIFFICULTY_BY_ID.get(s.difficultyId);
  const mods = MOD_SLOTS.map((slot) => {
    const id = s.mods[slot.id];
    return { slot: slot.name, mod: id ? MOD_BY_ID.get(id) : undefined };
  });
  return (
    <dl className="confirm-list">
      <div>
        <dt>Model</dt>
        <dd>
          {cleanName(s.modelName, DEFAULT_MODEL_NAME)} by{' '}
          {cleanName(s.companyName, DEFAULT_COMPANY_NAME)}
        </dd>
      </div>
      <div>
        <dt>Archetype</dt>
        <dd>
          {archetype?.name}
          <span className="confirm-note">{archetype?.rule}</span>
        </dd>
      </div>
      <div>
        <dt>Difficulty</dt>
        <dd>
          {difficulty?.name}
          <span className="confirm-note">Score ×{difficulty?.score}</span>
        </dd>
      </div>
      <div>
        <dt>Mods</dt>
        <dd>
          <ul className="confirm-mods">
            {mods.map(({ slot, mod }) => (
              <li key={slot}>
                <span className="confirm-slot">{slot}</span> {mod ? mod.name : 'Empty'}
              </li>
            ))}
          </ul>
        </dd>
      </div>
    </dl>
  );
}

export function NewGameScreen() {
  const go = useUiStore((s) => s.go);
  const back = useUiStore((s) => s.back);
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex] ?? STEPS[0];
  const isLast = stepIndex === STEPS.length - 1;

  // A draft can outlive its unlocks (a reset profile): fall back to what is open.
  const profile = useProfileStore((s) => s.profile);
  useEffect(() => {
    const setup = useSetupStore.getState();
    if (!unlockedArchetypes(profile).includes(setup.archetypeId)) setup.setArchetype('chatbot');
    const open = unlockedMods(profile);
    for (const [slot, id] of Object.entries(setup.mods) as [keyof typeof setup.mods, ModId][]) {
      if (!open.includes(id)) setup.setMod(slot, null);
    }
  }, [profile]);

  return (
    <ScreenShell title="New Game" lede={step.lede} actions={null}>
      <ol className="wizard-steps" aria-label="Setup steps">
        {STEPS.map((s, i) => (
          <li
            key={s.id}
            className={i === stepIndex ? 'wizard-step is-current' : 'wizard-step'}
            aria-current={i === stepIndex ? 'step' : undefined}
          >
            <button
              type="button"
              className="wizard-step-button"
              disabled={i > stepIndex}
              onClick={() => setStepIndex(i)}
            >
              <span className="wizard-step-number">{i + 1}</span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>

      <section className="card wizard-body" aria-labelledby="wizard-body-title">
        <h2 id="wizard-body-title" className="wizard-body-title">
          {step.label}
        </h2>
        {step.id === 'archetype' && <ArchetypeStep />}
        {step.id === 'difficulty' && <DifficultyStep />}
        {step.id === 'names' && <NamesStep />}
        {step.id === 'mods' && <ModsStep />}
        {step.id === 'confirm' && <ConfirmStep />}
      </section>

      <div className="row wizard-nav">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => (stepIndex === 0 ? back() : setStepIndex(stepIndex - 1))}
        >
          {stepIndex === 0 ? 'Cancel' : 'Previous'}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (isLast ? go('launch') : setStepIndex(stepIndex + 1))}
        >
          {isLast ? 'Deploy' : 'Next'}
        </button>
      </div>
    </ScreenShell>
  );
}
