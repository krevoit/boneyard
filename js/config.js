// Boneyard — central tunables. Economy, timing and presentation constants live here.
window.BY = window.BY || {};

BY.CONFIG = {
  version: 1,
  saveKey: 'boneyard.save.v1',
  startDate: Date.UTC(2027, 0, 4, 6, 0, 0), // Mon 4 Jan 2027 06:00 UTC

  // Simulation speed: game hours advanced per real second. Normal = a 1-hour flight takes 10 real minutes.
  speeds: [
    { id: 0, label: 'Pause', rate: 0, hint: 'Paused' },
    { id: 1, label: 'Normal', rate: 1 / 600, hint: '1 game hour = 10 min' },
    { id: 2, label: 'Fast', rate: 1 / 60, hint: '1 game hour = 1 min' },
    { id: 3, label: 'Faster', rate: 0.1, hint: '1 game hour = 10 s' },
    { id: 4, label: 'Fastest', rate: 0.5, hint: '1 game hour = 2 s' },
  ],
  defaultSpeed: 1,
  simStepHours: 0.25,
  awayRate: 1 / 600,       // game hours per real second while the tab is closed (Normal speed)
  awayCapHours: 24 * 14,   // catch up at most two game weeks

  difficulties: {
    comfortable: { label: 'Comfortable', cash: 90e6, note: 'Room to experiment' },
    standard:    { label: 'Standard',    cash: 50e6, note: 'The intended challenge' },
    shoestring:  { label: 'Shoestring',  cash: 22e6, note: 'One old jet and a dream' },
  },

  // Economy
  fuelPriceStart: 0.78,  // USD per kg
  fuelPriceMin: 0.52,
  fuelPriceMax: 1.25,
  hqWeekly: 45000,
  overheadWeekly: { turboprop: 9000, regional: 13000, narrow: 24000, wide: 52000, jumbo: 70000 },
  storageWeekly: 3500,
  pilotHourly: { turboprop: 260, regional: 330, narrow: 470, wide: 720, jumbo: 780 },
  cabinCrewHourly: 52,
  paxFee: 7,          // per departing passenger, scaled by slot level
  landingBase: 280,   // per departure, plus per-seat component
  landingPerSeat: 3.1,
  navPerKm: 0.55,
  turnaroundH: { turboprop: 0.55, regional: 0.65, narrow: 0.8, wide: 1.6, jumbo: 2.0 },
  taxiH: 0.4,          // block time overhead per leg
  condPerCycle: 0.0009,
  condPerHour: 0.00028,
  autoMaintThreshold: 0.58,
  maintCheckDays: 1,
  maintCheckCostPct: 0.025,
  restoreTarget: 0.86,
  retrofitDays: 0.25,
  retrofitLabor: 60000,
  leaseMonthlyPct: 0.0086,
  leaseDeliveryDays: 0.5,
  orderDelayScale: 0.12,  // factory delivery days are scaled by this
  contractorDays: [1.5, 4], // hired restoration crews: min..max game days
  orderDepositPct: 0.25,
  sellFactor: 0.9,
  baseLoanRate: 0.055,

  // Slots: purchase price per weekly slot (one departure + one arrival) by slot level.
  slotPrice: [0, 45000, 260000, 1100000],
  slotSellBack: 0.7,
  slotPoolL3: 21, // weekly slots on offer at the most constrained airports

  loungeCost: 2.4e6,
  loungeWeekly: 26000,

  // Demand model
  demandK: 230,
  outsideOption: 0.32,
  elasticity: { Y: 1.65, W: 1.25, J: 0.95, F: 0.65 },
  qualityPower: 2.2,

  // Presentation
  colors: {
    gold: '#f5c35b',
    good: '#4ade80',
    bad: '#f87171',
    warn: '#fbbf24',
  },
  classes: ['F', 'J', 'W', 'Y'],
  className: { F: 'First', J: 'Business', W: 'Premium Economy', Y: 'Economy' },
  classShort: { F: 'First', J: 'Business', W: 'Premium', Y: 'Economy' },
  classColor: { F: '#e8c47c', J: '#8fb3ff', W: '#7ad7c4', Y: '#c9ced8' },

  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  satelliteLabels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
};
