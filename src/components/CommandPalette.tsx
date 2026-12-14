import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import { SLIDE_LABELS } from '@/deck/labels'
import * as engine from '@/deck/engine'
import type { DeckState } from '@/deck/engine'

export type PaletteAction =
  | 'next'
  | 'prev'
  | 'all'
  | 'edit'
  | 'full'
  | 'first'
  | 'last'

export function CommandPalette({
  open,
  onOpenChange,
  state,
  onSlide,
  onPreset,
  onAction,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  state: DeckState
  onSlide: (index: number) => void
  onPreset: (index: number) => void
  onAction: (action: PaletteAction) => void
}) {
  const actions: { id: PaletteAction; label: string; keys: string; disabled?: boolean }[] = [
    { id: 'next', label: 'Next', keys: '→', disabled: state.cur === state.total - 1 },
    { id: 'prev', label: 'Previous', keys: '←', disabled: state.cur === 0 && state.sub === 0 },
    {
      id: 'all',
      label: 'Show all steps',
      keys: '→',
      disabled: state.steps <= 1 || state.sub === state.steps - 1,
    },
    { id: 'edit', label: 'Edit input', keys: 'E', disabled: state.cur === engine.LIVE_SLIDE },
    { id: 'full', label: 'Full screen', keys: 'F' },
    { id: 'first', label: 'First slide', keys: 'Home', disabled: state.cur === 0 && state.sub === 0 },
    { id: 'last', label: 'Last slide', keys: 'End', disabled: state.cur === state.total - 1 },
  ]

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Jump to a slide, load an example or run an action."
    >
      <Command>
        <CommandInput placeholder="Search slides, examples and actions…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Slides">
            {SLIDE_LABELS.map((label, i) => (
              <CommandItem
                key={label}
                value={`${i + 1} ${label}`}
                onSelect={() => onSlide(i)}
              >
                <span className="w-7 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                <span>{label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Examples">
            {engine.PRESETS.map((preset, i) => (
              <CommandItem
                key={preset[0]}
                value={`example ${preset[0]}`}
                onSelect={() => onPreset(i)}
              >
                <span>{preset[0]}</span>
                <CommandShortcut>example</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Actions">
            {actions.map((action) => (
              <CommandItem
                key={action.id}
                value={`action ${action.label}`}
                disabled={action.disabled}
                onSelect={() => onAction(action.id)}
              >
                <span>{action.label}</span>
                <CommandShortcut>{action.keys}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
