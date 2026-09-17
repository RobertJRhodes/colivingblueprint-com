const MOCK_PROPERTY = {
  address: '1847 Westhaven Drive, Houston, TX 77084', listPrice: 425000,
  existingBedrooms: 3, existingBathrooms: 2, squareFeet: 2184, yearBuilt: 2019,
  daysOnMarket: 22, propertyType: 'Single-family residence', hoa: 'None reported',
  annualPropertyTax: 8200, lastSalePrice: 395000, lastSaleDate: 'May 18, 2022', parking: '2-car garage',
};

const DEFAULTS = {
  existingBedrooms: 3, targetBedrooms: 7, existingBathrooms: 2, targetBathrooms: 3,
  parkingCapacity: 4, renovationBudget: 65000, furnitureBudget: 18000, contingency: 10,
  commonAreaImpact: 'Moderate', legalBedrooms: 7, monthlyRent: 1100, occupancy: 92,
  ancillaryIncome: 100, vacancyGap: 14, averageStay: 12, propertyTaxes: 8200,
  insurance: 3600, utilities: 12000, internet: 1200, cleaning: 4800, houseServices: 2400,
  management: 8, maintenance: 5, capex: 3, purchasePrice: 425000, closingCosts: 12000,
  capitalRenovationBudget: 65000, capitalFurnitureBudget: 18000, otherAcquisitionCosts: 3500,
};

const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value) || 0);
const percent = (value) => `${(Number(value) || 0).toFixed(1)}%`;
const num = (value) => Number(value) || 0;

export function calculateDeal(values) {
  const rooms = num(values.legalBedrooms || values.targetBedrooms);
  const occupancyRate = num(values.occupancy) / 100;
  const grossMonthlyRevenue = rooms * num(values.monthlyRent) + num(values.ancillaryIncome);
  const grossAnnualRevenue = grossMonthlyRevenue * 12;
  const effectiveRevenue = rooms * num(values.monthlyRent) * 12 * occupancyRate + num(values.ancillaryIncome) * 12;
  const fixedExpenses = ['propertyTaxes','insurance','utilities','internet','cleaning','houseServices'].reduce((sum, key) => sum + num(values[key]), 0);
  const variableRate = (num(values.management) + num(values.maintenance) + num(values.capex)) / 100;
  const annualOperatingExpenses = fixedExpenses + effectiveRevenue * variableRate;
  const annualCashFlow = effectiveRevenue - annualOperatingExpenses;
  const renovationCapital = num(values.capitalRenovationBudget ?? values.renovationBudget);
  const furnitureCapital = num(values.capitalFurnitureBudget ?? values.furnitureBudget);
  const contingencyAmount = renovationCapital * num(values.contingency) / 100;
  const totalCashDeployed = num(values.purchasePrice) + num(values.closingCosts) + renovationCapital + furnitureCapital + num(values.otherAcquisitionCosts) + contingencyAmount;
  const returnOnCashDeployed = totalCashDeployed ? annualCashFlow / totalCashDeployed * 100 : 0;
  const contribution = Math.max(0.01, 1 - variableRate);
  const breakEvenRent = rooms && occupancyRate ? Math.max(0, (fixedExpenses / contribution - num(values.ancillaryIncome) * 12) / (rooms * 12 * occupancyRate)) : 0;
  const roomRevenueAtFullOccupancy = rooms * num(values.monthlyRent) * 12;
  const breakEvenOccupancy = roomRevenueAtFullOccupancy ? Math.max(0, Math.min(100, (fixedExpenses / contribution - num(values.ancillaryIncome) * 12) / roomRevenueAtFullOccupancy * 100)) : 0;
  return { rooms, grossMonthlyRevenue, grossAnnualRevenue, effectiveRevenue, fixedExpenses, variableRate, annualOperatingExpenses, annualCashFlow, contingencyAmount, totalCashDeployed, returnOnCashDeployed, breakEvenRent, breakEvenOccupancy };
}

export function returnBand(value) {
  if (value >= 20) return { label: 'Green', className: 'return-green', note: '20% or greater' };
  if (value >= 5) return { label: 'Yellow', className: 'return-yellow', note: '5% to 19.99%' };
  return { label: 'Red', className: 'return-red', note: 'Below 5%' };
}

