import * as bloxity from '../bloxity.js'
import { AD_REWARD } from '../hole/balance'
import { freeMoney } from '../hole/game'
import type { Menu } from './menu'
import type { Session } from './session'

// Rewarded ads and the Cash Crate video item, offered in the shop. Signed in: the server
// verifies the ad's token and says when to claim. Guests (nothing saved): claimed at once.
export function installAds(session: Session, menu: Menu, toast: (text: string) => void): void {
  let videosNeeded = 0
  let watched = 0
  const ads: NonNullable<Menu['ads']> = {
    available: false,
    get reward() {
      return freeMoney(session.save.layer) * AD_REWARD.video
    },
    get crate() {
      return freeMoney(session.save.layer) * AD_REWARD.crate
    },
    video: null,
    busy: false,
    watch(kind) {
      if (ads.busy) return
      ads.busy = true
      menu.refreshSoon()
      void (kind === 'money' ? bloxity.showRewarded('free-money') : bloxity.watchItem('cash-crate')).then((r: { status: string; reason?: string; rewardToken?: string }) => {
        ads.busy = false
        menu.refreshSoon()
        if (r.status !== 'completed') return toast(r.status === 'denied' ? 'No more videos for now' : 'No reward this time')
        if (session.signedIn) return session.net.ad(r.rewardToken ?? '')
        if (kind === 'money') claim(false)
        else if (++watched >= videosNeeded) {
          watched = 0
          claim(true)
          count(0, videosNeeded)
        } else count(watched, videosNeeded)
      })
    },
  }
  const claim = (crate: boolean): void => void session.do({ do: 'bonus', crate })
  const count = (n: number, of: number): void => {
    videosNeeded = of
    ads.video = { n, of }
    menu.refreshSoon()
  }
  session.net.onAdOk = claim
  session.net.onVideo = count
  menu.ads = ads
  // The SDK learns from the portal a moment after start whether ads can play here.
  const check = (): void => {
    ads.available = bloxity.adsAvailable()
    if (!ads.available) return
    void bloxity.videoConfig().then((config: any) => {
      const item = config?.items?.find((i: any) => i.id === 'cash-crate' && i.enabled !== false)
      if (item) count(watched, item.videos)
    })
    clearInterval(timer)
  }
  const timer = window.setInterval(check, 5000)
  window.setTimeout(check, 1500)
}
