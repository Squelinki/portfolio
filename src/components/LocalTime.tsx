import { useSyncExternalStore } from 'react';
import { site } from '../content';

const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: site.timeZone, hour: '2-digit', minute: '2-digit' });

const subscribe = (onTick: () => void) => {
  const id = window.setInterval(onTick, 15000);
  return () => window.clearInterval(id);
};
const now = () => formatter.format(new Date());
/** The pre-rendered HTML carries no time (it would be the build's); the browser fills it in. */
const atBuild = () => '';

/** Local time in the time zone set in the CMS (content/site.json), refreshed every 15 seconds. */
export function LocalTime({ className = '' }: { className?: string }) {
  const time = useSyncExternalStore(subscribe, now, atBuild);
  return <time className={`tabular-nums ${className}`}>{time}</time>;
}
