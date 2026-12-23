import { subscribeAuth } from '../bloxity.js'
import { Game, fromOldSaves, newSave, readSave, sumOf } from '../hole/game'
import type { Command, DiveOutcome, Save } from '../hole/game'
import { Net } from './net'
import type { Sent } from './net'

// The player's game (hole/game.ts) with everything around it: the clock, the
// place it is kept and the server. A command is done here at once and then sent;
// the server repeats it on its own save and has the last word.
//   signed in: the server's save counts. What it has not confirmed yet waits in
//              `queue`, also through a reload or an offline spell.
//   guest, or no server: the browser's save counts. It moves to the account the
//              first time somebody signs in who has none.

const GUEST_KEY = 'hole.save'
const USER_KEY = 'hole.user'
const OLD_KEYS = ['hub.progress', 'hub.farm']
const LAZY: ReadonlySet<Command['do']> = new Set<Command['do']>(['tick', 'rep'])
const TICK = 20 // s
const QUEUE_MOST = 300 // more than this unconfirmed and we wait for the server's save instead

const read = (key: string): any => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null // blocked storage or a broken save
  }
}
const write = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be blocked in an embedded frame.
  }
}

export class Session {
  readonly game: Game
  readonly net: Net
  last: DiveOutcome | null = null // how the latest dive was judged
  onMoved: () => void = () => {}
  onBoard: (rows: { name: string; depth: number }[]) => void = () => {}
  onTrouble: (text: string) => void = () => {}
  private who = '' // Bloxity id, '' = guest
  private skew = 0 // server clock minus ours, ms
  private queue: Sent[] = []
  private unsaved = false
  private tickIn = TICK

  constructor() {
    const now = Date.now()
    const seed = Math.floor(Math.random() * 2 ** 32)
    const kept = readSave(read(GUEST_KEY), now) ?? fromOldSaves(read(OLD_KEYS[0]), read(OLD_KEYS[1]), now, seed)
    this.game = new Game(kept ?? newSave(now, seed))
    this.game.on((e) => e.type === 'dive' && (this.last = e.result))
    this.net = new Net({
      save: (save, at, why) => this.fromServer(save, at, why),
      fresh: (at) => {
        // First time on this account: it gets what was played here.
        this.setClock(at)
        this.queue = []
        this.net.adopt(this.game.save)
      },
      guest: (at) => this.setClock(at),
      ok: (seq, sum) => this.confirm(seq, sum),
      back: () => {
        // Whatever got lost on the way goes again; the server skips what it knows.
        for (const q of this.queue) this.net.command(q)
      },
      offline: () => this.onTrouble('Your save cannot be reached. Playing on; trying again.'),
      moved: () => this.onMoved(),
      board: (rows) => this.onBoard(rows),
    })
    // Dev only: /?user=ann plays as that account on a local server.
    const tester = import.meta.env.DEV ? new URLSearchParams(location.search).get('user') : null
    if (tester) this.signIn(tester)
    else subscribeAuth((s: { ready: boolean; user: any }) => {
      if (s.ready) this.signIn(String(s.user?.id ?? s.user?.userId ?? s.user?._id ?? ''))
    })
    window.addEventListener('pagehide', () => this.keep())
    document.addEventListener('visibilitychange', () => document.hidden && this.keep())
  }

  get save(): Save {
    return this.game.save
  }
  // The time the rules go by, ms.
  now(): number {
    return Date.now() + this.skew
  }
  private setClock(server: number): void {
    this.skew = server - Date.now()
  }

  private signIn(id: string): void {
    if (id !== this.who) {
      this.keep()
      this.who = id
      this.queue = []
      if (id) {
        // What this account did here last, until the server answers.
        const mine = read(USER_KEY)
        const save = mine?.who === id ? readSave(mine.save, Date.now()) : null
        if (save) {
          this.queue = Array.isArray(mine.queue) ? mine.queue : []
          this.game.replace(save)
        }
      } else {
        const save = readSave(read(GUEST_KEY), Date.now())
        if (save) this.game.replace(save)
      }
    }
    this.net.identify(id)
  }

  // Does it, keeps it, sends it. null = done, otherwise why not.
  do(c: Command): string | null {
    const at = this.now()
    const no = this.game.run(c, at)
    if (no) return no
    if (this.who) {
      const sent: Sent = { seq: this.save.seq, at: this.save.at > at ? this.save.at : at, c, sum: sumOf(this.save) }
      this.queue.push(sent)
      if (this.net.ready) this.net.command(sent)
    }
    if (LAZY.has(c.do)) this.unsaved = true
    else this.keep()
    return null
  }

  private confirm(seq: number, sum: string): void {
    const i = this.queue.findIndex((q) => q.seq === seq)
    if (i < 0) return
    const mine = this.queue[i].sum
    this.queue.splice(0, i + 1)
    if (mine !== sum) {
      console.warn('[session] the server sees it differently; taking its save')
      this.net.sync()
    }
  }

  private fromServer(save: Save, at: number, why: string): void {
    this.setClock(at)
    const theirs = readSave(save, at)
    if (!theirs) return
    const waiting = this.queue.filter((q) => q.seq > theirs.seq)
    // It is only behind: the rest is still on its way from here.
    if ((why === 'loaded' || why === 'adopted') && waiting.length && waiting.length <= QUEUE_MOST && waiting[0].seq === theirs.seq + 1 && waiting[waiting.length - 1].seq === this.save.seq) {
      this.queue = waiting
      for (const q of waiting) this.net.command(q)
      return
    }
    if (why === 'adopted' && theirs.seq === this.save.seq && !waiting.length) return this.keep()
    if (why !== 'loaded' && why !== 'adopted') console.warn('[session] corrected by the server:', why)
    this.queue = []
    this.game.replace(theirs)
    this.keep()
  }

  private keep(): void {
    this.unsaved = false
    if (this.who) write(USER_KEY, { who: this.who, save: this.save, queue: this.queue.slice(-QUEUE_MOST) })
    else write(GUEST_KEY, this.save)
  }

  update(dt: number): void {
    if ((this.tickIn -= dt) > 0) return
    this.tickIn = TICK
    this.do({ do: 'tick' })
    if (this.unsaved) this.keep()
  }
}
