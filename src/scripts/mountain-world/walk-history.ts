/**
 * Leave the manuscript or object on the previous history entry. Back
 * opens its original URL, Forward dismisses it over the current 3D pose.
 * Never replay a walk, download a movie or start a performance on popstate.
 */
export function walkFromPage(){
  if(!/^#(?:folio|cabinet)\//.test(location.hash))return;
  try{
    history.pushState(null,'',location.pathname+location.search);
  }catch{
    // In a storage-restricted web view the walk still takes precedence.
    try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  }
}
