import { MAP_SHARE_PARAM, MAP_STORAGE_KEY } from './map-state'

/**
 * The script body the map page runs before first paint: it marks
 * <html data-map> as "shared" when the page opens a share link (?m=), "own"
 * when this browser holds marks, or "none". The page is prerendered empty;
 * map.css uses the mark to show the shared notice and to keep the "Start your
 * map" sentence from flashing before the reader's own figures arrive. When
 * home is not the default it also sets <html data-map-home>: the list, which
 * is sorted by distance from home, stays hidden until it is re-sorted.
 */
export function mapPrepaintScript(defaultHome: string): string {
  return `try{var d=document.documentElement,v='none',h=null,q=new URLSearchParams(location.search).get(${JSON.stringify(MAP_SHARE_PARAM)});if(q){v='shared';var m=/~h:([A-Z]{3})/.exec(q);h=m&&m[1]}else{var s=JSON.parse(localStorage.getItem(${JSON.stringify(MAP_STORAGE_KEY)})||'null');if(s){h=s.home;if((s.been&&s.been.length)||(s.want&&s.want.length))v='own'}}d.dataset.map=v;if(h&&h!==${JSON.stringify('__DEF__')})d.dataset.mapHome=h}catch(e){document.documentElement.dataset.map='none'}`.replace('__DEF__', defaultHome)
}
