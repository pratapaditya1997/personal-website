import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const MEASUREMENT_ID = import.meta.env.VITE_GA_ID;
const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'];

// Delay after `load` before waiting for idle, so GA stays outside the
// initial Lighthouse trace on this lightweight page.
const LOAD_DELAY_MS = 3500;

let ga = null;
let loadFailed = false;
let loadScheduled = false;
const pendingPages = [];

const sendPageview = (page) => {
  ga.send({ hitType: 'pageview', page });
};

const loadAnalytics = async () => {
  try {
    const { default: ReactGA } = await import('react-ga4');
    ReactGA.initialize(MEASUREMENT_ID);
    ga = ReactGA;
    pendingPages.splice(0).forEach(sendPageview);
  } catch {
    // Analytics blocked or failed to load; stop queueing and never break the app over it.
    loadFailed = true;
    pendingPages.length = 0;
  }
};

// Defer gtag.js until shortly after the page is idle or the user first
// interacts, whichever comes first, so it stays off the critical path.
const scheduleLoad = () => {
  if (loadScheduled) return;
  loadScheduled = true;

  const hasIdleCallback = 'requestIdleCallback' in window;
  let delayTimer;
  let idleHandle;
  let triggered = false;

  const trigger = () => {
    if (triggered) return;
    triggered = true;
    window.removeEventListener('load', whenLoaded);
    INTERACTION_EVENTS.forEach((event) => window.removeEventListener(event, trigger));
    if (delayTimer !== undefined) clearTimeout(delayTimer);
    if (idleHandle !== undefined) window.cancelIdleCallback(idleHandle);
    loadAnalytics();
  };

  INTERACTION_EVENTS.forEach((event) =>
    window.addEventListener(event, trigger, { once: true, passive: true })
  );

  function whenLoaded() {
    if (triggered) return;
    delayTimer = setTimeout(() => {
      delayTimer = undefined;
      if (hasIdleCallback) idleHandle = window.requestIdleCallback(trigger, { timeout: 2000 });
      else trigger();
    }, LOAD_DELAY_MS);
  }

  if (document.readyState === 'complete') whenLoaded();
  else window.addEventListener('load', whenLoaded, { once: true });
};

const trackPageview = (page) => {
  if (!MEASUREMENT_ID || loadFailed) return;
  if (ga) {
    sendPageview(page);
    return;
  }
  // Skip consecutive duplicates (e.g. StrictMode running the effect twice on mount).
  if (pendingPages[pendingPages.length - 1] !== page) pendingPages.push(page);
  scheduleLoad();
};

const AnalyticsTracker = () => {
  const location = useLocation();

  useEffect(() => {
    trackPageview(location.pathname);
  }, [location]);

  return null; // It renders nothing visually
};

export default AnalyticsTracker;