const field = (key, label, type = 'number', suffix = '', options = '') => `<label class="calc-field"><span>${label}</span>${type === 'select' ? `<select name="${key}">${options}</select>` : `<span class="input-shell"><input name="${key}" type="${type}" value="${DEFAULTS[key]}" ${type === 'number' ? 'step="any"' : ''}>${suffix ? `<small>${suffix}</small>` : ''}</span>`}</label>`;

function propertyCard(label, value, status = 'Imported') {
  return `<article class="property-fact"><div><span>${label}</span><strong>${value}</strong></div><small class="provenance ${status === 'Needs Verification' ? 'verify' : ''}">${status}</small></article>`;
}

function outputCard(label, value, note = '') {
  return `<article class="output-card"><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ''}</article>`;
}

function pressureCard(label, status, explanation) {
  const slug = status.toLowerCase().replace(' ', '-');
  return `<article class="pressure-card"><div><h3>${label}</h3><span class="status-badge status-${slug}">${status}</span></div><p>${explanation}</p></article>`;
}

function readValues() {
  const values = { ...DEFAULTS };
  document.querySelectorAll('.calculator-workspace [name]').forEach((input) => { values[input.name] = input.type === 'number' ? num(input.value) : input.value; });
  return values;
}

function scenarioMetrics(base, rooms, rent, occupancy, isLtr = false) {
  const scenario = { ...base, legalBedrooms: rooms, targetBedrooms: rooms, monthlyRent: rent, occupancy, ancillaryIncome: isLtr ? 0 : base.ancillaryIncome };
  if (isLtr) {
    scenario.renovationBudget = 0; scenario.furnitureBudget = 0; scenario.capitalRenovationBudget = 0; scenario.capitalFurnitureBudget = 0; scenario.contingency = 0;
    scenario.utilities = 0; scenario.internet = 0; scenario.cleaning = 0; scenario.houseServices = 1200;
  }
  return calculateDeal(scenario);
}

