import NumberFlow from '@number-flow/react'
import {
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Maximize2,
  Minimize2,
  PenLine,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { LIVE_SLIDE } from '@/deck/engine'
import type { DeckState } from '@/deck/engine'

function Hint({ label, keys }: { label: string; keys: string }) {
  return (
    <TooltipContent side="top" className="gap-2">
      {label}
      <Kbd>{keys}</Kbd>
    </TooltipContent>
  )
}

export function DeckToolbar({
  state,
  visible,
  drawerOpen,
  fullscreen,
  onPrev,
  onNext,
  onShowAll,
  onEdit,
  onPalette,
  onFullscreen,
}: {
  state: DeckState
  visible: boolean
  drawerOpen: boolean
  fullscreen: boolean
  onPrev: () => void
  onNext: () => void
  onShowAll: () => void
  onEdit: () => void
  onPalette: () => void
  onFullscreen: () => void
}) {
  const prevOff = state.cur === 0 && state.sub === 0
  const nextOff = state.cur === state.total - 1
  const allOff = state.steps <= 1 || state.sub === state.steps - 1
  const editOff = state.cur === LIVE_SLIDE

  return (
    <div
      data-deck-toolbar=""
      className={`fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 rounded-2xl border border-neutral-200/80 bg-white/75 px-2 py-1.5 shadow-[0_1px_2px_rgba(9,9,11,0.04),0_16px_40px_-12px_rgba(9,9,11,0.25)] backdrop-blur-xl transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
        visible
          ? 'translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-20 opacity-0'
      }`}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 shrink-0 rounded-full text-neutral-600"
            onClick={onPrev}
            disabled={prevOff}
            aria-label="Previous"
          >
            <ChevronLeft />
          </Button>
        </TooltipTrigger>
        <Hint label="Previous" keys="←" />
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            className="h-9 shrink-0 rounded-full px-3.5 text-[13px]"
            onClick={onNext}
            disabled={nextOff}
          >
            Next
            <ChevronRight />
          </Button>
        </TooltipTrigger>
        <Hint label="Next" keys="→" />
      </Tooltip>

      <Separator orientation="vertical" className="mx-1.5 h-6 shrink-0" />

      <div className="flex min-w-0 items-center gap-1 px-1 text-xs font-medium text-muted-foreground">
        <span className="hidden sm:inline">Slide</span>
        <NumberFlow
          value={state.cur + 1}
          className="shrink-0 font-semibold text-foreground tabular-nums"
        />
        <span className="shrink-0">/ {state.total}</span>
        {state.steps > 1 && (
          <>
            <span className="mx-0.5 text-neutral-300">·</span>
            <span className="hidden md:inline">step</span>
            <NumberFlow
              value={state.sub + 1}
              className="shrink-0 font-semibold text-foreground tabular-nums"
            />
            <span className="shrink-0">/ {state.steps}</span>
          </>
        )}
      </div>

      <Separator orientation="vertical" className="mx-1.5 hidden h-6 shrink-0 sm:block" />

      <div className="hidden items-center gap-1 sm:flex">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 shrink-0 rounded-full px-3 text-[13px] text-neutral-600"
              onClick={onShowAll}
              disabled={allOff}
            >
              <ListOrdered />
              <span className="hidden md:inline">Show all steps</span>
            </Button>
          </TooltipTrigger>
          <Hint label="Show all steps" keys="→" />
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={drawerOpen ? 'secondary' : 'ghost'}
              size="sm"
              className="h-9 shrink-0 rounded-full px-3 text-[13px] text-neutral-600"
              onClick={onEdit}
              disabled={editOff}
            >
              <PenLine />
              <span className="hidden md:inline">Edit input</span>
            </Button>
          </TooltipTrigger>
          <Hint label="Edit input" keys="E" />
        </Tooltip>
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="hidden h-9 shrink-0 rounded-full px-3 text-[13px] text-neutral-600 md:inline-flex"
            onClick={onPalette}
          >
            <Search />
            <span>Command</span>
            <Kbd className="h-4 min-w-4 border border-neutral-200 bg-white/70 px-1 text-[10px]">
              ⌘K
            </Kbd>
          </Button>
        </TooltipTrigger>
        <Hint label="Command palette" keys="⌘K" />
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-9 shrink-0 rounded-full text-neutral-600 sm:inline-flex"
            onClick={onFullscreen}
            aria-label="Full screen"
          >
            {fullscreen ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </TooltipTrigger>
        <Hint label="Full screen" keys="F" />
      </Tooltip>
    </div>
  )
}
