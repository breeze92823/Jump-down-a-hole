import type { Client, Room } from '@colyseus/sdk'
import * as bloxity from '../bloxity.js'
import type { Command, Save } from '../hole/game'

// The line to the game server (backend src/rooms/WorldRoom.ts has the protocol).
// It only carries messages and keeps itself connected; session.ts decides what
// they mean. Without a server the game goes on in the browser.

export interface Sent {
  seq: number
  at: number
  c: Command
  sum: string // fingerprint of our save after it
}
export interface Diver {
  id: string
  name: string
  pfp: string
  depth: number
}
export interface NetEvents {
  save(save: Save, now: number, why: string): void
  fresh(now: number): void // this account has no save yet
  guest(now: number): void
  ok(seq: number, sum: string): void
  back(): void // the same session again after a short drop
  offline(): void
  moved(): void
  board(rows: { name: string; depth: number }[]): void
}

const MOVED_CODE = 4100 // backend src/constants.ts
const RETRY = [2, 4, 8, 15, 30] // s
const url = (import.meta.env.VITE_SERVER_URL as string | undefined) || ''

function guestId(): string {
  const key = 'hole.guest'
  try {
    const id = localStorage.getItem(key) ?? `guest-${crypto.randomUUID()}`
    localStorage.setItem(key, id)
    return id
  } catch {
    return `guest-${Math.random().toString(36).slice(2)}`
  }
}

export class Net {
  room: Room | null = null
  ready = false // the server knows us and has a save for us
  private userId = ''
  private tries = 0
  private stopped = false
  private guest = guestId()
  private told = -2

  constructor(private on: NetEvents) {}

  // Called at start and whenever somebody signs in or out.
  identify(userId: string): void {
    this.userId = userId
    this.ready = false
    if (this.room) this.hello()
    else if (!this.stopped) void this.connect()
  }
  private hello(): void {
    this.room!.send('identify', { userId: this.userId || this.guest, username: bloxity.displayName(), pfp: bloxity.getPfp() })
  }

  get possible(): boolean {
    return !!url || bloxity.canResolveServer()
  }

  private connecting = false
  private async connect(): Promise<void> {
    if (!this.possible || this.connecting || this.room) return
    this.connecting = true
    try {
      const { Client } = await import('@colyseus/sdk')
      const room = await this.join((endpoint) => new Client(endpoint))
      this.room = room
      this.tries = 0
      const { on } = this
      room.onMessage('save', (m) => {
        this.ready = true
        on.save(m.save, m.now, m.why)
      })
      room.onMessage('fresh', (m) => on.fresh(m.now))
      room.onMessage('guest', (m) => on.guest(m.now))
      room.onMessage('ok', (m) => on.ok(m.seq, m.sum))
      room.onMessage('offline', () => on.offline())
      room.onMessage('board', (m) => on.board(m.rows))
      const moved = (): void => {
        if (this.stopped) return
        this.stopped = true
        on.moved()
      }
      room.onMessage('moved', moved)
      // A dropped line comes back by itself for a while; then onLeave, and we start over.
      room.onDrop(() => {
        this.ready = false
      })
      room.onReconnect(() => {
        this.ready = true
        this.told = -2
        on.back()
      })
      room.onError((code, message) => console.warn('[net]', code, message))
      room.onLeave((code) => {
        if (code === MOVED_CODE) moved()
        this.room = null
        this.ready = false
        this.told = -2
        bloxity.updateRoom('')
        this.later()
      })
      this.hello()
    } catch (err) {
      console.info('[net] no server for now', err instanceof Error ? err.message : err)
      this.later()
    } finally {
      this.connecting = false
    }
  }
  private async join(client: (endpoint: string) => Client): Promise<Room> {
    if (url) return client(url).joinOrCreate('world')
    // A friend's invite, if that room still has a place.
    const invited = this.tries ? '' : bloxity.launchRoomId()
    if (invited) {
      try {
        const at = await bloxity.locateRoom(invited)
        if (at) {
          const room = await client(at.endpoint).joinById(at.roomId)
          bloxity.updateRoom(`${at.relayRoomId}~${room.roomId}`)
          return room
        }
      } catch {
        // Full or gone: any room will do.
      }
    }
    const { endpoint, relayRoomId } = await bloxity.resolveServerEndpoint(this.userId)
    const room = await client(endpoint).joinOrCreate('world')
    bloxity.updateRoom(`${relayRoomId}~${room.roomId}`)
    return room
  }
  private later(): void {
    if (this.stopped) return
    const wait = RETRY[Math.min(this.tries++, RETRY.length - 1)] * (0.8 + Math.random() * 0.4)
    setTimeout(() => void this.connect(), wait * 1000)
  }
  // "Play here" after another device took over.
  resume(): void {
    this.stopped = false
    if (!this.room) void this.connect()
  }

  command({ seq, at, c }: Sent): void {
    this.room?.send('do', { seq, at, c })
  }
  adopt(save: Save): void {
    this.room?.send('adopt', { save })
  }
  sync(): void {
    this.room?.send('sync')
  }
  // -1 = in the Hub. Called often, sent only when it changed.
  depth(m: number): void {
    const to = Math.round(m)
    if (to === this.told || !this.room) return
    this.told = to
    this.room.send('depth', { m: to })
  }
  // Everybody else in the room who is diving.
  divers(out: Diver[]): Diver[] {
    out.length = 0
    const players = (this.room?.state as any)?.players
    players?.forEach?.((p: any, id: string) => {
      if (id !== this.room!.sessionId && p.depth >= 0) out.push({ id, name: p.username, pfp: p.pfp, depth: p.depth })
    })
    return out
  }
}
