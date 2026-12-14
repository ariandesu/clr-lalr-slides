export interface DeckState {
  cur: number
  sub: number
  total: number
  steps: number
  error: string
  g: string
  w: string
  clrStates: number
  lalrStates: number
  clrConf: number
  lalrConf: number
}

export interface Slide {
  steps: () => number
  html: (step?: number) => string
}

export const PRESETS: string[][]
export const SLIDES: Slide[]
export const SLIDE_COUNT: number
export const LIVE_SLIDE: number

export function mount(opts: {
  stage: HTMLElement
  editor: HTMLElement
  park: HTMLElement
}): void
export function render(): void
export function go(n: number, s: number, anim?: boolean): void
export function next(): void
export function prev(): void
export function showAll(): void
export function setInput(g: string, w: string): void
export function setDrawerSlot(el: HTMLElement | null): void
export function loadPreset(i: number): DeckState
export function subscribe(fn: (state: DeckState) => void): () => void
export function getInput(): { g: string; w: string }
