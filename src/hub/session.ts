import { subscribeAuth } from '../bloxity.js'
import { Game, newSave, readSave, sumOf } from '../hole/game'
import type { Command, DiveOutcome, Save } from '../hole/game'
import { Net } from './net'
import type { Sent } from './net'

// The player's game (hole/game.ts) with everything around it: the clock and the
// server. A command is done here at once and then sent; the server repeats it on
// its own save and has the last word.
//   signed in: progress lives on the server only. Nothing is written in the
//              browser. What the server has not confirmed yet waits in `queue`.
//   guest:     progress lasts as long as the page, and is not saved anywhere.

const TICK = 20 // s
const QUEUE_MOST = 300 // more than this unconfirmed and we wait for the server's save instead

const fresh = (): Save => newSave(Date.now(), Math.floor(Math.random() * 2 ** 32))

export class Session {
  readonly game: Game
  readonly net: Net
  last: DiveOutcome | null = null // how the latest dive was judged
  onMoved: () => void = () => {}
  onBoard: (rows: { name: string; depth: number }[]) => void = () => {}
  onTrouble: (text: string) => void = () => {}
  private who = '' // Bloxity id, '' = guest
  private loaded = false // the server's save for `who` has arrived
  private skew = 0 // server clock minus ours, ms
  private queue: Sent[] = []
  private tickIn = TICK

  constructor() {
    this.game = new Game(fresh())
    this.game.on((e) => (e.type === 'dive' || e.type === 'leg') && (this.last = e.result))
    this.net = new Net({
      save: (save, at, why) => this.fromServer(save, at, why),
      guest: (at) => this.setClock(at),
      ok: (seq, sum) => this.confirm(seq, sum),
      back: () => {
        // Whatever got lost on the way goes again; the server skips what it knows.
        for (const q of this.queue) this.net.command(q)
      },
      offline: () => this.onTrouble('Your save cannot be reached. Trying again.'),
      moved: () => this.onMoved(),
      board: (rows) => this.onBoard(rows),
    })
    // Dev only: /?user=ann plays as that account on a local server.
    const tester = import.meta.env.DEV ? new URLSearchParams(location.search).get('user') : null
    if (tester) this.signIn(tester, `dev:${tester}`)
    else subscribeAuth((s: { ready: boolean; user: any }) => {
      if (s.ready) this.signIn(String(s.user?._id ?? s.user?.id ?? s.user?.userId ?? ''))
    })
  }

  get save(): Save {
    return this.game.save
  }
  get signedIn(): boolean {
    return !!this.who
  }
  // The time the rules go by, ms.
  now(): number {
    return Date.now() + this.skew
  }
  private setClock(server: number): void {
    this.skew = server - Date.now()
  }

  private signIn(id: string, devToken = ''): void {
    if (id !== this.who) {
      this.who = id
      this.loaded = false
      this.queue = []
      this.game.replace(fresh()) // never one account's progress under another
    }
    this.net.identify(id, devToken)
  }

  // Does it, sends it. null = done, otherwise why not.
  do(c: Command): string | null {
    const at = this.now()
    const no = this.game.run(c, at)
    if (no) return no
    if (this.who && this.loaded) {
      const sent: Sent = { seq: this.save.seq, at: this.save.at > at ? this.save.at : at, c, sum: sumOf(this.save) }
      this.queue.push(sent)
      if (this.queue.length > QUEUE_MOST) this.queue.shift()
      if (this.net.ready) this.net.command(sent)
    }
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
    if (why === 'loaded' && this.loaded && waiting.length && waiting[0].seq === theirs.seq + 1 && waiting[waiting.length - 1].seq === this.save.seq) {
      this.queue = waiting
      for (const q of waiting) this.net.command(q)
      return
    }
    if (why !== 'loaded') console.warn('[session] corrected by the server:', why)
    this.loaded = true
    this.queue = []
    this.game.replace(theirs)
  }

  update(dt: number): void {
    if ((this.tickIn -= dt) > 0) return
    this.tickIn = TICK
    this.do({ do: 'tick' })
  }
}
