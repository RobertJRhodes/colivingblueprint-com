const latestEntry = (record) => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const entries = Object.entries(record).sort(([a], [b]) => b.localeCompare(a));
  return entries[0]?.[1] || null;
};

const finiteOrNull = (value) => Number.isFinite(Number(value)) ? Number(value) : null;
const textOrNull = (value) => typeof value === 'string' && value.trim() ? value.trim() : null;
const isoDateOrNull = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString().slice(0, 10);
};

const garageLabel = (record, listing) => {
  const features = record?.features || listing?.features || {};
  const spaces = finiteOrNull(features.garageSpaces);
  const type = textOrNull(features.garageType);
  if (spaces !== null && type) return `${spaces}-space ${type.toLowerCase()}`;
  if (spaces !== null) return `${spaces}-space garage`;
  if (type) return type;
  if (features.garage === false) return 'No garage reported';
  return null;
};

export const cleanAddress = (value) => String(value || '')
  .replace(/[\u0000-\u001F\u007F]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 200);

export const validAddress = (value) => {
  const address = cleanAddress(value);
  return address.length >= 8
    && address.length <= 200
    && /[A-Za-z]/.test(address)
    && /\d/.test(address)
    && /^[A-Za-z0-9\s,.'#\-/]+$/.test(address);
};

export const normalizeRentCastProperty = (propertyRecord, saleListing, requestedAddress) => {
  const record = propertyRecord && typeof propertyRecord === 'object' ? propertyRecord : {};
  const listing = saleListing && typeof saleListing === 'object' ? saleListing : {};
  const tax = latestEntry(record.propertyTaxes);
  const assessment = latestEntry(record.taxAssessments);
  const hoaFee = finiteOrNull(listing.hoa?.fee ?? record.hoa?.fee);
  const garageSpaces = finiteOrNull(record.features?.garageSpaces ?? listing.features?.garageSpaces);
  const formattedAddress = textOrNull(record.formattedAddress) || textOrNull(listing.formattedAddress) || cleanAddress(requestedAddress);

  return {
    provider: 'RentCast',
    retrievedAt: new Date().toISOString(),
    property: {
      address: formattedAddress,
      listPrice: finiteOrNull(listing.price),
      listingStatus: textOrNull(listing.status),
      existingBedrooms: finiteOrNull(record.bedrooms ?? listing.bedrooms),
      existingBathrooms: finiteOrNull(record.bathrooms ?? listing.bathrooms),
      squareFeet: finiteOrNull(record.squareFootage ?? listing.squareFootage),
      lotSize: finiteOrNull(record.lotSize ?? listing.lotSize),
      yearBuilt: finiteOrNull(record.yearBuilt ?? listing.yearBuilt),
      propertyType: textOrNull(record.propertyType ?? listing.propertyType),
      stories: finiteOrNull(record.features?.floorCount ?? listing.features?.floorCount),
      hoaPresence: hoaFee === null ? null : hoaFee > 0 ? 'Reported' : 'None reported',
      hoaFee,
      annualPropertyTax: finiteOrNull(tax?.total),
      assessedValue: finiteOrNull(assessment?.value),
      lastSalePrice: finiteOrNull(record.lastSalePrice),
      lastSaleDate: isoDateOrNull(record.lastSaleDate),
      parking: garageLabel(record, listing),
      garageSpaces,
      latitude: finiteOrNull(record.latitude ?? listing.latitude),
      longitude: finiteOrNull(record.longitude ?? listing.longitude),
      daysOnMarket: finiteOrNull(listing.daysOnMarket),
    },
  };
};

export const rentCastUrls = (address) => {
  const query = new URLSearchParams({ address: cleanAddress(address), limit: '1' });
  return {
    property: `https://api.rentcast.io/v1/properties?${query}`,
    listing: `https://api.rentcast.io/v1/listings/sale?${query}`,
  };
};
