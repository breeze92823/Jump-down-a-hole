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

// One other player in the room, as the server relays them (backend WorldState.ts).
export interface Other {
  username: string
  pfp: string
  uid: string
  plot: number
  depth: number
  look: string
  base: string
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  vy: number
  flags: number
  layer: number
  egg: string
  emote: string
}
export type Move = Pick<Other, 'x' | 'y' | 'z' | 'yaw' | 'speed' | 'vy' | 'flags' | 'layer' | 'egg' | 'emote'>
export interface LiveEvents {
  knobs: Record<string, number>
  events: { name: string; emoji: string }[]
}

export class Net {
  room: Room | null = null
  ready = false // the server knows us and has a save for us
  private userId = ''
  private tries = 0
  private stopped = false
  private devToken = ''
  private told = -2
  private sent: Record<string, string> = {} // what this room was last told, per message type
  private invite = bloxity.launchRoomId() // the page's ?roomId=, until we are in a room
  private key = '' // "<relayRoomId>~<colyseusRoomId>" of the room we are in
  private rejoin = '' // set when that room dropped us
  // Set by the views: rewarded ads and video items, live events.
  onAdOk: (crate: boolean) => void = () => {}
  onVideo: (n: number, of: number) => void = () => {}
  onEvents: (e: LiveEvents) => void = () => {}

  constructor(private on: NetEvents) {}

  // Called at start and whenever somebody signs in or out.
  identify(userId: string, devToken = ''): void {
    this.userId = userId
    this.devToken = devToken
    this.ready = false
    if (this.room) this.hello()
    else if (!this.stopped) void this.connect()
  }
  private hello(): void {
    this.sent = {}
    // The server asks Boxity who the token belongs to; no token = guest.
    this.room!.send('identify', { token: this.devToken || (this.userId ? bloxity.getToken() : ''), username: bloxity.displayName(), pfp: bloxity.getPfp() })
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
      room.onMessage('guest', (m) => on.guest(m.now))
      room.onMessage('ok', (m) => on.ok(m.seq, m.sum))
      room.onMessage('offline', () => {
        on.offline()
        setTimeout(() => this.room === room && !this.ready && this.hello(), 10_000)
      })
      room.onMessage('adOk', (m) => this.onAdOk(!!m.crate))
      room.onMessage('video', (m) => this.onVideo(m.n, m.of))
      room.onMessage('events', (m) => this.onEvents(m))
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
        this.rejoin = this.key
        this.key = ''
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
    // The room that just dropped us, else a friend's invite: friends stay together. Both are
    // kept until a join works, so a failed first try (a server still waking) does not lose them.
    const want = this.rejoin || this.invite
    let room: Room | null = null
    let relay = ''
    if (want) {
      try {
        const at = await bloxity.locateRoom(want)
        if (at) {
          room = await client(at.endpoint).joinById(at.roomId)
          relay = at.relayRoomId
        }
      } catch {
        // Full or gone: any room will do.
      }
    }
    if (!room) {
      const found = await bloxity.resolveServerEndpoint()
      room = await client(found.endpoint).joinOrCreate('world')
      relay = found.relayRoomId
    }
    this.invite = this.rejoin = ''
    this.report(room, relay)
    return room
  }
  // Friends are invited into the room reported here. Each player's own matchmaking may name a
  // different relay for the same server, and Boxity groups players by the exact text, so
  // switch to the directory's name for the room as soon as it is listed.
  private report(room: Room, relay: string): void {
    const tell = (key: string): void => bloxity.updateRoom((this.key = key))
    tell(relay ? `${relay}~${room.roomId}` : room.roomId)
    let listed = false
    for (const wait of [2500, 5000, 10000]) {
      setTimeout(async () => {
        if (listed || this.room !== room) return
        const key = await bloxity.canonicalRoomKey(room.roomId)
        if (!key || this.room !== room) return
        listed = true
        tell(key)
      }, wait)
    }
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
  ad(token: string): void {
    this.room?.send('ad', { token })
  }
  // Tells the room something only when it differs from last time.
  tell(type: 'move' | 'look' | 'base', message: object): void {
    if (!this.room) return
    const json = JSON.stringify(message)
    if (this.sent[type] === json) return
    this.sent[type] = json
    this.room.send(type, message)
  }
  // Everybody else in the room, and which plot is ours.
  others(fn: (p: Other, id: string) => void): number {
    const players = (this.room?.state as any)?.players
    const me = players?.get?.(this.room!.sessionId)
    if (!me) return -1
    players.forEach((p: Other, id: string) => id !== this.room!.sessionId && fn(p, id))
    return me.plot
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
