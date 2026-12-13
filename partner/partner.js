/* Partner console shell: sidebar, sector switcher, sector-specific copy. */
(function () {
  var S = {
    mall: { venue: 'Hebbal Central Mall', place: 'Hebbal · 3 levels · 1,200 bays', slots: 1200, passName: 'Tenant & staff passes', passWho: 'Tenants', kpi3: 'Validated by shops', mod: 'Peak-day fast lane', modDesc: 'Pre-booked visitors use Lane 3. Saturday queue on the service road: 0.' },
    office: { venue: 'Bellandur Tech Park · Tower B', place: 'Outer Ring Road · 2 basements · 640 bays', slots: 640, passName: 'Employee parking', passWho: 'Employees', kpi3: 'Released to public', mod: 'After-hours release', modDesc: 'From 7 pm, 210 unused staff bays open to public bookings.' },
    apartment: { venue: 'Lakeview Residency', place: 'HSR Layout · RWA · 46 spare bays', slots: 46, passName: 'Resident & neighbour passes', passWho: 'Residents', kpi3: 'RWA share earned', mod: 'Committee approvals', modDesc: '3 spare bays waiting for RWA approval before going live.' },
    city: { venue: 'Gandhinagar MLCP', place: 'City corporation · 4 levels · 512 bays', slots: 512, passName: 'Park-and-ride passes', passWho: 'Commuters', kpi3: 'Cash reconciled', mod: 'Shift reconciliation', modDesc: 'Morning shift: UPI ₹38,420 · cash ₹2,180 · difference ₹0.' }
  };
  var sector = nillu.store.get('sector', 'mall');
  var cur = document.body.getAttribute('data-screen');
  var I = {
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    price: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 4h10M7 9h10M7 4c5 0 5 5 0 5l8 11"/></svg>',
    pass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 6v12M12 10h5M12 14h3"/></svg>',
    gate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V8M4 9h16"/><circle cx="4" cy="8" r="1.5"/></svg>',
    pay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
    rep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>'
  };
  var NAV = [['dashboard', 'index.html', 'Dashboard', I.dash], ['bookings', 'bookings.html', 'Bookings', I.book, '4'], ['pricing', 'pricing.html', 'Pricing', I.price], ['passes', 'passes.html', 'Passes', I.pass], ['gates', 'gates.html', 'Gates & staff', I.gate], ['payouts', 'payouts.html', 'Payouts', I.pay], ['reports', 'reports.html', 'Reports', I.rep]];
  var side = document.getElementById('side');
  if (side) {
    side.innerHTML = '<a class="brand" href="index.html">nillu<i>.</i><span>Partner</span></a>' +
      '<div class="grp">Venue</div><div style="padding:0 10px"><b style="display:block;font-size:14.5px;line-height:1.25">' + S[sector].venue + '</b><span class="mono mute" style="font-size:11px">' + S[sector].place + '</span></div>' +
      '<div class="grp">Manage</div><nav>' + NAV.map(function (n) { return '<a href="' + n[1] + '"' + (n[0] === cur ? ' class="cur" aria-current="page"' : '') + '>' + n[3] + n[2] + (n[4] ? '<span class="n">' + n[4] + '</span>' : '') + '</a>'; }).join('') + '</nav>' +
      '<div class="grp">Private owners</div><nav><a href="host.html">' + I.phone + 'Host phone app</a></nav>' +
      '<div class="foot"><span class="av">R</span><span style="font-size:13.5px;line-height:1.2"><b>Rekha M.</b><br><span class="mute">Parking manager</span></span></div>';
  }
  var sel = document.getElementById('sector');
  if (sel) {
    sel.value = sector;
    sel.addEventListener('change', function () { nillu.store.set('sector', sel.value); document.body.style.transition = 'opacity .25s'; document.body.style.opacity = '0'; setTimeout(function () { location.reload(); }, 250); });
  }
  window.ptn = { sector: sector, S: S[sector], all: S };
  document.querySelectorAll('[data-s]').forEach(function (el) { var k = el.getAttribute('data-s'); if (S[sector][k] != null) el.textContent = S[sector][k]; });
})();
