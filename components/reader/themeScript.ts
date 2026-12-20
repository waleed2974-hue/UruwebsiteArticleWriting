// Runs in <head> before first paint, and is called again whenever a setting changes.
export const themeScript = `(function(){var d=document.documentElement;window.__applyReader=function(s){
["font","line","spacing","width","theme","align"].forEach(function(k){s[k]?d.setAttribute("data-"+k,s[k]):d.removeAttribute("data-"+k)});
["ruler","focus","underline","cursor","motion"].forEach(function(k){s[k]===true?d.setAttribute("data-"+k,"on"):s[k]===false&&k==="motion"?d.setAttribute("data-"+k,"off"):d.removeAttribute("data-"+k)});
s.size?(d.style.setProperty("--reader-size",s.size/16+"rem"),d.style.setProperty("--reader-px",s.size)):(d.style.removeProperty("--reader-size"),d.style.removeProperty("--reader-px"))};
try{window.__applyReader(JSON.parse(localStorage.getItem("reader-settings")||"{}"))}catch(e){}})()`;
