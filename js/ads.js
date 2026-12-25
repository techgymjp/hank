// Google AdMob の広告。Android アプリのときだけ動き、Web 版では何もしない。
// techgymjp/jet-fighter の js/ads.js と同じ作り（ES モジュールにしただけ）
import { AD_MODE } from './build-info.js?v=b5757cecc0';
import { hold } from './audio.js?v=b5757cecc0';

const UNITS = {
  // Google 公式のテスト用
  test: { interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917', banner: 'ca-app-pub-3940256099942544/9214589741' },
  // 本番。空の種類は出さない（アプリ ID は android の strings.xml）
  production: { interstitial: 'ca-app-pub-6411535997477460/1344524068', rewarded: 'ca-app-pub-6411535997477460/2618398083', banner: 'ca-app-pub-6411535997477460/5398630788' },
};
const RETRY_MS = 20000;
const cap = globalThis.Capacitor;
export const native = !!cap?.isNativePlatform?.();
export const plugins = native ? cap.Plugins : {};
const AdMob = plugins.AdMob, testing = AD_MODE !== 'production', ids = UNITS[testing ? 'test' : 'production'];

let ready = false;            // 初期化と同意確認が済み、広告を頼んでよい
let showing = false, waiter = null, privacyRequired = false;
const slots = {
  inter: { loaded: false, pending: null, id: ids.interstitial, load: () => AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: testing }) },
  reward: { loaded: false, pending: null, id: ids.rewarded, load: () => AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: testing }) },
};
export const isShowing = () => showing;
export const needsPrivacyOptions = () => privacyRequired;
export const rewardReady = () => ready && !showing && slots.reward.loaded;

/** 先読みする。失敗したら少し待って再挑戦する */
function prepare(kind) {
  const s = slots[kind];
  if (!ready || !s.id || s.loaded || s.pending) return;
  s.pending = s.load().then(() => { s.loaded = true; }, () => { setTimeout(() => prepare(kind), RETRY_MS); }).finally(() => { s.pending = null; });
}
function open(kind, show) {
  showing = true; slots[kind].loaded = false; updateBanner(); hold(true);
  return new Promise(resolve => { waiter = resolve; show().catch(() => close(kind, false)); });
}
function close(kind, result) {
  if (!showing) return;
  showing = false; hold(false); setTimeout(updateBanner, 100); prepare(kind);   // バナーは、次の画面へ移ってから出し入れする
  const w = waiter; waiter = null; w?.(result);
}
/** 全画面広告。閉じられたら resolve する。読み込めていなければ、待たせずにすぐ先へ進む */
export const showInterstitial = () => !ready || showing || !slots.inter.loaded ? Promise.resolve() : open('inter', () => AdMob.showInterstitial());
/** リワード広告。最後まで見たら true */
export const showRewarded = () => !rewardReady() ? Promise.resolve(false) : open('reward', () => AdMob.showRewardVideoAd());
/** 同意した内容をあとから変えるための Google のフォーム */
export const showPrivacyOptions = () => AdMob?.showPrivacyOptionsForm().catch(() => {});

// ---- バナー。トップ・遊び方・ポーズ・結果だけに出す。高さぶんの余白を CSS の --banner-h で空ける ----
let wanted = false, created = false, visible = false, height = 0;
const space = () => { document.documentElement.style.setProperty('--banner-h', (visible ? height : 0) + 'px'); };
function updateBanner() {
  if (!ready || !ids.banner) return;
  const on = wanted && !showing;
  if (on === visible) return;
  visible = on; space();
  if (on && !created) {
    created = true;
    AdMob.showBanner({ adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: testing }).catch(() => { created = visible = false; space(); });
  } else if (on) AdMob.resumeBanner().catch(() => {});
  else if (created) AdMob.hideBanner().catch(() => {});
}
export function setBanner(on) { wanted = on; updateBanner(); }

async function init() {
  try { await AdMob.initialize({ initializeForTesting: testing }); } catch { return; }
  // EU・英国などの同意確認。確認自体が失敗したときは、同意が要らない地域とみなして続ける
  try {
    let c = await AdMob.requestConsentInfo();
    if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await AdMob.showConsentForm();
    ready = c.canRequestAds !== false; privacyRequired = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch { ready = true; }
  let earned = false;
  const on = (name, f) => AdMob.addListener(name, f);
  on('bannerAdSizeChanged', i => { height = i?.height || 0; space(); });
  on('bannerAdFailedToLoad', () => { height = 0; space(); });
  on('interstitialAdDismissed', () => close('inter')); on('interstitialAdFailedToShow', () => close('inter'));
  on('onRewardedVideoAdShowed', () => { earned = false; }); on('onRewardedVideoAdReward', () => { earned = true; });
  on('onRewardedVideoAdDismissed', () => close('reward', earned)); on('onRewardedVideoAdFailedToShow', () => close('reward', false));
  prepare('inter'); prepare('reward'); updateBanner();
}
export const started = AdMob ? init() : Promise.resolve();
