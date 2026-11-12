// Aircraft types. Prices are typical market (not list) values in USD.
// units: cabin floor area measured in economy seats at 30" pitch, eco abreast.
// newAvail: can be ordered/leased new. usedFrom/usedTo: build years seen on the used market.
window.BY_DATA = window.BY_DATA || {};
BY_DATA.aircraft = [
  // id, maker, name, cat, maxSeats, units, abreast, aisles, rangeKm, speed, fuelKgH, price(M), runwayM, maintH, newAvail, usedFrom, usedTo, length(m), span(m)
  { id: 'AT76', maker: 'ATR', name: 'ATR 72-600', cat: 'turboprop', maxSeats: 78, units: 72, abreast: 4, aisles: 1, range: 1500, speed: 510, fuel: 720, price: 24, runway: 1300, maintH: 520, newAvail: true, used: [2011, 2022], length: 27.2, span: 27.1, delivery: 60 },
  { id: 'DH8D', maker: 'De Havilland', name: 'Dash 8-400', cat: 'turboprop', maxSeats: 90, units: 80, abreast: 4, aisles: 1, range: 2000, speed: 640, fuel: 980, price: 26, runway: 1400, maintH: 610, newAvail: false, used: [2003, 2019], length: 32.8, span: 28.4, delivery: 0 },
  { id: 'CRJ9', maker: 'Bombardier', name: 'CRJ900', cat: 'regional', maxSeats: 90, units: 84, abreast: 4, aisles: 1, range: 2900, speed: 820, fuel: 1550, price: 24, runway: 1800, maintH: 760, newAvail: false, used: [2003, 2020], length: 36.2, span: 24.9, delivery: 0 },
  { id: 'E175', maker: 'Embraer', name: 'E175', cat: 'regional', maxSeats: 88, units: 84, abreast: 4, aisles: 1, range: 3700, speed: 830, fuel: 1560, price: 29, runway: 1650, maintH: 740, newAvail: true, used: [2006, 2022], length: 31.7, span: 26.0, delivery: 75 },
  { id: 'E295', maker: 'Embraer', name: 'E195-E2', cat: 'regional', maxSeats: 146, units: 132, abreast: 4, aisles: 1, range: 4800, speed: 830, fuel: 1820, price: 37, runway: 1750, maintH: 820, newAvail: true, used: [2019, 2024], length: 41.5, span: 35.1, delivery: 90 },
  { id: 'BCS3', maker: 'Airbus', name: 'A220-300', cat: 'narrow', maxSeats: 160, units: 145, abreast: 5, aisles: 1, range: 6200, speed: 830, fuel: 1980, price: 41, runway: 1900, maintH: 880, newAvail: true, used: [2017, 2024], length: 38.7, span: 35.1, delivery: 100 },
  { id: 'B712', maker: 'Boeing', name: '717-200', cat: 'narrow', maxSeats: 117, units: 110, abreast: 5, aisles: 1, range: 3800, speed: 810, fuel: 2350, price: 22, runway: 1700, maintH: 980, newAvail: false, used: [1999, 2006], length: 37.8, span: 28.4, delivery: 0 },
  { id: 'A320', maker: 'Airbus', name: 'A320ceo', cat: 'narrow', maxSeats: 180, units: 168, abreast: 6, aisles: 1, range: 5700, speed: 830, fuel: 2550, price: 46, runway: 2100, maintH: 1020, newAvail: false, used: [2000, 2019], length: 37.6, span: 35.8, delivery: 0 },
  { id: 'A20N', maker: 'Airbus', name: 'A320neo', cat: 'narrow', maxSeats: 194, units: 172, abreast: 6, aisles: 1, range: 6300, speed: 833, fuel: 2180, price: 55, runway: 2100, maintH: 960, newAvail: true, used: [2016, 2024], length: 37.6, span: 35.8, delivery: 110 },
  { id: 'A21N', maker: 'Airbus', name: 'A321neo', cat: 'narrow', maxSeats: 244, units: 214, abreast: 6, aisles: 1, range: 7400, speed: 833, fuel: 2520, price: 64, runway: 2300, maintH: 1080, newAvail: true, used: [2017, 2024], length: 44.5, span: 35.8, delivery: 130 },
  { id: 'A21X', maker: 'Airbus', name: 'A321XLR', cat: 'narrow', maxSeats: 220, units: 206, abreast: 6, aisles: 1, range: 8700, speed: 833, fuel: 2600, price: 72, runway: 2400, maintH: 1110, newAvail: true, used: [2024, 2026], length: 44.5, span: 35.8, delivery: 160 },
  { id: 'B738', maker: 'Boeing', name: '737-800', cat: 'narrow', maxSeats: 189, units: 168, abreast: 6, aisles: 1, range: 5400, speed: 842, fuel: 2560, price: 44, runway: 2200, maintH: 1010, newAvail: false, used: [1999, 2019], length: 39.5, span: 35.8, delivery: 0 },
  { id: 'B38M', maker: 'Boeing', name: '737 MAX 8', cat: 'narrow', maxSeats: 200, units: 172, abreast: 6, aisles: 1, range: 6500, speed: 839, fuel: 2170, price: 53, runway: 2200, maintH: 950, newAvail: true, used: [2017, 2024], length: 39.5, span: 35.9, delivery: 120 },
  { id: 'B752', maker: 'Boeing', name: '757-200', cat: 'narrow', maxSeats: 239, units: 200, abreast: 6, aisles: 1, range: 7200, speed: 850, fuel: 3350, price: 30, runway: 2100, maintH: 1350, newAvail: false, used: [1990, 2004], length: 47.3, span: 38.1, delivery: 0 },
  { id: 'B763', maker: 'Boeing', name: '767-300ER', cat: 'wide', maxSeats: 351, units: 268, abreast: 7, aisles: 2, range: 11000, speed: 850, fuel: 4800, price: 52, runway: 2700, maintH: 1900, newAvail: false, used: [1990, 2014], length: 54.9, span: 47.6, delivery: 0 },
  { id: 'A333', maker: 'Airbus', name: 'A330-300', cat: 'wide', maxSeats: 440, units: 330, abreast: 8, aisles: 2, range: 11700, speed: 871, fuel: 5700, price: 78, runway: 2700, maintH: 2150, newAvail: false, used: [1998, 2019], length: 63.7, span: 60.3, delivery: 0 },
  { id: 'A339', maker: 'Airbus', name: 'A330-900neo', cat: 'wide', maxSeats: 460, units: 340, abreast: 8, aisles: 2, range: 13300, speed: 871, fuel: 5100, price: 118, runway: 2700, maintH: 2050, newAvail: true, used: [2018, 2024], length: 63.7, span: 64.0, delivery: 170 },
  { id: 'B789', maker: 'Boeing', name: '787-9', cat: 'wide', maxSeats: 420, units: 352, abreast: 9, aisles: 2, range: 14000, speed: 903, fuel: 5400, price: 148, runway: 2800, maintH: 2200, newAvail: true, used: [2014, 2024], length: 62.8, span: 60.1, delivery: 180 },
  { id: 'B78X', maker: 'Boeing', name: '787-10', cat: 'wide', maxSeats: 440, units: 396, abreast: 9, aisles: 2, range: 11900, speed: 903, fuel: 5900, price: 165, runway: 2900, maintH: 2350, newAvail: true, used: [2018, 2024], length: 68.3, span: 60.1, delivery: 190 },
  { id: 'A359', maker: 'Airbus', name: 'A350-900', cat: 'wide', maxSeats: 440, units: 374, abreast: 9, aisles: 2, range: 15000, speed: 903, fuel: 5800, price: 158, runway: 2800, maintH: 2300, newAvail: true, used: [2015, 2024], length: 66.8, span: 64.8, delivery: 190 },
  { id: 'A35K', maker: 'Airbus', name: 'A350-1000', cat: 'wide', maxSeats: 480, units: 430, abreast: 9, aisles: 2, range: 16100, speed: 903, fuel: 6700, price: 182, runway: 3000, maintH: 2550, newAvail: true, used: [2018, 2024], length: 73.8, span: 64.8, delivery: 210 },
  { id: 'A346', maker: 'Airbus', name: 'A340-600', cat: 'wide', maxSeats: 475, units: 420, abreast: 8, aisles: 2, range: 14400, speed: 881, fuel: 8900, price: 40, runway: 3100, maintH: 3100, newAvail: false, used: [2002, 2011], length: 75.4, span: 63.5, delivery: 0 },
  { id: 'B77W', maker: 'Boeing', name: '777-300ER', cat: 'wide', maxSeats: 550, units: 470, abreast: 10, aisles: 2, range: 13600, speed: 892, fuel: 7600, price: 120, runway: 3100, maintH: 2700, newAvail: false, used: [2004, 2020], length: 73.9, span: 64.8, delivery: 0 },
  { id: 'B779', maker: 'Boeing', name: '777-9', cat: 'wide', maxSeats: 426, units: 520, abreast: 10, aisles: 2, range: 13500, speed: 905, fuel: 7000, price: 215, runway: 3100, maintH: 2650, newAvail: true, used: [2026, 2026], length: 76.7, span: 71.8, delivery: 260 },
  { id: 'MD11', maker: 'McDonnell Douglas', name: 'MD-11', cat: 'wide', maxSeats: 410, units: 360, abreast: 9, aisles: 2, range: 12600, speed: 876, fuel: 8200, price: 32, runway: 3000, maintH: 3300, newAvail: false, used: [1991, 2000], length: 61.6, span: 51.7, delivery: 0 },
  { id: 'B744', maker: 'Boeing', name: '747-400', cat: 'jumbo', maxSeats: 660, units: 520, abreast: 10, aisles: 2, range: 13400, speed: 913, fuel: 10900, price: 48, runway: 3200, maintH: 3900, newAvail: false, used: [1990, 2005], length: 70.7, span: 64.4, delivery: 0 },
  { id: 'B748', maker: 'Boeing', name: '747-8I', cat: 'jumbo', maxSeats: 605, units: 560, abreast: 10, aisles: 2, range: 14300, speed: 917, fuel: 9600, price: 135, runway: 3200, maintH: 3500, newAvail: false, used: [2012, 2017], length: 76.3, span: 68.4, delivery: 0 },
  { id: 'A388', maker: 'Airbus', name: 'A380-800', cat: 'jumbo', maxSeats: 853, units: 760, abreast: 10, aisles: 2, range: 14800, speed: 903, fuel: 12500, price: 110, runway: 3000, maintH: 4800, newAvail: false, used: [2008, 2020], length: 72.7, span: 79.8, delivery: 0 },
];

