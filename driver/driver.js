/* Driver app shell: presenter panel, notes and tab bar. */
(function () {
  var SCREENS = [
    ['home', 'index.html', 'Home', 'Search where you’re going. Car or bike, now or later.', ['Bike is one tap away: about 7 in 10 Bengaluru vehicles are two-wheelers.', 'Kannada, English and Hindi from the first screen.']],
    ['results', 'results.html', 'Map results', 'Live lots near the destination with free spots, price and walking time.', ['Pins drop in by price; full lots are greyed out.', 'The sheet slides up and snaps to the best match.']],
    ['lot', 'lot.html', 'Lot details', 'Live availability, rules, amenities and the price for your time window.', ['Price updates as you change duration.', 'Gate type tells the driver how they will get in.']],
    ['checkout', 'checkout.html', 'Checkout', 'Confirm vehicle and pay by UPI. The slot is held for 15 minutes past start.', ['One tap UPI. No cash, no haggling.', 'GST receipt on WhatsApp.']],
    ['pass', 'pass.html', 'Live pass', 'QR and plate entry, live timer, extend and directions.', ['Countdown ring updates every second.', 'Extend in 30-minute steps from anywhere.']],
    ['bookings', 'bookings.html', 'Bookings', 'Upcoming and past bookings with receipts.', ['Receipts downloadable for expense claims.']],
    ['passes', 'passes.html', 'Monthly passes', 'Metro park-and-ride, office and resident passes on UPI Autopay.', ['Resident permits under the draft 2026 rules may cost ₹15–25k a year; a nearby pass is the alternative.']],
    ['profile', 'profile.html', 'Profile', 'Vehicles, payment methods, language and help.', ['Language switch is instant.']]
  ];
  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    pass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 6v12M12 10h5M12 14h3"/></svg>',
    me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
  };
  var TABS = [['home', 'index.html', 'Home', ICON.home], ['results', 'results.html', 'Map', ICON.map], ['bookings', 'bookings.html', 'Bookings', ICON.book], ['passes', 'passes.html', 'Passes', ICON.pass], ['profile', 'profile.html', 'Profile', ICON.me]];
  var cur = document.body.getAttribute('data-screen');
  var tabCur = { lot: 'results', checkout: 'results', pass: 'bookings' }[cur] || cur;

  var pres = document.getElementById('presenter');
  if (pres) {
    var me = SCREENS.filter(function (s) { return s[0] === cur; })[0] || SCREENS[0];
    var h = '<span class="kick mono up">Nillu · Driver app</span><h1>' + me[2] + '</h1><p>' + me[3] + '</p><ol>';
    SCREENS.forEach(function (s) { h += '<li><a href="' + s[1] + '"' + (s[0] === cur ? ' class="cur" aria-current="page"' : '') + '>' + s[2] + '</a></li>'; });
    pres.innerHTML = h + '</ol>';
    var notes = document.getElementById('notes');
    if (notes) notes.innerHTML = '<b>Why it matters</b>' + me[4].map(function (n) { return '<p style="margin:0 0 10px">' + n + '</p>'; }).join('') + '<b>Tip</b><p style="margin:0">Click through the phone. Everything is live.</p>';
  }
  var tabs = document.getElementById('tabs');
  if (tabs) tabs.innerHTML = TABS.map(function (t) { return '<a href="' + t[1] + '"' + (t[0] === tabCur ? ' class="cur" aria-current="page"' : '') + '>' + t[3] + t[2] + '</a>'; }).join('');

  // shared booking state
  window.drv = {
    get: function () { return nillu.store.get('booking', { lot: 'rhr', hours: 2, vehicle: 'car', plate: 'KA 05 MX 2291' }); },
    set: function (patch) { var b = drv.get(); for (var k in patch) b[k] = patch[k]; nillu.store.set('booking', b); return b; },
    lot: function (id) { return NILLU_DATA.lots.filter(function (l) { return l.id === (id || drv.get().lot); })[0] || NILLU_DATA.lots[0]; },
    price: function (lot, b) { var r = b.vehicle === 'bike' ? lot.bikeRate : lot.carRate; return r * b.hours; }
  };
})();
