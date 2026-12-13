/* Sample data for the demo. Names of areas are real Bengaluru places; lot details, prices and counts are illustrative. */
window.NILLU_DATA = {
  lots: [
    { id: 'rhr', name: 'Rest House Rd multi-level', area: 'Brigade Road', type: 'MLCP', car: 18, bike: 42, carRate: 30, bikeRate: 15, walk: 4, covered: true, ev: true, x: 52, y: 44, rating: 4.7, gate: 'ANPR' },
    { id: 'mus', name: 'Museum Rd office basement', area: 'Brigade Road', type: 'Office', car: 7, bike: 16, carRate: 40, bikeRate: 20, walk: 6, covered: true, ev: false, x: 34, y: 30, rating: 4.5, gate: 'QR' },
    { id: 'fp', name: 'Freedom Park MLCP', area: 'Gandhinagar', type: 'City MLCP', car: 212, bike: 300, carRate: 30, bikeRate: 15, walk: 12, covered: true, ev: true, x: 16, y: 22, rating: 4.3, gate: 'ANPR' },
    { id: 'hotel', name: 'St Mark’s hotel lot', area: 'St Mark’s Road', type: 'Hotel', car: 5, bike: 0, carRate: 60, bikeRate: 0, walk: 5, covered: false, ev: false, x: 68, y: 26, rating: 4.8, gate: 'QR' },
    { id: 'church', name: 'Church Street', area: 'Church Street', type: 'Street', car: 0, bike: 0, carRate: 40, bikeRate: 20, walk: 2, covered: false, ev: false, x: 60, y: 62, rating: 3.9, gate: '—', full: true },
    { id: 'garuda', name: 'Magrath Rd mall', area: 'Ashok Nagar', type: 'Mall', car: 64, bike: 90, carRate: 50, bikeRate: 25, walk: 9, covered: true, ev: true, x: 80, y: 74, rating: 4.4, gate: 'FASTag' },
    { id: 'apt', name: 'Richmond Town apartments', area: 'Richmond Town', type: 'Apartment', car: 3, bike: 6, carRate: 25, bikeRate: 10, walk: 11, covered: true, ev: false, x: 40, y: 82, rating: 4.9, gate: 'QR' }
  ],
  zones: ['MG Road & Brigade Road', 'Koramangala & HSR', 'Indiranagar', 'Whitefield & ORR', 'Gandhinagar & Chickpet', 'Metro park-and-ride'],
  plates: ['KA 05 MX 2291', 'KA 01 HB 7710', 'KA 03 NC 4402', 'KA 51 AF 0918', 'KA 04 JT 5531', 'KA 02 ML 8847', 'KA 53 EZ 1204', 'KA 41 P 6620', 'KA 05 KE 3390', 'KA 03 MW 7781'],
  people: ['Ananya R.', 'Karthik S.', 'Meera N.', 'Rohit K.', 'Divya P.', 'Imran A.', 'Sneha V.', 'Arjun M.', 'Lakshmi H.', 'Vikram T.']
};
