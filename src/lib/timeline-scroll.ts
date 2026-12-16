/** Where "now" lands when the timeline opens: this far down the screen. */
export const NOW_AT = 0.38;

/**
 * Runs in <head> on direct loads of /timeline. When the streamed timeline is
 * put in place, it scrolls "now" into view before the first paint, so a slow
 * phone doesn't show the morning first and then jump once the app's code has
 * loaded. In-app tab switches use the same target from timeline.tsx.
 */
export const TIMELINE_SCROLL_SCRIPT = `(function(){if(location.pathname!=="/timeline"||!window.MutationObserver)return;var o=new MutationObserver(function(){var n=document.querySelector("[data-timeline-now]");if(!n||n.closest("[hidden]"))return;o.disconnect();var y=window.scrollY+n.getBoundingClientRect().top-window.innerHeight*${NOW_AT};if(y>0)window.scrollTo(0,y)});o.observe(document.documentElement,{childList:true,subtree:true});setTimeout(function(){o.disconnect()},8000)})()`;