function render() {
  const values = readValues();
  const result = calculateDeal(values);
  document.querySelector('#revenue-outputs').innerHTML = [
    outputCard('Gross Monthly Revenue', money(result.grossMonthlyRevenue)),
    outputCard('Gross Annual Revenue', money(result.grossAnnualRevenue)),
    outputCard('Effective Revenue After Occupancy', money(result.effectiveRevenue)),
  ].join('');
  document.querySelector('#cost-outputs').innerHTML = [
    outputCard('Annual Operating Expenses', money(result.annualOperatingExpenses)),
    outputCard('Adjusted NOI', money(result.annualCashFlow), 'Before debt service'),
    outputCard('Annual Cash Flow Before Debt Service', money(result.annualCashFlow)),
  ].join('');
  document.querySelector('#capital-outputs').innerHTML = [
    outputCard('Renovation Contingency', money(result.contingencyAmount)),
    outputCard('Total Cash Deployed', money(result.totalCashDeployed)),
    outputCard('Debt Service', 'Not modeled', 'Kept separate in this prototype'),
  ].join('');

  const bathRatio = values.targetBathrooms ? values.legalBedrooms / values.targetBathrooms : 99;
  const parkingFit = values.parkingCapacity >= Math.ceil(values.legalBedrooms / 2) ? ['Strong','Parking capacity supports the current room plan.'] : ['Needs Review','Confirm parking rules and resident vehicle demand.'];
  document.querySelector('#pressure-grid').innerHTML = [
    pressureCard('Anchor Fit','Strong','The mocked Houston market supports a plausible shared-housing use case.'),
    pressureCard('Layout Fit', values.legalBedrooms <= values.targetBedrooms ? 'Strong' : 'Needs Review','Legal-room assumptions align with the current conversion plan.'),
    pressureCard('Parking Fit',...parkingFit),
    pressureCard('Bath Capacity', bathRatio <= 2.5 ? 'Strong' : 'Weak', `${bathRatio.toFixed(1)} residents per modeled bathroom.`),
    pressureCard('Conversion Complexity', values.commonAreaImpact === 'Significant' ? 'Weak' : values.commonAreaImpact === 'Moderate' ? 'Needs Review' : 'Strong', `${values.commonAreaImpact} impact to shared common areas.`),
    pressureCard('Operating Burden', values.legalBedrooms >= 7 ? 'Needs Review' : 'Strong','More rooms increase turnover, service, and coordination requirements.'),
    pressureCard('Margin of Safety', result.returnOnCashDeployed >= 20 ? 'Strong' : result.returnOnCashDeployed >= 5 ? 'Needs Review' : 'Weak', `${percent(result.returnOnCashDeployed)} annual return on cash deployed before debt service.`),
  ].join('');

  const scenarioInputs = [
    { label:'Traditional LTR', rooms:1, rent:2900, occupancy:95, ltr:true },
    { label:'5-Bedroom Coliving', rooms:5, rent:1050, occupancy:90 },
    { label:'7-Bedroom Coliving', rooms:7, rent:1100, occupancy:92 },
  ];
  const scenarios = scenarioInputs.map((s, index) => {
    const rooms = num(document.querySelector(`[name="scenario-${index}-rooms"]`)?.value || s.rooms);
    const rent = num(document.querySelector(`[name="scenario-${index}-rent"]`)?.value || s.rent);
    const occupancy = num(document.querySelector(`[name="scenario-${index}-occupancy"]`)?.value || s.occupancy);
    return { ...s, rooms, rent, occupancy, result: scenarioMetrics(values, rooms, rent, occupancy, s.ltr) };
  });
  const editable = (key, suffix = '') => scenarios.map((s, i) => `<td><span class="table-input"><input name="scenario-${i}-${key}" type="number" value="${s[key]}" aria-label="${s.label} ${key}">${suffix}</span></td>`).join('');
  const metricRow = (label, formatter) => `<tr><th scope="row">${label}</th>${scenarios.map((s) => `<td>${formatter(s.result, s)}</td>`).join('')}</tr>`;
  document.querySelector('#scenario-body').innerHTML = [
    `<tr class="scenario-edit-row"><th scope="row">Rooms / units</th>${editable('rooms')}</tr>`,
    `<tr class="scenario-edit-row"><th scope="row">Monthly rent</th>${editable('rent','$')}</tr>`,
    `<tr class="scenario-edit-row"><th scope="row">Occupancy</th>${editable('occupancy','%')}</tr>`,
    metricRow('Total Cash Required', (r) => money(r.totalCashDeployed)),
    metricRow('Gross Annual Revenue', (r) => money(r.grossAnnualRevenue)),
    metricRow('Annual Operating Expenses', (r) => money(r.annualOperatingExpenses)),
    metricRow('Annual Cash Flow', (r) => money(r.annualCashFlow)),
    metricRow('Return on Cash Deployed', (r) => percent(r.returnOnCashDeployed)),
    metricRow('Break-even Rent Per Room', (r) => money(r.breakEvenRent)),
    metricRow('Break-even Occupancy', (r) => percent(r.breakEvenOccupancy)),
    `<tr><th scope="row">Operating Burden</th><td>Lower</td><td>Moderate</td><td>Higher</td></tr>`,
  ].join('');

  document.querySelector('#summary-grid').innerHTML = [
    outputCard('Total Cash Deployed', money(result.totalCashDeployed)), outputCard('Gross Annual Revenue', money(result.grossAnnualRevenue)),
    outputCard('Annual Operating Expenses', money(result.annualOperatingExpenses)), outputCard('Annual Cash Flow', money(result.annualCashFlow)),
    outputCard('Return on Cash Deployed', percent(result.returnOnCashDeployed)), outputCard('Break-even Rent Per Room', money(result.breakEvenRent)),
    outputCard('Break-even Occupancy', percent(result.breakEvenOccupancy)),
  ].join('');
  const band = returnBand(result.returnOnCashDeployed);
  document.querySelector('#return-callout').className = `return-callout ${band.className}`;
  document.querySelector('#return-callout').innerHTML = `<span>${band.label} return band</span><strong>${percent(result.returnOnCashDeployed)}</strong><small>${band.note} · Annual return on cash deployed before debt service</small>`;
}

