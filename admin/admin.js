/* Admin console shell */
(function () {
  var cur = document.body.getAttribute('data-screen');
  var I = {
    ov: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 4"/></svg>',
    pt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/></svg>',
    lot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/></svg>',
    sup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    fin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'
  };
  var NAV = [['overview', 'index.html', 'City overview', I.ov], ['partners', 'partners.html', 'Partner approvals', I.pt, '5'], ['lots', 'lots.html', 'Lots', I.lot], ['support', 'support.html', 'Refunds & disputes', I.sup, '3'], ['finance', 'finance.html', 'Finance', I.fin]];
  var side = document.getElementById('side');
  if (side) side.innerHTML = '<a class="brand" href="index.html">nillu<i>.</i><span>Ops</span></a><div class="grp">Bengaluru</div><nav>' +
    NAV.map(function (n) { return '<a href="' + n[1] + '"' + (n[0] === cur ? ' class="cur" aria-current="page"' : '') + '>' + n[3] + n[2] + (n[4] ? '<span class="n">' + n[4] + '</span>' : '') + '</a>'; }).join('') +
    '</nav><div class="grp">Cities</div><nav><a href="#" onclick="nToast(\'Next city: Hyderabad (phase 3)\');return false">Hyderabad <span class="n" style="background:#2C2C28;color:#A8A59D">soon</span></a></nav>' +
    '<div class="foot" style="border-color:#2C2C28"><span class="av">D</span><span style="font-size:13.5px;line-height:1.2"><b>Dibya</b><br><span class="mute">Founder · admin</span></span></div>';
  // command palette
  var pal = document.createElement('div'); pal.className = 'modal'; pal.setAttribute('role', 'dialog'); pal.setAttribute('aria-label', 'Command palette');
  pal.innerHTML = '<div class="box" style="padding:12px"><input id="palq" placeholder="Jump to a lot, partner, plate or booking…" style="width:100%;border:0;background:transparent;color:inherit;font-size:18px;padding:12px;outline:0"><div id="palr" style="border-top:1px solid #2C2C28;padding-top:6px"></div></div>';
  document.body.appendChild(pal);
  var items = [['Go to partner approvals', 'partners.html'], ['Go to refunds & disputes', 'support.html'], ['Go to finance', 'finance.html'], ['Lot · Rest House Rd multi-level', 'lots.html'], ['Partner · Hebbal Central Mall', '../partner/index.html'], ['Plate · KA 05 MX 2291', 'support.html']];
  function list(q) { document.getElementById('palr').innerHTML = items.filter(function (i) { return i[0].toLowerCase().indexOf(q.toLowerCase()) > -1; }).map(function (i) { return '<a href="' + i[1] + '" style="display:block;padding:10px 12px;border-radius:10px;text-decoration:none">' + i[0] + '</a>'; }).join(''); }
  function open() { pal.classList.add('on'); list(''); setTimeout(function () { document.getElementById('palq').focus(); }, 50); }
  document.addEventListener('keydown', function (e) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); } if (e.key === 'Escape') pal.classList.remove('on'); });
  pal.addEventListener('click', function (e) { if (e.target === pal) pal.classList.remove('on'); });
  pal.addEventListener('input', function (e) { list(e.target.value); });
  var ck = document.querySelector('.cmdk'); if (ck) { ck.style.cursor = 'pointer'; ck.addEventListener('click', open); }
})();