// Storage yards ("boneyards") where retired aircraft are parked.
BY_DATA.boneyards = [
  { id: 'VCV', name: 'Southern California Logistics', city: 'Victorville, CA', lat: 34.5975, lon: -117.3830, climate: 'High desert' },
  { id: 'MHV', name: 'Mojave Air & Space Port', city: 'Mojave, CA', lat: 35.0594, lon: -118.1519, climate: 'High desert' },
  { id: 'MZJ', name: 'Pinal Airpark', city: 'Marana, AZ', lat: 32.5106, lon: -111.3253, climate: 'Sonoran desert' },
  { id: 'ROW', name: 'Roswell Air Center', city: 'Roswell, NM', lat: 33.3016, lon: -104.5306, climate: 'Desert' },
  { id: 'TEV', name: 'Teruel Airport', city: 'Teruel, Spain', lat: 40.4127, lon: -1.2177, climate: 'Dry plateau' },
  { id: 'LDE', name: 'Tarbes–Lourdes–Pyrénées', city: 'Tarbes, France', lat: 43.1787, lon: -0.0064, climate: 'Temperate' },
  { id: 'ASP', name: 'Asia Pacific Aircraft Storage', city: 'Alice Springs, Australia', lat: -23.8067, lon: 133.9022, climate: 'Outback' },
  { id: 'GBA', name: 'Cotswold Airport', city: 'Kemble, UK', lat: 51.6681, lon: -2.0569, climate: 'Temperate' },
];

// Factory cabins offered with new / leased aircraft (Y pitch, products).
BY_DATA.defaultCabins = {
  turboprop: { Y: { n: 0, product: 'Y30' } },
  regional:  { J: { n: 8, product: 'JR' }, Y: { n: 0, product: 'Y31' } },
  narrow:    { J: { n: 12, product: 'JR' }, Y: { n: 0, product: 'Y30' } },
  wide:      { J: { n: 30, product: 'JL' }, W: { n: 24, product: 'W38' }, Y: { n: 0, product: 'Y31' } },
  jumbo:     { F: { n: 8, product: 'FO' }, J: { n: 52, product: 'JL' }, W: { n: 40, product: 'W38' }, Y: { n: 0, product: 'Y31' } },
};