function initializeWorkspace(address) {
  document.querySelector('#analyzed-address').textContent = address || MOCK_PROPERTY.address;
  document.querySelector('#property-grid').innerHTML = [
    propertyCard('Address', address || MOCK_PROPERTY.address, 'User Confirmed'), propertyCard('List Price', money(MOCK_PROPERTY.listPrice)),
    propertyCard('Existing Bedrooms', MOCK_PROPERTY.existingBedrooms), propertyCard('Existing Bathrooms', MOCK_PROPERTY.existingBathrooms),
    propertyCard('Square Feet', MOCK_PROPERTY.squareFeet.toLocaleString()), propertyCard('Year Built', MOCK_PROPERTY.yearBuilt),
    propertyCard('Days on Market', MOCK_PROPERTY.daysOnMarket), propertyCard('Property Type', MOCK_PROPERTY.propertyType),
    propertyCard('HOA', MOCK_PROPERTY.hoa, 'Needs Verification'), propertyCard('Annual Property Tax', money(MOCK_PROPERTY.annualPropertyTax)),
    propertyCard('Last Sale Price', money(MOCK_PROPERTY.lastSalePrice)), propertyCard('Last Sale Date', MOCK_PROPERTY.lastSaleDate),
    propertyCard('Parking / Garage', MOCK_PROPERTY.parking, 'Needs Verification'),
  ].join('');
  document.querySelector('#conversion-inputs').innerHTML = [
    field('existingBedrooms','Existing Bedrooms'), field('targetBedrooms','Target Bedrooms'), field('existingBathrooms','Existing Bathrooms'), field('targetBathrooms','Target Bathrooms'),
    field('parkingCapacity','Parking Capacity'), field('renovationBudget','Renovation Budget','number','$'), field('furnitureBudget','Furniture / Setup Budget','number','$'), field('contingency','Contingency','number','%'),
    field('commonAreaImpact','Common Area Impact','select','', '<option>Minimal</option><option selected>Moderate</option><option>Significant</option>'), field('legalBedrooms','Likely Legal Bedrooms After Conversion'),
  ].join('');
  document.querySelector('#revenue-inputs').innerHTML = [field('monthlyRent','Average Monthly Rent Per Room','number','$'),field('occupancy','Occupancy','number','%'),field('ancillaryIncome','Ancillary Income / Month','number','$'),field('vacancyGap','Average Vacancy Gap','number','days'),field('averageStay','Average Stay','number','months')].join('');
  document.querySelector('#cost-inputs').innerHTML = [field('propertyTaxes','Property Taxes / Year','number','$'),field('insurance','Insurance / Year','number','$'),field('utilities','Utilities / Year','number','$'),field('internet','Internet / Year','number','$'),field('cleaning','Cleaning / Year','number','$'),field('houseServices','Lawn / Pest / House Services','number','$'),field('management','Management','number','%'),field('maintenance','Maintenance Reserve','number','%'),field('capex','CapEx Reserve','number','%')].join('');
  document.querySelector('#capital-inputs').innerHTML = [field('purchasePrice','Purchase Price','number','$'),field('closingCosts','Closing Costs','number','$'),field('capitalRenovationBudget','Renovation','number','$'),field('capitalFurnitureBudget','Furniture / Setup','number','$'),field('otherAcquisitionCosts','Other Acquisition Costs','number','$')].join('');
  document.querySelector('#anchor-grid').innerHTML = [
    pressureCard('City','Strong','Houston offers a large, diverse renter base.'), pressureCard('Locality','Strong','Employment and daily-needs access are plausible.'),
    pressureCard('Neighborhood','Needs Review','Verify renter demand, restrictions, and competitive room supply.'), pressureCard('Home','Strong','The mocked layout supports a conversion study.'),
  ].join('');
  const workspace = document.querySelector('#calculator-workspace'); workspace.hidden = false; render(); workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('#address-form');
  form?.addEventListener('submit', (event) => { event.preventDefault(); initializeWorkspace(new FormData(form).get('address')?.toString().trim()); });
  document.querySelector('#calculator-workspace')?.addEventListener('input', (event) => { if (event.target.matches('input, select')) render(); });
  document.querySelector('#confirm-property')?.addEventListener('click', () => { document.querySelectorAll('.property-fact .provenance:not(.verify)').forEach((item) => { item.textContent = 'User Confirmed'; }); });
  document.querySelector('#edit-property')?.addEventListener('click', () => document.querySelector('#conversion-title')?.scrollIntoView({ behavior: 'smooth' }));
  document.querySelector('#start-over')?.addEventListener('click', () => { document.querySelector('#calculator-workspace').hidden = true; form.reset(); document.querySelector('#top').scrollIntoView({ behavior: 'smooth' }); });
  document.querySelector('[data-scroll-to]')?.addEventListener('click', (event) => document.querySelector(`#${event.currentTarget.dataset.scrollTo}`)?.scrollIntoView({ behavior: 'smooth' }));
}
