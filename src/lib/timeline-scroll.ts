/** Where "now" lands when the timeline opens, as a fraction of the screen height. */
export const NOW_AT = 0.38;

/**
 * Runs in <head> on direct loads of /timeline, so a slow phone opens at "now"
 * instead of jumping there after the app loads.
 */
export const TIMELINE_SCROLL_SCRIPT = `(function(){if(location.pathname!=="/timeline"||!window.MutationObserver)return;var o=new MutationObserver(function(){var n=document.querySelector("[data-timeline-now]");if(!n||n.closest("[hidden]"))return;o.disconnect();var y=window.scrollY+n.getBoundingClientRect().top-window.innerHeight*${NOW_AT};if(y>0)window.scrollTo(0,y)});o.observe(document.documentElement,{childList:true,subtree:true});setTimeout(function(){o.disconnect()},8000)})()`;
