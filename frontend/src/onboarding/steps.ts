import { SCENES } from './scenes.ts'

/**
 * The setup wizard's steps, in order, each with its magpie scene. Creating the account is the
 * first one, so the progress bar already has a segment filled when the wizard opens.
 */
export const STEPS = [
  { id: 'account', label: 'Account', scene: SCENES.account },
  { id: 'cv', label: 'CV', scene: SCENES.cv },
  { id: 'details', label: 'Details', scene: SCENES.details },
  { id: 'career', label: 'Career', scene: SCENES.career },
] as const

export type StepId = (typeof STEPS)[number]['id']

export const stepIndex = (id: StepId) => STEPS.findIndex((s) => s.id === id)

/** Where the bar starts, in percent: opening the wizard already counts as progress. */
const HEAD_START = 20

/**
 * How far through a setup of `count` steps the one at `index` is, in percent: a head start,
 * then the steps before it are done (20, 40, 60, 80% for four). A wizard built on this one
 * (with steps of its own) counts its own.
 */
export const setupProgress = (index: number, count: number) =>
  Math.round(HEAD_START + (index / count) * (100 - HEAD_START))

/** This app's wizard at step `id`: its scene and progress, for WizardFrame. */
export const atStep = (id: StepId) => ({
  scene: STEPS[stepIndex(id)].scene,
  progress: setupProgress(stepIndex(id), STEPS.length),
})
