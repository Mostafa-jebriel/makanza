/* Add-property wizard → API: property, unit, rooms/beds, photos and draft listings.
   Notes on the contract: every new property starts `pending` approval; listings can only be submitted
   once the property is approved, so they are created as drafts and submitted later from the property page. */
import { fetchAmenities, fetchLocations, fetchPropertyTypes } from '@/lib/api/listings';
import { createBed, createListing, createProperty, createRoom, createUnit, listingAction, uploadImages, urlToFile } from '@/lib/api/owner';
import type { WzData } from '@/components/owner/wizard/store';
import { ApiError } from '@/lib/api/client';

const FURN_API: Record<string, string> = { furnished: 'furnished', semi_furnished: 'partially_furnished', unfurnished: 'unfurnished' };
const TYPE_HINT: Record<string, RegExp> = { full_apartment: /apart|flat|unit|شقة/i, shared_apartment: /shared|apart|شقة/i, private_rooms: /room|أوض/i, shared_rooms: /room|أوض/i, shared_beds: /bed|hostel|dorm|سرير/i, studio: /studio|استوديو/i };

export async function createPropertyFromWizard(d: WzData, submit: boolean): Promise<{ id: string; submitFailed: number; photoError: string | null }> {
  const [types, locations, amenities] = await Promise.all([fetchPropertyTypes(), fetchLocations(), fetchAmenities()]);
  // No silent fallback to the first type/location (Stage B G1): an unmatched value stops the save with a clear error.
  const type = types.find((x) => x.key === d.type) ?? types.find((x) => TYPE_HINT[d.type]?.test(`${x.key} ${x.name}`));
  if (!type) throw new Error('type_unmatched');
  const loc = locations.find((x) => String(x.id) === d.area);
  if (!loc) throw new Error('location_unmatched');

  const prop = await createProperty({
    property_type_id: type.id, location_id: loc.id, title: d.name.trim(), address_line: d.address.trim(), description: d.description.trim() || undefined,
    hide_exact_address: !d.pin, amenity_ids: amenities.filter((a) => d.facilities.includes(a.key ?? '')).map((a) => a.id),
  });

  const mode = d.pricingMode === 'per_property' ? 'whole_unit' : d.pricingMode;
  const unit = await createUnit(prop.id, {
    name: d.name.trim().slice(0, 100), bedrooms: Math.min(20, +d.bedrooms || 1), bathrooms: Math.round((+d.bathrooms || 1) * 2) / 2,
    area_sqm: +d.totalArea || null, floor: +d.floors || null, furnishing: FURN_API[d.furnishing] ?? 'furnished', rental_mode: mode,
    max_occupants: Math.min(50, d.rooms.reduce((s, r) => s + r.capacity, 0)) || null,
  });

  const listingBase = { currency_code: 'EGP', rental_period: 'monthly', deposit_amount: +d.deposit ? String(+d.deposit) : null, available_from: d.availableFrom || null, description: d.description.trim() || null };
  const listings: Promise<{ id: number }>[] = [];
  if (mode === 'whole_unit') {
    if (+d.monthlyPrice > 0) listings.push(createListing({ ...listingBase, rentable_type: 'unit', rentable_id: unit.id, title: d.name.trim(), price_amount: String(+d.monthlyPrice) }));
  } else {
    for (const r of d.rooms) {
      const room = await createRoom(unit.id, { name: r.name.trim() || 'Room', capacity: Math.max(1, r.capacity), furnishing: FURN_API[r.furnishing] ?? 'furnished', description: r.description.trim() || null });
      if (mode === 'per_room') {
        const price = r.type === 'private' ? r.price : r.beds.reduce((s, b) => s + (b.price || 0), 0);
        if (price > 0) listings.push(createListing({ ...listingBase, rentable_type: 'room', rentable_id: room.id, title: `${d.name.trim()} — ${r.name}`, price_amount: String(price) }));
      } else {
        for (const b of r.beds) {
          const bed = await createBed(room.id, b.label || String(r.beds.indexOf(b) + 1));
          const price = r.type === 'private' ? r.price : b.price;
          if (price > 0) listings.push(createListing({ ...listingBase, rentable_type: 'bed', rentable_id: bed.id, title: `${d.name.trim()} — ${r.name} · ${b.label}`, price_amount: String(price) }));
        }
      }
    }
  }

  // Only photos the owner picked from their device (`local`, INT-08) are uploaded — never bundled site images (INT-10).
  const photos = d.photos.filter((x) => x.local && x.progress === undefined);
  const ordered = d.coverPhotoId ? [...photos.filter((x) => x.id === d.coverPhotoId), ...photos.filter((x) => x.id !== d.coverPhotoId)] : photos;
  // The API stores all photos of a request or none. The property is already saved, so a refused upload is
  // reported (with the API reason) instead of failing the whole save; the owner adds photos from the property page.
  let photoError: string | null = null;
  if (ordered.length) {
    try {
      const files = await Promise.all(ordered.slice(0, 20).map((x, k) => urlToFile(x.src, `photo-${k + 1}`)));
      await uploadImages(prop.id, files); // first upload becomes the cover
    } catch (e) {
      photoError = e instanceof ApiError ? e.field() ?? e.message : 'upload_failed';
    }
  }

  const created = await Promise.all(listings);
  // A new property is not approved yet, so the API refuses listing submission with `property_not_approved`:
  // that is expected (the owner submits the listings after approval). Any other refusal is counted and reported.
  let submitFailed = 0;
  if (submit) {
    await Promise.all(created.map((l) => listingAction(l.id, 'submit').catch((e: unknown) => {
      if (!(e instanceof ApiError && e.code === 'property_not_approved')) submitFailed++;
    })));
  }
  return { id: String(prop.id), submitFailed, photoError };
}
