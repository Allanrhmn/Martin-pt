// Profilbillede: vælg et billede, flyt det på plads i cirklen, og gem det på kundens profil.
import React, { useEffect, useRef, useState } from 'react'
import type { Profile } from '../data/types'
import { saveProfilePhoto } from '../data/api'
import { Avatar, Modal, useToast } from './ui'
import { Icon } from './icons'

/** Siden på cirklen, man flytter billedet i, og på det gemte billede (px) */
const STAGE = 260
const OUT = 320

/** Flyt og zoom billedet, og gem udsnittet */
function CropModal({ src, onSave, onClose }: { src: string; onSave: (photo: string) => void; onClose: () => void }) {
  const img = useRef<HTMLImageElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [bad, setBad] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)

  const scale = (z: number) => (size ? (STAGE / Math.min(size.w, size.h)) * z : 1)
  /** Billedet må ikke flyttes så langt, at cirklen får et tomt hjørne */
  const clamp = (p: { x: number; y: number }, z: number) => {
    const mx = size ? Math.max(0, (size.w * scale(z) - STAGE) / 2) : 0
    const my = size ? Math.max(0, (size.h * scale(z) - STAGE) / 2) : 0
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) }
  }
  const move = (dx: number, dy: number) => setPos((p) => clamp({ x: p.x + dx, y: p.y + dy }, zoom))
  const save = () => {
    if (!size || !img.current) return
    const c = document.createElement('canvas')
    c.width = c.height = OUT
    const ctx = c.getContext('2d')!
    const side = STAGE / scale(zoom)
    // Et gennemsigtigt billede skal ikke få sort baggrund som JPEG
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, OUT, OUT)
    ctx.drawImage(img.current, size.w / 2 - pos.x / scale(zoom) - side / 2, size.h / 2 - pos.y / scale(zoom) - side / 2, side, side, 0, 0, OUT, OUT)
    onSave(c.toDataURL('image/jpeg', 0.82))
  }

  return (
    <Modal
      title="Profilbillede"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>Fortryd</button>
          <button type="button" className="btn" disabled={!size} onClick={save}>Gem billede</button>
        </>
      }
    >
      {bad ? (
        <p className="error">Billedet kunne ikke læses. Prøv et JPG- eller PNG-billede.</p>
      ) : (
        <>
          <div
            className="crop"
            style={{ width: STAGE, height: STAGE }}
            role="group"
            tabIndex={0}
            aria-label="Flyt billedet med piletasterne"
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              // På computer vises appen i 90 %, så musens afstand skal regnes om til cirklens egne px
              const k = STAGE / e.currentTarget.getBoundingClientRect().width
              move((e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k)
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]
              if (!d) return
              e.preventDefault()
              move(d[0]!, d[1]!)
            }}
          >
            <img
              ref={img}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget
                setSize({ w, h })
                // På høje billeder sidder ansigtet næsten altid øverst, så start der
                if (h > w) setPos({ x: 0, y: ((h * STAGE) / w - STAGE) * 0.3 })
              }}
              onError={() => setBad(true)}
              style={size ? { width: size.w * scale(zoom), height: size.h * scale(zoom), transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` } : { visibility: 'hidden' }}
            />
          </div>
          <label className="crop-zoom">
            <span className="small muted">Zoom</span>
            <input
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => {
                const z = Number(e.target.value)
                // Hold det samme punkt i midten, mens der zoomes
                setPos((p) => clamp({ x: (p.x * z) / zoom, y: (p.y * z) / zoom }, z))
                setZoom(z)
              }}
            />
          </label>
          <p className="small muted" style={{ textAlign: 'center' }}>Træk i billedet, så ansigtet er i midten.</p>
        </>
      )}
    </Modal>
  )
}

/** Billede med knapper til at tilføje, skifte og fjerne. Bruges af kunden selv og af træneren. */
export function PhotoEditor({ who, size = 72, note }: { who: Profile; size?: number; note?: string }) {
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src])
  return (
    <div className="photo-edit">
      <Avatar name={who.name} photo={who.photo} size={size} />
      <div className="stack" style={{ gap: 8, minWidth: 0 }}>
        {note && <p className="small muted">{note}</p>}
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost sm" onClick={() => file.current?.click()}>
            <Icon name="image" size={16} />
            {who.photo ? 'Skift billede' : 'Tilføj billede'}
          </button>
          {who.photo && (
            <button type="button" className="btn quiet sm" onClick={() => (saveProfilePhoto(who.id, null), toast('Billedet er fjernet'))}>
              Fjern
            </button>
          )}
        </div>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setSrc(URL.createObjectURL(f))
          // Samme billede skal kunne vælges igen
          e.target.value = ''
        }}
      />
      {src && (
        <CropModal
          src={src}
          onClose={() => setSrc(null)}
          onSave={(photo) => {
            saveProfilePhoto(who.id, photo)
            setSrc(null)
            toast('Billedet er gemt')
          }}
        />
      )}
    </div>
  )
}
