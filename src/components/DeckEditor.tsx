import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import * as engine from '@/deck/engine'

export type EditorPreset = { g: string; w: string }

const HELP =
  'Left side = non-terminal (capitals too) · | for alternatives (or a new line starting with |) · # or eps = empty · arrows -> => ::= → · spaces optional (S->CC) · $ is added automatically. Every slide updates while you type.'

export function DeckEditor({
  initial,
  preset,
  error,
  onPreset,
}: {
  initial: { g: string; w: string }
  preset: EditorPreset | null
  error: string
  onPreset: (index: number) => void
}) {
  const [g, setG] = useState(initial.g)
  const [w, setW] = useState(initial.w)

  useEffect(() => {
    if (!preset) return
    setG(preset.g)
    setW(preset.w)
  }, [preset])

  function changeGrammar(value: string) {
    setG(value)
    engine.setInput(value, w)
  }

  function changeInput(value: string) {
    setW(value)
    engine.setInput(g, value)
  }

  return (
    <div id="ed" className="deck-editor flex flex-col gap-2">
      <Label htmlFor="g" className="text-[13px] font-semibold text-neutral-800">
        Grammar (one production per line)
      </Label>
      <Textarea
        id="g"
        value={g}
        onChange={(e) => changeGrammar(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        className="deck-mono h-[170px] min-h-[170px] resize-y rounded-lg font-mono text-[13px] leading-relaxed shadow-none [field-sizing:fixed]"
      />
      <Label htmlFor="w" className="text-[13px] font-semibold text-neutral-800">
        Input string
      </Label>
      <Input
        id="w"
        value={w}
        onChange={(e) => changeInput(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        className="deck-mono font-mono text-[13px]"
      />
      <p id="err" role="alert" className="min-h-[1.4em] text-[13px] font-semibold text-red-600">
        {error}
      </p>
      <div className="pre flex flex-wrap gap-1.5">
        {engine.PRESETS.map((p, i) => (
          <Button
            key={p[0]}
            type="button"
            variant="outline"
            size="sm"
            className="h-7 rounded-full px-3 text-[11.5px] text-neutral-600 hover:text-neutral-900"
            onClick={() => onPreset(i)}
          >
            {p[0]}
          </Button>
        ))}
      </div>
      <p className="text-[12px] leading-relaxed text-muted-foreground">{HELP}</p>
    </div>
  )
}
