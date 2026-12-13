import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { REGION } from '../../config';
import { computeLotGeohash } from '../../domain/lots/geohash';

/**
 * Section 06: lots store a geohash derived from their lat/lng for geo
 * search. Callers (createLot/updateLot) already compute it inline, but a
 * trigger keeps it correct even for a direct Firestore write (e.g. a
 * future admin tool or data migration) that only sets lat/lng.
 */
export const onLotWritten = onDocumentWritten(
  { document: 'lots/{lotId}', region: REGION },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists) return;

    const data = after.data();
    const geo = data?.geo as { lat: number; lng: number; geohash?: string } | undefined;
    if (!geo) return;

    const expected = computeLotGeohash(geo);
    if (geo.geohash !== expected) {
      await after.ref.set({ geo: { ...geo, geohash: expected } }, { merge: true });
    }
  },
);
