const emptyProperty = (address = '') => ({
  address, listPrice: null, listingStatus: null, existingBedrooms: null,
  existingBathrooms: null, squareFeet: null, lotSize: null, stories: null,
  yearBuilt: null, daysOnMarket: null, propertyType: null, hoaPresence: null,
  hoaFee: null, annualPropertyTax: null, assessedValue: null,
  lastSalePrice: null, lastSaleDate: null, parking: null, garageSpaces: null,
  latitude: null, longitude: null,
});

let activeProperty = emptyProperty();
let propertySource = 'Needs Verification';
let propertyRetrievedAt = null;

const DEFAULTS = {
  existingBedrooms: 3, targetBedrooms: 7, existingBathrooms: 2, targetBathrooms: 3,
  parkingCapacity: 4, renovationBudget: 65000, furnitureBudget: 18000,
  renovationContingency: 10, sharedSpaceImpact: 'Moderate', legalBedrooms: '',
  rentEntryMode: 'average', monthlyRent: 1100, occupancy: 92, ancillaryIncome: 100,
  vacancyGap: 14, averageStay: 12, propertyTaxes: 8200, insurance: 3600,
  utilities: 12000, internet: 1200, cleaning: 4800, houseServices: 2400,
  management: 8, maintenance: 5, capex: 3, marketingMode: 'annual',
  marketingAnnual: 1800, marketingPercent: 0, purchaseMethod: 'cash', purchasePrice: 425000,
  downPayment: 85000, loanAmount: 340000, interestRate: 7, amortizationYears: 30,
  loanTermYears: 30, piOverrideEnabled: 'no', monthlyPIOverride: 2262,
  closingCosts: 12000, otherAcquisitionCosts: 3500, renovationMonths: 3,
  leaseUpMonths: 4, stabilizationMonth: 7,
};

const uiState = {
  roomRents: Array(DEFAULTS.targetBedrooms).fill(DEFAULTS.monthlyRent),
  propertyEditing: false, propertyConfirmed: false, stabilizationAuto: true,
  scenarioRooms: [1, 5, 7], anchorRatings: ['Operator Review Required', 'Operator Review Required', 'Operator Review Required', 'Needs Review'],
};

const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value) || 0);
const percentNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false });
export const formatPercent = (value) => `${percentNumber.format(Number(value) || 0)}%`;
// Keep the exact entered rate for subsequent recalculations, including after printing.
const exactRates = new WeakMap();
export const inputValue = input => exactRates.get(input) ?? input.value;
export function displayRate(input) {
  if (!input.matches('input[data-rate]') || !input.value) return;
  const raw = inputValue(input);
  exactRates.set(input, raw);
  const formatted = percentNumber.format(Number(raw));
  if (input.value !== formatted) input.value = formatted;
}
const percent = formatPercent;
const num = (value) => Number(value) || 0;

const propertyFormats = {
  listPrice: 'currency', hoaFee: 'currency', annualPropertyTax: 'currency',
  assessedValue: 'currency', lastSalePrice: 'currency',
  existingBedrooms: 'count', existingBathrooms: 'decimal-count', stories: 'count',
  daysOnMarket: 'count', garageSpaces: 'count', yearBuilt: 'year',
  squareFeet: 'square-feet', lotSize: 'square-feet', latitude: 'coordinate', longitude: 'coordinate',
};

