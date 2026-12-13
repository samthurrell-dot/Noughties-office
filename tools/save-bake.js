// Run in the page after ?bake=N has finished: posts the four layers and layout.json to
// tools/receive.py (port 8615), which writes them into bake/.
(async () => {
  const b = window.__bake;
  for (const k of ['lamps', 'sky', 'sun', 'mon', 'lava']) await fetch('http://127.0.0.1:8615/' + k + '.png', { method: 'POST', body: b.png(k) });
  const info = { hash: b.hash, skyScale: b.skyScale || 1, samples: b.samples, seconds: Math.round(b.ms / 1000), texels: b.texels, date: new Date().toISOString().slice(0, 10) };
  await fetch('http://127.0.0.1:8615/layout.json', { method: 'POST', body: JSON.stringify(info, null, 1) });
  return 'saved ' + JSON.stringify(info);
})()
