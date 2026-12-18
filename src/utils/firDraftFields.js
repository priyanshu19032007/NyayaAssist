export function formatDisplayDate(isoOrRaw = '') {
  const s = String(isoOrRaw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    try {
      return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    } catch {
      return s;
    }
  }
  return s;
}

export function resolveFirDraftFields(formData = {}, labels = {}) {
  const entities = formData?.extractedEntities || {};
  const filingDateStr =
    labels.filingDate ||
    (() => {
      try {
        return new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        });
      } catch {
        return '';
      }
    })();

  const extractedPlace = String(entities.placeOfOccurrence || '').trim();
  const rawLocation = String(formData.location || '').trim();
  const isGpsLocation = formData.locationSource === 'gps';
  const manualPlace = !isGpsLocation ? rawLocation : '';
  const fallbackPlace =
    String(formData.gpsLocation || '').trim() ||
    (isGpsLocation ? rawLocation : '') ||
    String(formData.reporterAddress || '').trim() ||
    String(formData.districtState || '').trim();

  const placeOfOccurrence =
    extractedPlace || manualPlace || fallbackPlace || labels.districtFallback || '';

  const extractedDate = String(entities.incidentDate || '').trim();
  const manualDate = String(formData.incidentDate || '').trim();
  const resolvedDateCore = extractedDate
    ? formatDisplayDate(extractedDate)
    : manualDate
    ? formatDisplayDate(manualDate)
    : '';
  const dateIsFilingFallback = !resolvedDateCore;
  const incidentDateText = resolvedDateCore
    ? resolvedDateCore
    : filingDateStr
    ? `${filingDateStr} (${labels.filingDateSuffix || 'Filing Date'})`
    : '';

  const incidentTimeText =
    String(entities.incidentTime || '').trim() ||
    String(formData.incidentTime || '').trim();

  const dateTimeDisplay = [incidentDateText, incidentTimeText].filter(Boolean).join(', ');

  const extractedAccused = String(entities.accusedDetails || '').trim();
  const manualAccused = String(formData.accusedDetails || '').trim();
  const accusedDetails =
    extractedAccused || manualAccused || labels.accusedUnknown || 'Unknown at present';

  const aiStatement = String(formData.formalStatement || '').trim();
  const refined = String(formData.refinedNarrative || '').trim();
  const rawNarrative = String(formData.narrative || '').trim();
  const detailedStatement = aiStatement || refined || rawNarrative;

  return {
    placeOfOccurrence,
    incidentDateText,
    incidentTimeText,
    dateTimeDisplay,
    dateIsFilingFallback,
    accusedDetails,
    detailedStatement,
    filingDateStr,
  };
}
