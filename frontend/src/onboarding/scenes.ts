/** The setup wizard's art: the parallax scene's layers for each theme. */
import back from './art/parallax/bg_0.webp'
import scene0 from './art/parallax/bg_1_0.webp'
import scene1 from './art/parallax/bg_1_1.webp'
import scene2 from './art/parallax/bg_1_2.webp'
import scene3 from './art/parallax/bg_1_3.webp'
import sceneLogin from './art/parallax/bg_1_login.webp'
import front from './art/parallax/bg_2.webp'
import backLight from './art/parallax/light/bg_0.webp'
import scene0Light from './art/parallax/light/bg_1_0.webp'
import scene1Light from './art/parallax/light/bg_1_1.webp'
import scene2Light from './art/parallax/light/bg_1_2.webp'
import scene3Light from './art/parallax/light/bg_1_3.webp'
import sceneLoginLight from './art/parallax/light/bg_1_login.webp'
import frontLight from './art/parallax/light/bg_2.webp'

/** The theme showing: Match system already resolved to the OS's. */
export type Mode = 'light' | 'dark'

/** One of the art panel's middle layers (a magpie scene), painted for each theme. */
export type Scene = Record<Mode, string>

/**
 * The scenes this app paints: dusk over the misty forest in dark, the same scene on a bright
 * morning in light (design/onboarding/tools/build_light.py). One per setup wizard step, and the
 * sign-in screen's.
 */
export const SCENES = {
  account: { dark: scene0, light: scene0Light },
  cv: { dark: scene1, light: scene1Light },
  details: { dark: scene2, light: scene2Light },
  career: { dark: scene3, light: scene3Light },
  signIn: { dark: sceneLogin, light: sceneLoginLight },
} satisfies Record<string, Scene>

/** The sky behind every scene and the foliage in front of it. */
export const FRAME: Record<Mode, { back: string; front: string }> = {
  dark: { back, front },
  light: { back: backLight, front: frontLight },
}

/** Every scene that can show, stacked in this order: a step change crossfades between them. */
export const scenes: Scene[] = Object.values(SCENES)

/**
 * Adds the scenes of a wizard built on this one (a build that wraps the app), so they are
 * decoded with the others and crossfade in like them. Call it before the scene first renders.
 */
export function addScenes(...more: Scene[]): void {
  for (const scene of more) if (!scenes.includes(scene)) scenes.push(scene)
}

export const MODES: Mode[] = ['dark', 'light']
