/* Owner property hierarchy, listings and images (API spec §5.1–5.2). */
import { api, apiData } from './client';
import type { ApiBed, ApiOwnerListing, ApiProperty, ApiRoom, ApiUnit } from '@/lib/owner/sync';

export const createProperty = (b: { property_type_id: number; location_id: number; title: string; address_line: string; description?: string; hide_exact_address?: boolean; amenity_ids?: number[] }) =>
  apiData<ApiProperty>('/landlord/properties', { method: 'POST', body: b });
export const updateProperty = (id: number, b: Partial<{ title: string; description: string | null; address_line: string; property_type_id: number; location_id: number; amenity_ids: number[] }>) =>
  apiData<ApiProperty>(`/landlord/properties/${id}`, { method: 'PATCH', body: b });
export const archiveProperty = (id: number) => api(`/landlord/properties/${id}`, { method: 'DELETE' });
export const restoreProperty = (id: number) => apiData<ApiProperty>(`/landlord/properties/${id}/restore`, { method: 'POST' });
export const resubmitProperty = (id: number) => apiData<ApiProperty>(`/landlord/properties/${id}/resubmit`, { method: 'POST' });

export const createUnit = (propertyId: number, b: { name: string; bedrooms: number; bathrooms: number; area_sqm?: number | null; floor?: number | null; furnishing?: string; max_occupants?: number | null; description?: string | null; rental_mode: 'whole_unit' | 'per_room' | 'per_bed' }) =>
  apiData<ApiUnit>(`/landlord/properties/${propertyId}/units`, { method: 'POST', body: b });
export const updateUnit = (id: number, b: Partial<{ furnishing: string; bedrooms: number; bathrooms: number }>) => apiData<ApiUnit>(`/landlord/units/${id}`, { method: 'PATCH', body: b });

export const createRoom = (unitId: number, b: { name: string; capacity: number; furnishing?: string; description?: string | null }) =>
  apiData<ApiRoom>(`/landlord/units/${unitId}/rooms`, { method: 'POST', body: b });
export const updateRoom = (id: number, b: Partial<{ name: string; capacity: number; furnishing: string | null; description: string | null }>) =>
  apiData<ApiRoom>(`/landlord/rooms/${id}`, { method: 'PATCH', body: b });
export const archiveRoom = (id: number) => api(`/landlord/rooms/${id}`, { method: 'DELETE' });
export const createBed = (roomId: number, label: string) => apiData<ApiBed>(`/landlord/rooms/${roomId}/beds`, { method: 'POST', body: { label } });
export const archiveBed = (id: number) => api(`/landlord/beds/${id}`, { method: 'DELETE' });

export const createListing = (b: { rentable_type: 'unit' | 'room' | 'bed'; rentable_id: number; title: string; description?: string | null; price_amount: string; currency_code: string; rental_period: string; deposit_amount?: string | null; available_from?: string | null }) =>
  apiData<ApiOwnerListing>('/landlord/listings', { method: 'POST', body: b });
export const updateListing = (id: number, b: Partial<{ title: string; description: string | null; price_amount: string; deposit_amount: string | null; available_from: string | null }>) =>
  apiData<ApiOwnerListing>(`/landlord/listings/${id}`, { method: 'PATCH', body: b });
export const listingAction = (id: number, action: 'submit' | 'pause' | 'resume' | 'archive') =>
  apiData<ApiOwnerListing>(`/landlord/listings/${id}/${action}`, { method: 'POST' });

export const uploadImages = (propertyId: number, files: File[]) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('images[]', f));
  return api<{ data: { id: number; url: string }[] }>(`/landlord/properties/${propertyId}/images`, { method: 'POST', body: fd });
};
/** Property image limits (`UploadImagesRequest`, `config/media.php`). Dimensions (≥ 800×600) are checked by the server. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_PER_UPLOAD = 20;
export const IMAGE_MAX_PER_PROPERTY = 30;
/** Split picked files into ones the API accepts (type and size) and a count of rejected ones. */
export function checkImageFiles(files: FileList | File[]) {
  const all = [...files];
  const ok = all.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= IMAGE_MAX_BYTES);
  return { ok, rejected: all.length - ok.length };
}
/** `PATCH …/images/{id}`: alt text (≤ 190 characters; empty clears it). */
export const updateImageAlt = (propertyId: number, imageId: number, alt: string) =>
  api(`/landlord/properties/${propertyId}/images/${imageId}`, { method: 'PATCH', body: { alt_text: alt.trim() || null } });
export const deleteImage = (propertyId: number, imageId: number) => api(`/landlord/properties/${propertyId}/images/${imageId}`, { method: 'DELETE' });
export const setCoverImage = (propertyId: number, imageId: number) => api(`/landlord/properties/${propertyId}/images/${imageId}/cover`, { method: 'POST' });
export const reorderImages = (propertyId: number, ids: number[]) => api(`/landlord/properties/${propertyId}/images/order`, { method: 'PUT', body: { ids } });

/** data:/blob: URL (photo picked in the browser) → File for multipart upload. */
export async function urlToFile(src: string, name: string): Promise<File> {
  const blob = await (await fetch(src)).blob();
  return new File([blob], `${name}.${(blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`, { type: blob.type || 'image/jpeg' });
}
