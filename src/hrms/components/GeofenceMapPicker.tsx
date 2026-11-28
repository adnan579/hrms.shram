'use client';

import { CheckCircle2, MapPin, Navigation, Plus } from 'lucide-react';
import { useState } from 'react';
import { hrmsFetch, useHrms } from './HrmsContext';

export function GeofenceMapPicker() {
  const { sites, refreshAuth } = useHrms();
  const [name, setName] = useState('');
  const [siteCode, setSiteCode] = useState('');
  const [stateCode, setStateCode] = useState('MH');
  const [city] = useState('Pune');
  const [geofenceLat, setGeofenceLat] = useState('18.7605');
  const [geofenceLng, setGeofenceLng] = useState('73.8636');
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState('200');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setSaving(true);
      setStatusMsg(null);
      await hrmsFetch('/api/hrms/sites', {
        method: 'POST',
        body: JSON.stringify({
          name,
          siteCode: siteCode || undefined,
          stateCode,
          city,
          geofenceLat: Number(geofenceLat),
          geofenceLng: Number(geofenceLng),
          geofenceRadiusMeters: Number(geofenceRadiusMeters),
        }),
      });
      setName('');
      setSiteCode('');
      setStatusMsg('Plant geofence site created and active for Gate Kiosk.');
      await refreshAuth();
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Existing Plants & Geofence Perimeter Cards */}
      <div className="space-y-4 lg:col-span-7">
        <h3 className="text-sm font-semibold text-white">
          Active Industrial Plants & GPS Geofence Perimeters ({sites.length})
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {sites.map((site) => (
            <div
              key={site.id}
              className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                  {site.site_code}
                </span>
                <span className="rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  State PT: {site.state_code}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-semibold text-white">
                {site.name}
              </h4>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {site.address || site.city}
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-[#1E293B] pt-2.5 font-mono text-xs text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-amber-400" />
                  {Number(site.geofence_lat).toFixed(4)},{' '}
                  {Number(site.geofence_lng).toFixed(4)}
                </span>
                <span className="text-white">
                  Radius: {site.geofence_radius_meters}m
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add New Plant / Geofence Form */}
      <form
        onSubmit={handleCreateSite}
        className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 lg:col-span-5"
      >
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">
            Add Factory Site & GPS Geofence
          </h3>
        </div>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Each plant automatically binds to its State PT & LWF statutory slab
          and enforces Haversine gate punch verification.
        </p>

        <div className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-[#94A3B8]">
              Plant Code
              <input
                type="text"
                placeholder="CHAKAN-PLT-03"
                value={siteCode}
                onChange={(e) => setSiteCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Statutory State
              <select
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              >
                <option value="MH">Maharashtra (MH)</option>
                <option value="GJ">Gujarat (GJ)</option>
                <option value="KA">Karnataka (KA)</option>
                <option value="TN">Tamil Nadu (TN)</option>
                <option value="HR">Haryana (HR)</option>
                <option value="UP">Uttar Pradesh (UP)</option>
                <option value="DL">Delhi (DL)</option>
                <option value="WB">West Bengal (WB)</option>
                <option value="RJ">Rajasthan (RJ)</option>
                <option value="MP">Madhya Pradesh (MP)</option>
              </select>
            </label>
          </div>

          <label className="block text-[#94A3B8]">
            Plant / Unit Name
            <input
              type="text"
              required
              placeholder="Bhosari MIDC CNC Machining Unit 3"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
            />
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block text-[#94A3B8]">
              Latitude
              <input
                type="text"
                value={geofenceLat}
                onChange={(e) => setGeofenceLat(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-2.5 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Longitude
              <input
                type="text"
                value={geofenceLng}
                onChange={(e) => setGeofenceLng(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-2.5 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Radius (m)
              <input
                type="number"
                value={geofenceRadiusMeters}
                onChange={(e) => setGeofenceRadiusMeters(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-2.5 py-2 font-mono text-white"
              />
            </label>
          </div>

          {statusMsg && (
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2.5 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Saving Plant Geofence...' : 'Create Plant Geofence'}
          </button>
        </div>
      </form>
    </div>
  );
}
