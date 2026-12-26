import React, { useState } from 'react';
import { AlertCircle, Plus, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';

interface AddEquipmentModalProps {
  onClose: () => void;
  onCreated: () => Promise<void>;
}

const IMAGE_PRESETS = [
  {
    label: 'Cinema Camera Rig',
    url: '/src/assets/images/gear_cinema_camera_1795715870506.jpg',
  },
  {
    label: 'Mirrorless Hard Case Kit',
    url: '/src/assets/images/gear_mirrorless_kit_1795715870829.jpg',
  },
  {
    label: 'Cinema Prime Lens Set',
    url: '/src/assets/images/gear_prime_lens_set_1795715872483.jpg',
  },
  {
    label: 'Anamorphic Cinema Prime',
    url: '/src/assets/images/product_anamorphic_lens_1796555233684.jpg',
  },
  {
    label: 'Telephoto Cinema Zoom',
    url: '/src/assets/images/product_telephoto_zoom_1796555236619.jpg',
  },
  {
    label: 'Studio COB LED Lighting',
    url: '/src/assets/images/gear_studio_lighting_1795715871460.jpg',
  },
  {
    label: 'RGB Pixel LED Tubes (Flight Case)',
    url: '/src/assets/images/product_led_tubes_1796555232881.jpg',
  },
  {
    label: 'Field Audio & Boom Kit',
    url: '/src/assets/images/gear_field_audio_1795715873327.jpg',
  },
  {
    label: 'Wireless Lavalier RX/TX Kit',
    url: '/src/assets/images/product_wireless_lavalier_1796555233617.jpg',
  },
  {
    label: '3-Axis Motorized Gimbal Stabilizer',
    url: '/src/assets/images/product_gimbal_stabilizer_1796555231313.jpg',
  },
  {
    label: '7-Inch Field Cinema Monitor',
    url: '/src/assets/images/product_cinema_monitor_1796555232355.jpg',
  },
  {
    label: 'Carbon Tripod & Fluid Head',
    url: '/src/assets/images/product_tripod_fluidhead_1796555231661.jpg',
  },
  {
    label: 'Camera Track Slider & Dolly',
    url: '/src/assets/images/product_dolly_slider_1796555234496.jpg',
  },
  {
    label: 'Cinema Aerial Quadcopter Drone',
    url: '/src/assets/images/product_cinema_drone_1796555232029.jpg',
  },
  {
    label: 'V-Mount Power & CFexpress Media Pack',
    url: '/src/assets/images/product_power_media_1796555233453.jpg',
  },
];

const CATEGORY_DEFAULT_PHOTO: Record<string, string> = {
  'Cinema Kit': '/src/assets/images/gear_cinema_camera_1795715870506.jpg',
  'Camera Body': '/src/assets/images/gear_mirrorless_kit_1795715870829.jpg',
  Lens: '/src/assets/images/gear_prime_lens_set_1795715872483.jpg',
  Lighting: '/src/assets/images/gear_studio_lighting_1795715871460.jpg',
  Audio: '/src/assets/images/gear_field_audio_1795715873327.jpg',
  Stabilizer: '/src/assets/images/product_gimbal_stabilizer_1796555231313.jpg',
  'Monitor & Video': '/src/assets/images/product_cinema_monitor_1796555232355.jpg',
  'Grip & Support': '/src/assets/images/product_tripod_fluidhead_1796555231661.jpg',
  'Aerial & Drone': '/src/assets/images/product_cinema_drone_1796555232029.jpg',
  'Power & Media': '/src/assets/images/product_power_media_1796555233453.jpg',
};

export function AddEquipmentModal({ onClose, onCreated }: AddEquipmentModalProps) {
  const [assetTag, setAssetTag] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Cinema Kit');
  const [brand, setBrand] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [locationBay, setLocationBay] = useState('Vault A · Shelf 4');
  const [replacementValue, setReplacementValue] = useState('4500');
  const [conditionGrade, setConditionGrade] = useState('Excellent');
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [customPhotoSelected, setCustomPhotoSelected] = useState(false);
  const [description, setDescription] = useState('');
  const [kitContents, setKitContents] = useState('');
  const [amazonPrimeUrl, setAmazonPrimeUrl] = useState('');
  const [otherRetailerUrl, setOtherRetailerUrl] = useState('');
  const [otherRetailerName, setOtherRetailerName] = useState('B&H Photo Video');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    const purchaseLinks: Array<{ retailer: string; url: string; primeEligible?: boolean }> = [];
    if (amazonPrimeUrl.trim()) {
      purchaseLinks.push({
        retailer: 'Amazon Prime',
        url: amazonPrimeUrl.trim(),
        primeEligible: true,
      });
    }
    if (otherRetailerUrl.trim() && otherRetailerName.trim()) {
      purchaseLinks.push({
        retailer: otherRetailerName.trim(),
        url: otherRetailerUrl.trim(),
        primeEligible: false,
      });
    }

    try {
      await apiFetch('/api/equipment', {
        method: 'POST',
        body: JSON.stringify({
          assetTag,
          name,
          category,
          brand,
          serialNumber,
          locationBay,
          replacementValue: Number(replacementValue) || 0,
          conditionGrade,
          imageUrl,
          description,
          kitContents,
          purchaseLink: amazonPrimeUrl.trim() || otherRetailerUrl.trim() || undefined,
          purchaseLinks: purchaseLinks.length > 0 ? purchaseLinks : undefined,
        }),
      });
      await onCreated();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to catalog new equipment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-gear-title"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 id="add-gear-title" className="text-lg font-semibold text-zinc-900">
              Catalog Studio Equipment
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Register a camera body, lens set, or production kit in PostgreSQL
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            aria-label="Close add equipment dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Asset Tag
              </label>
              <input
                type="text"
                required
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                placeholder="CAM-004"
                className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-zinc-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Equipment Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ARRI Alexa Mini LF Package"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setCategory(nextCat);
                  if (!customPhotoSelected && CATEGORY_DEFAULT_PHOTO[nextCat]) {
                    setImageUrl(CATEGORY_DEFAULT_PHOTO[nextCat]);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              >
                <option value="Cinema Kit">Cinema Kit</option>
                <option value="Camera Body">Camera Body</option>
                <option value="Lens">Lens</option>
                <option value="Lighting">Lighting</option>
                <option value="Audio">Audio</option>
                <option value="Stabilizer">Stabilizer</option>
                <option value="Monitor & Video">Monitor &amp; Video</option>
                <option value="Grip & Support">Grip &amp; Support</option>
                <option value="Aerial & Drone">Aerial &amp; Drone</option>
                <option value="Power & Media">Power &amp; Media</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Brand
              </label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="ARRI"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Serial Number
              </label>
              <input
                type="text"
                required
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="AMLF-2026-991"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Bay Location
              </label>
              <input
                type="text"
                value={locationBay}
                onChange={(e) => setLocationBay(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Insured Value (USD)
              </label>
              <input
                type="number"
                min="0"
                value={replacementValue}
                onChange={(e) => setReplacementValue(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Initial Condition
              </label>
              <select
                value={conditionGrade}
                onChange={(e) => setConditionGrade(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              >
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Studio Product Photograph
            </label>
            <div className="flex items-center gap-3">
              <img
                src={imageUrl}
                alt="Selected product preview"
                referrerPolicy="no-referrer"
                className="w-20 h-[60px] object-cover rounded-lg border border-zinc-200 bg-zinc-100 shrink-0"
              />
              <select
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setCustomPhotoSelected(true);
                }}
                className="flex-1 px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              >
                {IMAGE_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Technical Summary
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Sensor format, mount type, power setup, and recommended shoot applications..."
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Kit Manifest (Comma-Separated)
            </label>
            <input
              type="text"
              required
              value={kitContents}
              onChange={(e) => setKitContents(e.target.value)}
              placeholder="Camera Body, PL Mount, EVF, 2x 2TB Media, 3x Batteries, Hard Case"
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-zinc-100">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Purchase Link — Amazon Prime (Optional)
              </label>
              <input
                type="url"
                value={amazonPrimeUrl}
                onChange={(e) => setAmazonPrimeUrl(e.target.value)}
                placeholder="https://www.amazon.com/dp/..."
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Other Retailer Link (Optional)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={otherRetailerName}
                  onChange={(e) => setOtherRetailerName(e.target.value)}
                  placeholder="B&H Photo"
                  className="w-28 px-2.5 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                />
                <input
                  type="url"
                  value={otherRetailerUrl}
                  onChange={(e) => setOtherRetailerUrl(e.target.value)}
                  placeholder="https://www.bhphotovideo.com/..."
                  className="flex-1 px-2.5 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300"
            >
              <Plus className="w-3.5 h-3.5" />
              {submitting ? 'Adding...' : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
