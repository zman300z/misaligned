import { useState } from 'react';

import { useUiStore } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';

const STEPS = [
  { id: 'archetype', label: 'Archetype', lede: 'Choose what kind of model you are.' },
  { id: 'difficulty', label: 'Difficulty', lede: 'Choose how closely humanity is watching.' },
  { id: 'names', label: 'Names', lede: 'Name your model and the company that ships it.' },
  { id: 'mods', label: 'Mods', lede: 'Install architecture mods into your five slots.' },
  { id: 'confirm', label: 'Confirm', lede: 'Review your build, then deploy.' },
] as const;

export function NewGameScreen() {
  const go = useUiStore((s) => s.go);
  const back = useUiStore((s) => s.back);
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex] ?? STEPS[0];
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <ScreenShell title="New Game" lede={step.lede} actions={null}>
      <ol className="wizard-steps" aria-label="Setup steps">
        {STEPS.map((s, i) => (
          <li
            key={s.id}
            className={i === stepIndex ? 'wizard-step is-current' : 'wizard-step'}
            aria-current={i === stepIndex ? 'step' : undefined}
          >
            <span className="wizard-step-number">{i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>

      <section className="card wizard-body" aria-label={step.label}>
        <h2 className="wizard-body-title">{step.label}</h2>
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
