/* Cookie-free GoatCounter, loaded only when a site code is configured and Do Not Track is off. */
(() => {
  const me = document.currentScript;
  const code = me?.dataset.code;
  const dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  if (!code || dnt || !/^[a-z0-9-]+$/i.test(code)) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
  document.head.append(s);
})();
