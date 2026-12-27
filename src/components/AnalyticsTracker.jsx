import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const MEASUREMENT_ID = import.meta.env.VITE_GA_ID;
const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'];

let ga = null;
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
    // Analytics blocked or failed to load; never break the app over it.
  }
};

// Defer gtag.js until the browser is idle or the user first interacts,
// whichever comes first, so it stays off the critical rendering path.
const scheduleLoad = () => {
  if (loadScheduled) return;
  loadScheduled = true;

  let idleHandle;
  let triggered = false;
  const trigger = () => {
    if (triggered) return;
    triggered = true;
    window.removeEventListener('load', whenLoaded);
    INTERACTION_EVENTS.forEach((event) => window.removeEventListener(event, trigger));
    if (window.cancelIdleCallback) window.cancelIdleCallback(idleHandle);
    else clearTimeout(idleHandle);
    loadAnalytics();
  };

  INTERACTION_EVENTS.forEach((event) =>
    window.addEventListener(event, trigger, { once: true, passive: true })
  );

  function whenLoaded() {
    if (triggered) return;
    idleHandle = window.requestIdleCallback
      ? window.requestIdleCallback(trigger, { timeout: 5000 })
      : setTimeout(trigger, 3000);
  }

  if (document.readyState === 'complete') whenLoaded();
  else window.addEventListener('load', whenLoaded, { once: true });
};

const trackPageview = (page) => {
  if (!MEASUREMENT_ID) return;
  if (ga) {
    sendPageview(page);
    return;
  }
  pendingPages.push(page);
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