export function formatPropertyValue(key, value) {
  if (value === null || value === undefined || value === '') return 'Not reported';
  const type = propertyFormats[key] || 'text';
  if (type === 'text') return String(value);
  if (type === 'currency') return money(value);
  if (type === 'year') return new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 0 }).format(Number(value));
  if (type === 'coordinate') return new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 6 }).format(Number(value));
  if (type === 'square-feet') return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(Number(value))} sq ft`;
  return new Intl.NumberFormat('en-US', {
    useGrouping: Math.abs(Number(value)) >= 1000,
    maximumFractionDigits: type === 'decimal-count' ? 1 : 0,
  }).format(Number(value));
}

export function monthlyPrincipalInterest(principal, annualRate, amortizationYears) {
  const balance = num(principal);
  const periods = Math.max(1, num(amortizationYears) * 12);
  const rate = num(annualRate) / 100 / 12;
  if (!balance) return 0;
  return rate ? balance * rate * (1 + rate) ** periods / ((1 + rate) ** periods - 1) : balance / periods;
}

export function calculateDeal(values) {
  const target = Math.max(0, Math.floor(num(values.targetBedrooms)));
  const legal = Number(values.legalBedrooms);
  const legalUnknown = !String(values.legalBedrooms ?? '').trim() || !Number.isInteger(legal) || legal < 0;
  const rooms = legalUnknown ? target : Math.min(legal, target);
  const occupancyRate = num(values.occupancy) / 100;
  const scheduledMonthlyRoomRent = values.rentEntryMode !== 'average' && Array.isArray(values.roomRents)
    ? values.roomRents.slice(0, rooms).reduce((sum, rent) => sum + num(rent), 0)
    : rooms * num(values.monthlyRent);
  const averageMonthlyRent = rooms ? scheduledMonthlyRoomRent / rooms : 0;
  const grossMonthlyRevenue = scheduledMonthlyRoomRent + num(values.ancillaryIncome);
  const grossAnnualRevenue = grossMonthlyRevenue * 12;
  const effectiveRevenue = scheduledMonthlyRoomRent * 12 * occupancyRate + num(values.ancillaryIncome) * 12;
  const fixedExpenses = ['propertyTaxes', 'insurance', 'utilities', 'internet', 'cleaning', 'houseServices']
    .reduce((sum, key) => sum + num(values[key]), 0);
  const reservePercent = num(values.management) + num(values.maintenance) + num(values.capex);
  const reserveRate = reservePercent / 100;
  const marketingExpense = values.marketingMode === 'percent'
    ? effectiveRevenue * num(values.marketingPercent) / 100 : num(values.marketingAnnual);
  const annualOperatingExpenses = fixedExpenses + effectiveRevenue * reserveRate + marketingExpense;
  const annualCashFlowBeforeDebt = effectiveRevenue - annualOperatingExpenses;
  const renovationCapital = num(values.renovationBudget);
  const furnitureCapital = num(values.furnitureBudget);
  const contingencyAmount = renovationCapital * num(values.renovationContingency) / 100;
  const financed = values.purchaseMethod === 'financed';
  const purchasePrice = num(values.purchasePrice);
  const downPayment = financed ? num(values.downPayment) : purchasePrice;
  const loanAmount = financed ? num(values.loanAmount || Math.max(0, purchasePrice - downPayment)) : 0;
  const monthlyPI = financed
    ? (values.piOverrideEnabled === 'yes' ? num(values.monthlyPIOverride) : monthlyPrincipalInterest(loanAmount, values.interestRate, values.amortizationYears)) : 0;
  const annualDebtService = monthlyPI * 12;
  const annualCashFlowAfterDebt = annualCashFlowBeforeDebt - annualDebtService;
  const totalCashDeployed = downPayment + num(values.closingCosts) + renovationCapital + furnitureCapital + num(values.otherAcquisitionCosts) + contingencyAmount;
  const returnBeforeDebt = totalCashDeployed ? annualCashFlowBeforeDebt / totalCashDeployed * 100 : 0;
  const returnAfterDebt = totalCashDeployed ? annualCashFlowAfterDebt / totalCashDeployed * 100 : 0;
  const variableMarketing = values.marketingMode === 'percent';
  const contribution = (100 - (reservePercent
    + (variableMarketing ? num(values.marketingPercent) : 0))) / 100;
  const annualFixedWithMarketing = fixedExpenses + (variableMarketing ? 0 : marketingExpense);
  const shortfall = annualFixedWithMarketing - num(values.ancillaryIncome) * 12 * contribution;
  const requiredRevenue = contribution > 0 ? Math.max(0, shortfall / contribution) : null;
  const breakEvenRent = requiredRevenue !== null && rooms && occupancyRate > 0
    ? requiredRevenue / (rooms * 12 * occupancyRate) : null;
  const roomRevenueAtFullOccupancy = scheduledMonthlyRoomRent * 12;
  const breakEvenOccupancy = requiredRevenue !== null && roomRevenueAtFullOccupancy > 0
    ? Number((requiredRevenue / roomRevenueAtFullOccupancy * 100).toPrecision(14)) : null;
  const breakEvenStatus = breakEvenOccupancy === null
    ? (shortfall > 0 ? 'Unattainable' : 'Undefined')
    : (breakEvenOccupancy > 100 ? 'Infeasible' : 'Feasible');
  const renovationMonths = Math.max(0, num(values.renovationMonths));
  const leaseUpMonths = Math.max(0, num(values.leaseUpMonths));
  const requestedMonth = num(values.stabilizationMonth) || renovationMonths + leaseUpMonths;
  const stabilizationMonth = Math.max(renovationMonths + 1, requestedMonth);
  const operatingMonths = Math.max(0, 12 - renovationMonths);
  const stabilizedMonths = Math.min(operatingMonths, Math.max(0, 13 - stabilizationMonth));
  const leaseUpOperatingMonths = Math.max(0, operatingMonths - stabilizedMonths);
  const leaseUpFactor = leaseUpMonths ? 0.5 : 1;
  const year1Revenue = effectiveRevenue / 12 * (stabilizedMonths + leaseUpOperatingMonths * leaseUpFactor);
  const year1OperatingExpenses = annualOperatingExpenses * operatingMonths / 12;
  const year1DebtService = annualDebtService;
  const year1CashFlow = year1Revenue - year1OperatingExpenses - year1DebtService;
  return {
    rooms, legalUnknown, breakEvenStatus, scheduledMonthlyRoomRent, averageMonthlyRent, grossMonthlyRevenue, grossAnnualRevenue,
    effectiveRevenue, fixedExpenses, reserveRate, marketingExpense, annualOperatingExpenses,
    annualCashFlowBeforeDebt, financed, downPayment, loanAmount, monthlyPI, annualDebtService,
    annualCashFlowAfterDebt, contingencyAmount, totalCashDeployed, returnBeforeDebt,
    returnAfterDebt, breakEvenRent, breakEvenOccupancy, stabilizationMonth, year1CashFlow,
    stabilizedAnnualCashFlow: financed ? annualCashFlowAfterDebt : annualCashFlowBeforeDebt,
  };
}

export function returnBand(value) {
  if (value >= 20) return { label: 'Green', className: 'return-green', note: '20% or greater' };
  if (value >= 5) return { label: 'Yellow', className: 'return-yellow', note: '5% to 19.99%' };
  return { label: 'Red', className: 'return-red', note: 'Below 5%' };
}

const TIP = {
  renovationContingency: 'Additional capital reserved for construction overruns, change orders, unexpected conditions, and scope adjustments.',
  sharedSpaceImpact: 'How much usable shared/common space is lost when creating the proposed bedroom count.',
  occupancy: 'The percentage of total available room-rental time expected to be occupied during the modeled year.',
  vacancyGap: 'Average number of days a room remains vacant between one resident leaving and the next resident beginning occupancy.',
  averageStay: 'Average length of occupancy across all rented rooms.',
  effectiveRevenue: 'Rooms × monthly rent × 12 × occupancy, plus annual ancillary income. Individual mode uses the sum of room rents.',
  management: 'Operating compensation modeled as a percentage of effective revenue.',
  maintenance: 'Ongoing maintenance allowance modeled as a percentage of effective revenue.',
  capex: 'Ongoing reserve for future capital replacements, separate from renovation contingency.',
  breakEvenRent: 'Average monthly room rent needed at selected occupancy before debt. Requires rooms, positive occupancy and a positive contribution margin.',
  breakEvenOccupancy: 'Occupancy needed to cover operating costs before debt, including ancillary income and percentage expenses. Above 100% is infeasible.',
  beforeDebt: 'Cash flow after operating expenses but before principal and interest.',
  afterDebt: 'Cash flow after operating expenses and principal and interest. Taxes and insurance remain operating costs.',
  stabilization: 'Renovation plus lease-up, no earlier than the first operating month. Enter a later month to override or clear to reset. Month 13 starts Year 2.',
};

const info = (text) => `<span class="info-tip" tabindex="0" aria-label="More information: ${text}">i<span role="tooltip">${text}</span></span>`;
const field = (key, label, type = 'number', suffix = '', options = '', tip = '') => `<label class="calc-field"><span>${label}${tip ? info(tip) : ''}</span>${type === 'select' ? `<select name="${key}">${options}</select>` : `<span class="input-shell"><input ${suffix === '%' ? 'data-rate ' : ''}name="${key}" type="${type}" value="${DEFAULTS[key]}" ${type === 'number' ? 'step="any"' : ''}>${suffix ? `<small>${suffix}</small>` : ''}</span>`}</label>`;
const outputCard = (label, value, note = '', tip = '') => `<article class="output-card"><span>${label}${tip ? info(tip) : ''}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ''}</article>`;
const pressureCard = (label, status, explanation) => `<article class="pressure-card"><div><h3>${label}</h3><span class="status-badge status-${status.toLowerCase().replace(' ', '-')}">${status}</span></div><p>${explanation}</p></article>`;

function propertyCard(key, label, value, status = propertySource) {
  const reported = value !== null && value !== undefined && value !== '';
  const displayed = formatPropertyValue(key, value);
  const inputType = propertyFormats[key] && propertyFormats[key] !== 'text' ? 'number' : 'text';
  const provenance = !reported ? 'Needs Verification' : uiState.propertyConfirmed ? 'User Confirmed' : status;
  return `<article class="property-fact" data-property="${key}"><div><span>${label}</span><strong>${displayed}</strong><input aria-label="Edit ${label}" name="property-${key}" type="${inputType}" value="${reported ? value : ''}" ${uiState.propertyEditing ? '' : 'hidden'}></div><small class="provenance ${provenance === 'Needs Verification' ? 'verify' : ''}">${provenance}</small></article>`;
}

function readValues() {
  const values = { ...DEFAULTS };
  document.querySelectorAll('.calculator-workspace [name]').forEach((input) => {
    values[input.name] = input.type === 'number' && input.name !== 'legalBedrooms' ? num(inputValue(input)) : input.value;
  });
  values.roomRents = values.rentEntryMode === 'individual' ? uiState.roomRents.slice(0, Math.max(0, num(values.targetBedrooms))) : null;
  return values;
}

function syncRoomRents(count, fallback) {
  const target = Math.max(0, Math.floor(num(count)));
  while (uiState.roomRents.length < target) uiState.roomRents.push(num(fallback));
  if (uiState.roomRents.length > target) uiState.roomRents.length = target;
}

function renderRoomRentFields(values, rooms) {
  const host = document.querySelector('#individual-room-rents');
  if (!host) return;
  if (!host.hidden && values.rentEntryMode === 'individual' && host.querySelectorAll('input').length === rooms) return;
  host.hidden = values.rentEntryMode !== 'individual';
  host.innerHTML = values.rentEntryMode === 'individual' ? `<p class="room-rent-heading">Individual monthly room rents</p><div class="room-rent-grid">${uiState.roomRents.slice(0, rooms).map((rent, index) => `<label class="calc-field"><span>Room ${index + 1}</span><span class="input-shell"><input name="roomRent-${index}" data-room-rent="${index}" type="number" min="0" step="any" value="${rent}"><small>$</small></span></label>`).join('')}</div>` : '';
}

export function scenarioMetrics(base, rooms, rent, occupancy, isLtr = false) {
  // LTR models whole units. Coliving alternatives share the property's room limits.
  const scenario = { ...base, roomRents: null, legalBedrooms: isLtr ? rooms : base.legalBedrooms,
    targetBedrooms: isLtr ? rooms : Math.min(rooms, num(base.targetBedrooms)),
    monthlyRent: rent, occupancy, ancillaryIncome: isLtr ? 0 : base.ancillaryIncome };
  if (isLtr) Object.assign(scenario, { renovationBudget: 0, furnitureBudget: 0, renovationContingency: 0, utilities: 0, internet: 0, cleaning: 0, houseServices: 1200 });
  return calculateDeal(scenario);
}

function occupancyLabel(r) {
  if (r.breakEvenOccupancy === null) return r.breakEvenStatus;
  const formatted = percent(r.breakEvenOccupancy);
  if (r.breakEvenStatus === 'Infeasible') return (formatted === '100%' ? '>100%' : formatted) + ' · Infeasible';
  return formatted;
}

const rentLabel = (r) => r.breakEvenRent === null ? 'N/A' : money(r.breakEvenRent);

function render() {
  const currentRoomInputs = document.querySelectorAll('[data-room-rent]');
  currentRoomInputs.forEach((input) => { uiState.roomRents[num(input.dataset.roomRent)] = num(input.value); });
  const values = readValues();
  syncRoomRents(values.targetBedrooms, values.monthlyRent);
  if (uiState.stabilizationAuto) values.stabilizationMonth = null;
  const stabilizationInput = document.querySelector('[name="stabilizationMonth"]');
  const result = calculateDeal(values);
  // Default conversion costs alone are not an acquisition basis.
  const canShowReturn = r => values.purchasePrice > 0 && r.totalCashDeployed > 0;
  const showReturn = (r, rate) => canShowReturn(r) ? percent(rate) : 'Incomplete';
  if (uiState.stabilizationAuto && document.activeElement !== stabilizationInput) stabilizationInput.value = result.stabilizationMonth;
  renderRoomRentFields(values, result.rooms);
  const averageInput = document.querySelector('[name="monthlyRent"]');
  averageInput.disabled = values.rentEntryMode === 'individual';
  averageInput.closest('label').hidden = averageInput.disabled;
  const roomNote = result.legalUnknown ? 'Hypothetical target • Legal bedroom count unverified' : 'Limited by target and legal bedrooms';

  document.querySelector('#revenue-outputs').innerHTML = [
    outputCard('Total Scheduled Monthly Room Rent', money(result.scheduledMonthlyRoomRent), `${result.rooms} modeled rooms · ${roomNote}`),
    outputCard('Average Monthly Rent Per Room', money(result.averageMonthlyRent)),
    outputCard('Gross Annual Revenue', money(result.grossAnnualRevenue)),
    outputCard('Effective Revenue After Occupancy', money(result.effectiveRevenue), 'Occupancy is the only vacancy adjustment', TIP.effectiveRevenue),
  ].join('');
  document.querySelector('#cost-outputs').innerHTML = [
    outputCard('Marketing / Placement Fees', money(result.marketingExpense)),
    outputCard('Annual Operating Expenses', money(result.annualOperatingExpenses)),
    outputCard('Annual Cash Flow Before Debt Service', money(result.annualCashFlowBeforeDebt), 'Taxes and insurance included once', TIP.beforeDebt),
  ].join('');
  document.querySelector('#capital-outputs').innerHTML = [
    outputCard('Renovation Contingency', money(result.contingencyAmount), 'Applied only to renovation'),
    outputCard('Loan Amount', result.financed ? money(result.loanAmount) : 'Cash purchase'),
    outputCard('Monthly Principal & Interest', result.financed ? money(result.monthlyPI) : 'Not applicable'),
    outputCard('Total Cash Deployed', money(result.totalCashDeployed)),
    outputCard('Annual Cash Flow After Debt Service', money(result.annualCashFlowAfterDebt), result.financed ? 'Principal and interest deducted once' : 'Same as before-debt cash flow for cash purchase', TIP.afterDebt),
    outputCard('Return on Cash Deployed Before Debt Service', showReturn(result, result.returnBeforeDebt), '', TIP.beforeDebt),
    outputCard('Return on Cash Invested After Debt Service', result.financed ? showReturn(result, result.returnAfterDebt) : 'Not applicable', '', TIP.afterDebt),
  ].join('');
  document.querySelector('#timeline-outputs').innerHTML = [
    outputCard('Year 1 Cash Flow', money(result.year1CashFlow), 'Reflects renovation and modeled lease-up'),
    outputCard('Stabilized Annual Cash Flow', money(result.stabilizedAnnualCashFlow), 'Annualized stabilized performance'),
    outputCard('Stabilization Month', `Month ${result.stabilizationMonth}`, !uiState.stabilizationAuto && values.stabilizationMonth < result.stabilizationMonth ? 'Adjusted to first operating month' : 'Clear the input for automatic timing', TIP.stabilization),
  ].join('');

  const bathRatio = values.targetBathrooms ? result.rooms / num(values.targetBathrooms) : 99;
  const parkingStatus = num(values.parkingCapacity) >= result.rooms ? 'Strong' : num(values.parkingCapacity) >= Math.ceil(result.rooms / 2) ? 'Needs Review' : 'Weak';
  const threshold = result.breakEvenOccupancy;
  const marginStatus = result.breakEvenStatus === 'Undefined' ? 'Needs Review'
    : result.breakEvenStatus !== 'Feasible' || threshold >= num(values.occupancy) ? 'Weak'
    : threshold <= 70 ? 'Strong' : threshold <= 85 ? 'Needs Review' : 'Weak';
  const marginNote = threshold === null
    ? `${result.breakEvenStatus} — no room revenue capacity or no positive contribution margin.`
    : threshold > 100 ? `${occupancyLabel(result)} at modeled rent and expenses, even at full occupancy.`
    : `Break-even occupancy is ${percent(threshold)}. ${threshold >= num(values.occupancy) ? 'No cushion at modeled occupancy.' : 'Modeled occupancy exceeds break-even.'}`;
  document.querySelector('#pressure-grid').innerHTML = [
    pressureCard('Anchor Fit', uiState.anchorRatings[0], `City evidence is currently interpreted as ${uiState.anchorRatings[0].toLowerCase()}; operator confirmation is required.`),
    pressureCard('Layout Fit', !result.rooms || result.legalUnknown || result.rooms < num(values.targetBedrooms) ? 'Needs Review' : 'Strong', `${result.rooms} modeled rooms. ${roomNote}.`),
    pressureCard('Parking Fit', !result.rooms ? 'Needs Review' : parkingStatus, `${result.rooms} modeled rooms with ${num(values.parkingCapacity)} available parking spaces.`),
    pressureCard('Bath Capacity', !result.rooms ? 'Needs Review' : bathRatio <= 2.5 ? 'Strong' : bathRatio <= 3.5 ? 'Needs Review' : 'Weak', !result.rooms ? 'No rooms modeled.' : `${bathRatio.toFixed(1)} modeled residents per bathroom.`),
    pressureCard('Conversion Complexity', values.sharedSpaceImpact === 'Significant' ? 'Weak' : values.sharedSpaceImpact === 'Moderate' ? 'Needs Review' : 'Strong', `${values.sharedSpaceImpact} shared-space impact; this qualitative judgment does not reduce revenue mathematically.`),
    pressureCard('Operating Burden', !result.rooms ? 'Needs Review' : result.rooms >= 9 ? 'Weak' : result.rooms >= 7 ? 'Needs Review' : 'Strong', !result.rooms ? 'No rooms modeled.' : `${result.rooms} rooms require ${result.rooms >= 7 ? 'more' : 'moderate'} turnover, service, and coordination capacity.`),
    pressureCard('Margin of Safety', marginStatus, marginNote),
  ].join('');

  const defaults = [
    { label: 'Traditional LTR', rooms: 1, rent: 2900, occupancy: 95, ltr: true },
    { rooms: uiState.scenarioRooms[1], rent: 1050, occupancy: 90 },
    { rooms: uiState.scenarioRooms[2], rent: 1100, occupancy: 92 },
  ];
  const scenarios = defaults.map((scenario, index) => {
    const rooms = num(document.querySelector(`[name="scenario-${index}-rooms"]`)?.value ?? scenario.rooms);
    const rent = num(document.querySelector(`[name="scenario-${index}-rent"]`)?.value ?? scenario.rent);
    const rate = document.querySelector(`[name="scenario-${index}-occupancy"]`);
    const occupancy = rate ? num(inputValue(rate)) : scenario.occupancy;
    if (index) uiState.scenarioRooms[index] = rooms;
    const comparison = scenarioMetrics(values, rooms, rent, occupancy, scenario.ltr);
    const label = index ? `${comparison.rooms}-Bedroom Coliving${comparison.legalUnknown ? ' (hypothetical)' : ''}` : scenario.label;
    return { ...scenario, label, rooms, rent, occupancy, result: comparison };
  });
  document.querySelector('#scenario-col-1').textContent = scenarios[1].label;
  document.querySelector('#scenario-col-2').textContent = scenarios[2].label;
  const editable = (key, suffix = '') => scenarios.map((scenario, index) => `<td><span class="table-input"><input ${suffix === '%' ? 'data-rate step="any" ' : ''}name="scenario-${index}-${key}" type="number" value="${scenario[key]}" aria-label="${index ? `Coliving alternative ${index}` : scenario.label} ${key}">${suffix}</span></td>`).join('');
  const metricRow = (label, formatter) => `<tr><th scope="row">${label}</th>${scenarios.map((scenario) => `<td>${formatter(scenario.result, scenario)}</td>`).join('')}</tr>`;
  // Preserve the active input and caret while recalculating comparison results.
  const table = document.querySelector('#scenario-body');
  if (!table.rows.length) {
    table.innerHTML = [
      `<tr class="scenario-edit-row"><th scope="row">Requested rooms / units</th>${editable('rooms')}</tr>`,
      `<tr class="scenario-edit-row"><th scope="row">Monthly rent</th>${editable('rent', '$')}</tr>`,
      `<tr class="scenario-edit-row"><th scope="row">Occupancy</th>${editable('occupancy', '%')}</tr>`,
    ].join('');
  }
  table.querySelectorAll('tr:not(.scenario-edit-row)').forEach(row => row.remove());
  table.insertAdjacentHTML('beforeend', [
    metricRow('Modeled rooms / units', (r) => r.rooms),
    metricRow('Total Cash Required', (r) => money(r.totalCashDeployed)),
    metricRow('Gross Annual Revenue', (r) => money(r.grossAnnualRevenue)),
    metricRow('Annual Operating Expenses', (r) => money(r.annualOperatingExpenses)),
    metricRow('Cash Flow Before Debt', (r) => money(r.annualCashFlowBeforeDebt)),
    metricRow('Cash Flow After Debt', (r) => money(r.annualCashFlowAfterDebt)),
    metricRow('Return After Debt', (r) => showReturn(r, r.financed ? r.returnAfterDebt : r.returnBeforeDebt)),
    metricRow('Break-even Rent Per Room', rentLabel),
    metricRow('Break-even Occupancy', occupancyLabel),
    metricRow('Operating Burden', (r, s) => !r.rooms ? 'N/A' : s.ltr ? 'Lower' : r.rooms >= 7 ? 'Higher' : 'Moderate'),
  ].join(''));

  const displayedReturn = result.financed ? result.returnAfterDebt : result.returnBeforeDebt;
  document.querySelector('#summary-grid').innerHTML = [
    outputCard('Total Cash Deployed', money(result.totalCashDeployed)), outputCard('Gross Annual Revenue', money(result.grossAnnualRevenue), roomNote),
    outputCard('Annual Operating Expenses', money(result.annualOperatingExpenses)), outputCard('Annual Cash Flow Before Debt Service', money(result.annualCashFlowBeforeDebt), '', TIP.beforeDebt),
    outputCard('Annual Cash Flow After Debt Service', money(result.annualCashFlowAfterDebt), '', TIP.afterDebt), outputCard('Year 1 Cash Flow', money(result.year1CashFlow)),
    outputCard('Stabilized Annual Cash Flow', money(result.stabilizedAnnualCashFlow)), outputCard('Stabilization Month', `Month ${result.stabilizationMonth}`, '', TIP.stabilization),
    outputCard(result.financed ? 'Return on Cash Invested After Debt Service' : 'Return on Cash Deployed Before Debt Service', showReturn(result, displayedReturn)),
    outputCard('Break-even Rent Per Room', rentLabel(result), '', TIP.breakEvenRent), outputCard('Break-even Occupancy', occupancyLabel(result), '', TIP.breakEvenOccupancy),
  ].join('');
  const callout = document.querySelector('#return-callout');
  if (canShowReturn(result)) {
    const band = returnBand(displayedReturn);
    callout.className = `return-callout ${band.className}`;
    callout.innerHTML = `<span>${band.label} return band</span><strong>${percent(displayedReturn)}</strong><small>${band.note} · ${result.financed ? 'After debt service' : 'Before debt service'}</small>`;
  } else {
    callout.className = 'return-callout';
    callout.innerHTML = '<span>Return unavailable</span><strong>—</strong><small>Enter a positive purchase price and verify cash invested in Financing / Capital.</small>';
  }
  updateConditionalFields(values);
}

function anchorCard(title, rating, fact, source, freshness, why, index) {
  const ratings = ['Operator Review Required', 'Not Evaluated', 'Strong', 'Needs Review', 'Weak'];
  return `<article class="anchor-evidence"><div class="anchor-evidence-head"><h3>${title}</h3><label><span>Interpretation</span><select data-anchor-rating="${index}">${ratings.map((option) => `<option${rating === option ? ' selected' : ''}>${option}</option>`).join('')}</select></label></div><dl><div><dt>Fact</dt><dd>${fact}</dd></div><div><dt>Source</dt><dd>${source}</dd></div><div><dt>Freshness</dt><dd>${freshness}</dd></div><div><dt>Why it matters</dt><dd>${why}</dd></div></dl><p class="anchor-caveat">Presence can strengthen the demand thesis; absence or poor access can weaken it. Confirm or override the interpretation above.</p></article>`;
}

function renderPropertyGrid() {
  document.querySelector('#property-grid').innerHTML = [
    propertyCard('address', 'Address', activeProperty.address, 'User Confirmed'), propertyCard('listPrice', 'List Price', activeProperty.listPrice),
    propertyCard('listingStatus', 'Listing Status', activeProperty.listingStatus), propertyCard('existingBedrooms', 'Existing Bedrooms', activeProperty.existingBedrooms),
    propertyCard('existingBathrooms', 'Existing Bathrooms', activeProperty.existingBathrooms), propertyCard('squareFeet', 'Square Feet', activeProperty.squareFeet),
    propertyCard('lotSize', 'Lot Size', activeProperty.lotSize), propertyCard('stories', 'Stories', activeProperty.stories),
    propertyCard('yearBuilt', 'Year Built', activeProperty.yearBuilt), propertyCard('daysOnMarket', 'Days on Market', activeProperty.daysOnMarket),
    propertyCard('propertyType', 'Property Type', activeProperty.propertyType), propertyCard('hoaPresence', 'HOA Presence', activeProperty.hoaPresence),
    propertyCard('hoaFee', 'HOA Fee', activeProperty.hoaFee), propertyCard('annualPropertyTax', 'Annual Property Tax', activeProperty.annualPropertyTax),
    propertyCard('assessedValue', 'Assessed Value', activeProperty.assessedValue), propertyCard('lastSalePrice', 'Last Sale Price', activeProperty.lastSalePrice),
    propertyCard('lastSaleDate', 'Last Sale Date', activeProperty.lastSaleDate), propertyCard('parking', 'Parking / Garage', activeProperty.parking),
    propertyCard('garageSpaces', 'Garage Spaces', activeProperty.garageSpaces), propertyCard('latitude', 'Latitude', activeProperty.latitude),
    propertyCard('longitude', 'Longitude', activeProperty.longitude),
  ].join('');
  document.querySelector('#edit-property').textContent = uiState.propertyEditing ? 'Save Property Facts' : 'Edit Property Facts';
}

function updateConditionalFields(values) {
  document.querySelectorAll('[data-financed-only]').forEach((element) => { element.hidden = values.purchaseMethod !== 'financed'; });
  document.querySelectorAll('[data-pi-override-only]').forEach((element) => { element.hidden = values.purchaseMethod !== 'financed' || values.piOverrideEnabled !== 'yes'; });
  document.querySelectorAll('[data-marketing-mode]').forEach((element) => { element.hidden = element.dataset.marketingMode !== values.marketingMode; });
}

function initializeWorkspace(property, source = 'Imported', retrievedAt = null) {
  activeProperty = { ...emptyProperty(property.address), ...property };
  propertySource = source;
  propertyRetrievedAt = retrievedAt;
  uiState.propertyConfirmed = false;
  uiState.stabilizationAuto = true;
  uiState.propertyEditing = source !== 'Imported';
  document.querySelector('#analyzed-address').textContent = activeProperty.address;
  renderPropertyGrid();
  Object.assign(DEFAULTS, {
    purchasePrice: activeProperty.listPrice ?? 0,
    propertyTaxes: activeProperty.annualPropertyTax ?? 0,
    existingBedrooms: activeProperty.existingBedrooms ?? 0,
    existingBathrooms: activeProperty.existingBathrooms ?? 0,
    parkingCapacity: activeProperty.garageSpaces ?? DEFAULTS.parkingCapacity,
  });
  document.querySelector('#conversion-inputs').innerHTML = [
    field('existingBedrooms', 'Existing Bedrooms'), field('targetBedrooms', 'Target Bedrooms'), field('existingBathrooms', 'Existing Bathrooms'), field('targetBathrooms', 'Target Bathrooms'),
    field('parkingCapacity', 'Parking Capacity'), field('renovationBudget', 'Renovation Budget', 'number', '$'), field('furnitureBudget', 'Furniture / Setup Budget', 'number', '$'), field('renovationContingency', 'Renovation Contingency', 'number', '%', '', TIP.renovationContingency),
    field('sharedSpaceImpact', 'Shared Space Impact', 'select', '', '<option>Minimal</option><option selected>Moderate</option><option>Significant</option>', TIP.sharedSpaceImpact), field('legalBedrooms', 'Likely Legal Bedrooms After Conversion', 'number', '', '', 'Leave blank for a hypothetical target. Enter zero to exclude all room rent. Individual mode uses the first eligible rooms.'),
  ].join('');
  document.querySelector('#revenue-inputs').innerHTML = [
    field('rentEntryMode', 'Rent Entry', 'select', '', '<option value="average">Average Monthly Rent Per Room</option><option value="individual">Enter Rooms Individually</option>'),
    field('monthlyRent', 'Average Monthly Rent Per Room', 'number', '$'), field('occupancy', 'Occupancy', 'number', '%', '', TIP.occupancy),
    field('ancillaryIncome', 'Ancillary Income / Month', 'number', '$'), field('vacancyGap', 'Average Vacancy Gap', 'number', 'days', '', TIP.vacancyGap),
    field('averageStay', 'Average Stay', 'number', 'months', '', TIP.averageStay), '<div id="individual-room-rents" class="individual-room-rents" hidden></div>',
    '<p class="input-note">Vacancy Gap and Average Stay are operational diagnostics only. Occupancy is the sole vacancy adjustment in the financial model.</p>',
  ].join('');
  document.querySelector('#cost-inputs').innerHTML = [
    field('propertyTaxes', 'Property Taxes / Year', 'number', '$'), field('insurance', 'Insurance / Year', 'number', '$'), field('utilities', 'Utilities / Year', 'number', '$'),
    field('internet', 'Internet / Year', 'number', '$'), field('cleaning', 'Cleaning / Year', 'number', '$'), field('houseServices', 'Lawn / Pest / House Services', 'number', '$'),
    field('management', 'Management', 'number', '%', '', TIP.management), field('maintenance', 'Maintenance Reserve', 'number', '%', '', TIP.maintenance), field('capex', 'CapEx Reserve', 'number', '%', '', TIP.capex),
    field('marketingMode', 'Marketing / Placement Fees', 'select', '', '<option value="annual">Annual Dollar Amount</option><option value="percent">Percentage of Revenue</option>'),
    `<div data-marketing-mode="annual">${field('marketingAnnual', 'Marketing / Placement / Year', 'number', '$')}</div>`, `<div data-marketing-mode="percent">${field('marketingPercent', 'Marketing / Placement', 'number', '%')}</div>`,
  ].join('');
  document.querySelector('#capital-inputs').innerHTML = [
    field('purchaseMethod', 'Purchase Method', 'select', '', '<option value="cash">Cash</option><option value="financed">Financed</option>'), field('purchasePrice', 'Purchase Price', 'number', '$'),
    `<div data-financed-only>${field('downPayment', 'Down Payment', 'number', '$')}</div>`, `<div data-financed-only>${field('loanAmount', 'Loan Amount', 'number', '$')}</div>`,
    `<div data-financed-only>${field('interestRate', 'Interest Rate', 'number', '%')}</div>`, `<div data-financed-only>${field('amortizationYears', 'Amortization Period', 'number', 'years')}</div>`,
    `<div data-financed-only>${field('loanTermYears', 'Loan Term', 'number', 'years')}</div>`, `<div data-financed-only>${field('piOverrideEnabled', 'Monthly P&I', 'select', '', '<option value="no">Calculate for me</option><option value="yes">I already know my monthly P&I</option>')}</div>`,
    `<div data-financed-only data-pi-override-only>${field('monthlyPIOverride', 'Monthly Principal & Interest', 'number', '$')}</div>`,
    field('closingCosts', 'Closing Costs', 'number', '$'), field('otherAcquisitionCosts', 'Other Acquisition Costs', 'number', '$'),
    '<p class="input-note">Renovation, furniture, taxes, and insurance flow from earlier sections; they are not re-entered here.</p>',
  ].join('');
  document.querySelector('#timeline-inputs').innerHTML = [
    field('renovationMonths', 'Renovation Period', 'number', 'months'), field('leaseUpMonths', 'Initial Lease-Up Period', 'number', 'months'), field('stabilizationMonth', 'Expected Stabilization Month', 'number', 'month', '', TIP.stabilization),
    '<p class="input-note">Stabilization initially derives from renovation plus lease-up. Edit the month to override it.</p>',
  ].join('');
  const freshness = propertyRetrievedAt ? `Retrieved ${new Date(propertyRetrievedAt).toLocaleDateString()}` : 'Not yet verified';
  const homeFacts = [
    activeProperty.existingBedrooms !== null ? `${formatPropertyValue('existingBedrooms', activeProperty.existingBedrooms)} bedrooms` : null,
    activeProperty.existingBathrooms !== null ? `${formatPropertyValue('existingBathrooms', activeProperty.existingBathrooms)} bathrooms` : null,
    activeProperty.parking,
    activeProperty.lotSize !== null ? `${formatPropertyValue('lotSize', activeProperty.lotSize)} lot` : null,
  ].filter(Boolean).join(', ') || 'Property facts require operator entry and verification.';
  document.querySelector('#anchor-grid').innerHTML = [
    anchorCard('City', uiState.anchorRatings[0], 'Demand drivers and affordability conditions require operator research.', 'Operator research required', 'Not yet evaluated', 'Scale, affordability pressure, and employment diversity can support broad rental demand.', 0),
    anchorCard('Locality', uiState.anchorRatings[1], 'Nearby employers, institutions, and access require operator research.', 'Operator research required', 'Not yet evaluated', 'Employment and institutional anchors can create recurring demand from staff, contractors, trainees, and relocating workers.', 1),
    anchorCard('Neighborhood', uiState.anchorRatings[2], 'Room-rental competition, access, and restrictions require operator research.', 'Operator research required', 'Not yet evaluated', 'Competition, access, restrictions, and supply shape achievable rent and resident fit.', 2),
    anchorCard('Home', uiState.anchorRatings[3], homeFacts, propertySource === 'Imported' ? 'RentCast property record' : 'User-entered property facts', freshness, 'Layout, baths, parking, shared-space retention, lot size, and conversion complexity determine operating fit.', 3),
  ].join('');
  const workspace = document.querySelector('#calculator-workspace');
  workspace.hidden = false; render(); workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('#address-form');
  const lookupStatus = document.querySelector('#property-lookup-status');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const address = new FormData(form).get('address')?.toString().trim();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Retrieving Property…';
    lookupStatus.textContent = 'Retrieving available property facts…';
    try {
      const response = await fetch(`/api/property?address=${encodeURIComponent(address)}`, { headers: { Accept: 'application/json' } });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.message || 'Property data could not be retrieved.');
      document.querySelector('#workspace-source').textContent = body.cached ? 'Verified property lookup · cached response' : 'Verified property lookup · live response';
      lookupStatus.textContent = 'Available property facts retrieved. Review every field before relying on the analysis.';
      initializeWorkspace(body.property, 'Imported', body.retrievedAt);
    } catch (error) {
      lookupStatus.textContent = `${error.message} Manual entry is available below.`;
      document.querySelector('#workspace-source').textContent = 'Manual-entry mode · verify all property facts';
      initializeWorkspace(emptyProperty(address), 'Needs Verification');
    } finally {
      button.disabled = false;
      button.textContent = 'Analyze Property';
    }
  });
  window.addEventListener('beforeprint', () => document.querySelectorAll('input[data-rate]').forEach(displayRate));
  document.querySelector('#calculator-workspace')?.addEventListener('focusout', (event) => {
    displayRate(event.target);
    if (event.target.name === 'stabilizationMonth' && !event.target.value) render();
  });
  document.querySelector('#calculator-workspace')?.addEventListener('input', (event) => {
    exactRates.delete(event.target);
    if (event.target.matches('[data-room-rent]')) uiState.roomRents[num(event.target.dataset.roomRent)] = num(event.target.value);
    if (event.target.name === 'targetBedrooms') syncRoomRents(event.target.value, document.querySelector('[name="monthlyRent"]')?.value);
    if (event.target.name === 'stabilizationMonth') uiState.stabilizationAuto = event.target.value === '';
    if (event.target.name === 'purchasePrice' && document.querySelector('[name="purchaseMethod"]')?.value === 'financed') {
      const down = document.querySelector('[name="downPayment"]'); const loan = document.querySelector('[name="loanAmount"]');
      if (down && loan) loan.value = Math.max(0, num(event.target.value) - num(down.value));
    }
    render();
  });
  document.querySelector('#calculator-workspace')?.addEventListener('change', (event) => {
    if (event.target.matches('[data-anchor-rating]')) { uiState.anchorRatings[num(event.target.dataset.anchorRating)] = event.target.value; render(); }
  });
  document.querySelector('#confirm-property')?.addEventListener('click', () => { uiState.propertyConfirmed = true; renderPropertyGrid(); });
  document.querySelector('#edit-property')?.addEventListener('click', () => {
    if (uiState.propertyEditing) {
      document.querySelectorAll('[name^="property-"]').forEach((input) => {
        const key = input.name.replace('property-', ''); activeProperty[key] = input.value === '' ? null : input.type === 'number' ? num(input.value) : input.value;
      });
      propertySource = 'User Override';
      Object.assign(DEFAULTS, { purchasePrice: activeProperty.listPrice ?? 0, propertyTaxes: activeProperty.annualPropertyTax ?? 0, existingBedrooms: activeProperty.existingBedrooms ?? 0, existingBathrooms: activeProperty.existingBathrooms ?? 0 });
      const linkedFields = { purchasePrice: activeProperty.listPrice ?? 0, propertyTaxes: activeProperty.annualPropertyTax ?? 0, existingBedrooms: activeProperty.existingBedrooms ?? 0, existingBathrooms: activeProperty.existingBathrooms ?? 0 };
      Object.entries(linkedFields).forEach(([name, value]) => { const input = document.querySelector(`[name="${name}"]`); if (input) input.value = value; });
      if (document.querySelector('[name="purchaseMethod"]')?.value === 'financed') {
        const down = document.querySelector('[name="downPayment"]'); const loan = document.querySelector('[name="loanAmount"]');
        if (down && loan) loan.value = Math.max(0, num(activeProperty.listPrice) - num(down.value));
      }
      document.querySelector('#analyzed-address').textContent = activeProperty.address;
    }
    uiState.propertyEditing = !uiState.propertyEditing; renderPropertyGrid(); render();
  });
  document.querySelector('#start-over')?.addEventListener('click', () => { document.querySelector('#calculator-workspace').hidden = true; form.reset(); lookupStatus.textContent = 'Property facts are retrieved only after you select Analyze Property.'; activeProperty = emptyProperty(); document.querySelector('#top').scrollIntoView({ behavior: 'smooth' }); });
  document.querySelector('[data-scroll-to]')?.addEventListener('click', (event) => document.querySelector(`#${event.currentTarget.dataset.scrollTo}`)?.scrollIntoView({ behavior: 'smooth' }));
}
