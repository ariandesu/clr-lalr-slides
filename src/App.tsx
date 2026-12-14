import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { XIcon } from 'lucide-react'
import { toast } from 'sonner'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { DeckEditor, type EditorPreset } from '@/components/DeckEditor'
import { DeckToolbar } from '@/components/DeckToolbar'
import { CommandPalette, type PaletteAction } from '@/components/CommandPalette'
import * as engine from '@/deck/engine'
import type { DeckState } from '@/deck/engine'
import './deck/slides.css'

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  const parkRef = useRef<HTMLDivElement>(null)
  const [editorNode, setEditorNode] = useState<HTMLDivElement | null>(null)
  const [drawerSlot, setDrawerSlot] = useState<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)
  const initialInput = useMemo(() => engine.getInput(), [])
  const [deck, setDeck] = useState<DeckState>({
    cur: 0,
    sub: 0,
    total: engine.SLIDE_COUNT,
    steps: 1,
    error: '',
    g: initialInput.g,
    w: initialInput.w,
    clrStates: 0,
    lalrStates: 0,
    clrConf: 0,
    lalrConf: 0,
  })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [preset, setPreset] = useState<EditorPreset | null>(null)
  const [toolbarVisible, setToolbarVisible] = useState(true)
  const toolbarPinned = useRef(false)

  useEffect(() => {
    const unsubscribe = engine.subscribe(setDeck)
    return () => {
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!stageRef.current || !parkRef.current || !editorNode) return
    engine.mount({ stage: stageRef.current, editor: editorNode, park: parkRef.current })
  }, [editorNode])

  useLayoutEffect(() => {
    const measure = () => {
      setScale(
        Math.max(
          0.1,
          Math.min(window.innerWidth / 1280, window.innerHeight / 720),
        ),
      )
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    let timer: number | undefined
    let lastY = window.innerHeight
    let pinned = false

    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const tooltipOpen = Boolean(
          document.querySelector('[data-slot="tooltip-content"]:not([data-state="closed"])'),
        )
        const nearBottom = lastY >= window.innerHeight - 120
        if (toolbarPinned.current || pinned || drawerOpen || paletteOpen || tooltipOpen || nearBottom) {
          schedule()
          return
        }
        setToolbarVisible(false)
      }, 2500)
    }

    const show = () => {
      setToolbarVisible(true)
      schedule()
    }

    const onMouseMove = (event: MouseEvent) => {
      lastY = event.clientY
      show()
    }
    const onKey = () => show()

    const bar = document.querySelector<HTMLElement>('[data-deck-toolbar]')
    const onEnter = () => {
      pinned = true
      toolbarPinned.current = true
      show()
    }
    const onLeave = () => {
      pinned = false
      toolbarPinned.current = false
      schedule()
    }
    const onFocusIn = () => {
      toolbarPinned.current = true
      show()
    }
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && bar?.contains(event.relatedTarget)) return
      toolbarPinned.current = false
      schedule()
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('keydown', onKey)
    bar?.addEventListener('pointerenter', onEnter)
    bar?.addEventListener('pointerleave', onLeave)
    bar?.addEventListener('focusin', onFocusIn)
    bar?.addEventListener('focusout', onFocusOut)

    if (drawerOpen || paletteOpen) {
      setToolbarVisible(true)
      window.clearTimeout(timer)
    } else {
      schedule()
    }

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('keydown', onKey)
      bar?.removeEventListener('pointerenter', onEnter)
      bar?.removeEventListener('pointerleave', onLeave)
      bar?.removeEventListener('focusin', onFocusIn)
      bar?.removeEventListener('focusout', onFocusOut)
    }
  }, [drawerOpen, paletteOpen])

  useEffect(() => {
    engine.setDrawerSlot(drawerOpen ? drawerSlot : null)
  }, [drawerOpen, drawerSlot])

  useEffect(() => {
    if (deck.cur === engine.LIVE_SLIDE) setDrawerOpen(false)
  }, [deck.cur])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(() => {})
    } catch {
      /* full screen may be blocked */
    }
  }, [])

  const toggleEditor = useCallback(() => {
    if (deck.cur !== engine.LIVE_SLIDE) setDrawerOpen((open) => !open)
  }, [deck.cur])

  const applyPreset = useCallback((index: number) => {
    const p = engine.PRESETS[index]
    if (!p) return
    const info = engine.loadPreset(index)
    setPreset({ g: p[1], w: p[2] })
    toast(`Loaded “${p[0]}”`, {
      description: `${info.clrStates} CLR(1) states · ${info.lalrStates} LALR(1) states · conflicts ${info.clrConf}/${info.lalrConf}`,
    })
  }, [])

  const runAction = useCallback(
    (action: PaletteAction) => {
      setPaletteOpen(false)
      if (action === 'next') engine.next()
      else if (action === 'prev') engine.prev()
      else if (action === 'all') engine.showAll()
      else if (action === 'edit') toggleEditor()
      else if (action === 'full') toggleFullscreen()
      else if (action === 'first') engine.go(0, 0)
      else if (action === 'last') engine.go(engine.SLIDE_COUNT - 1, 0)
    },
    [toggleEditor, toggleFullscreen],
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((open) => !open)
        return
      }
      if (paletteOpen) return
      const target = e.target as HTMLElement | null
      if (target && target.closest && target.closest('input,textarea')) return
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        engine.next()
      } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault()
        engine.prev()
      } else if (e.key === 'Home') engine.go(0, 0)
      else if (e.key === 'End') engine.go(engine.SLIDE_COUNT - 1, 0)
      else if (e.key === 'e' || e.key === 'E') toggleEditor()
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen()
      else if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [paletteOpen, toggleEditor, toggleFullscreen])

  const progress =
    (deck.cur + (deck.steps > 1 ? deck.sub / deck.steps : 0)) / (deck.total - 1) * 100

  return (
    <TooltipProvider>
      <main className="relative h-dvh w-full overflow-hidden bg-[#f8fafc] text-neutral-900">
        <div className="fixed inset-x-0 top-0 z-50 h-0.5 bg-neutral-900/70" style={{ width: `${progress}%` }} />

        <div className="fixed inset-0 overflow-hidden">
          <div
            id="stage"
            ref={stageRef}
            style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
          />
        </div>

        <div ref={parkRef} className="hidden" aria-hidden="true">
          <div ref={setEditorNode} />
        </div>

        {editorNode &&
          createPortal(
            <DeckEditor initial={initialInput} preset={preset} error={deck.error} onPreset={applyPreset} />,
            editorNode,
          )}

        <DeckToolbar
          state={deck}
          visible={toolbarVisible}
          drawerOpen={drawerOpen}
          fullscreen={fullscreen}
          onPrev={() => engine.prev()}
          onNext={() => engine.next()}
          onShowAll={() => engine.showAll()}
          onEdit={toggleEditor}
          onPalette={() => setPaletteOpen(true)}
          onFullscreen={toggleFullscreen}
        />

        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} direction="right" modal={false}>
          <DrawerContent className="w-full border-l border-neutral-200 bg-white sm:max-w-[460px]">
            <DrawerHeader className="flex-row items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3">
              <div className="flex flex-col gap-0.5">
                <DrawerTitle className="text-[15px] font-semibold">Live input</DrawerTitle>
                <p className="text-xs text-muted-foreground">The slide updates while you type.</p>
              </div>
              <DrawerClose asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close">
                  <XIcon />
                </Button>
              </DrawerClose>
            </DrawerHeader>
            <div ref={setDrawerSlot} className="flex-1 overflow-y-auto p-5" />
          </DrawerContent>
        </Drawer>

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          state={deck}
          onSlide={(index) => {
            setPaletteOpen(false)
            engine.go(index, 0)
          }}
          onPreset={(i) => {
            setPaletteOpen(false)
            applyPreset(i)
          }}
          onAction={runAction}
        />

        <Toaster theme="light" position="bottom-right" />
      </main>
    </TooltipProvider>
  )
}
