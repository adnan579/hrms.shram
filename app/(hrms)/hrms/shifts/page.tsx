'use client';

import { Clock, Moon, Plus, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { GeofenceMapPicker } from '../../../../src/hrms/components/GeofenceMapPicker';
import {
  formatInrFromPaise,
  hrmsFetch,
} from '../../../../src/hrms/components/HrmsContext';

type ShiftTemplate = {
  id: string;
  shift_code: string;
  name: string;
  start_time: string;
  end_time: string;
  grace_late_mins: number;
  night_allowance_paise: number;
  is_night_shift: boolean;
};

export default function HrmsShiftsPage() {
  const [shifts, setShifts] = useState<ShiftTemplate[]>([]);
  const [shiftCode, setShiftCode] = useState('');
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [allowanceRupees, setAllowanceRupees] = useState('0');
  const [isNightShift, setIsNightShift] = useState(false);

  const loadShifts = useCallback(async () => {
    try {
      const data = await hrmsFetch<{ shifts: ShiftTemplate[] }>(
        '/api/hrms/shifts',
      );
      setShifts(data.shifts || []);
    } catch {
      setShifts([]);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const handleAddShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await hrmsFetch('/api/hrms/shifts', {
      method: 'POST',
      body: JSON.stringify({
        shiftCode: shiftCode || undefined,
        name,
        startTime,
        endTime,
        nightAllowancePaise: Math.round(Number(allowanceRupees) * 100),
        isNightShift,
      }),
    });
    setShiftCode('');
    setName('');
    await loadShifts();
  };

  return (
    <div className="space-y-8">
      <GeofenceMapPicker />

      {/* Shift Rotations & Night Allowance Configurator */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h3 className="text-sm font-semibold text-white">
            Factory Shift Templates & Night Shift Allowances ({shifts.length})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {shifts.map((sh) => (
              <div
                key={sh.id}
                className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                    {sh.shift_code}
                  </span>
                  {sh.is_night_shift ? (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                      <Moon className="h-3 w-3" />
                      Night Shift
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      <Sun className="h-3 w-3" />
                      Day / Second
                    </span>
                  )}
                </div>
                <h4 className="mt-2 text-sm font-semibold text-white">
                  {sh.name}
                </h4>
                <div className="mt-2 flex items-center justify-between font-mono text-xs text-[#94A3B8]">
                  <span>
                    {sh.start_time} – {sh.end_time}
                  </span>
                  <span className="text-amber-300">
                    Allowance:{' '}
                    {formatInrFromPaise(Number(sh.night_allowance_paise || 0))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAddShift}
          className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">
              Add Shift Template
            </h3>
          </div>
          <div className="mt-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[#94A3B8]">
                Shift Code
                <input
                  type="text"
                  placeholder="RELIEF-D"
                  value={shiftCode}
                  onChange={(e) => setShiftCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
                />
              </label>
              <label className="block text-[#94A3B8]">
                Night Allowance (INR)
                <input
                  type="number"
                  value={allowanceRupees}
                  onChange={(e) => setAllowanceRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
            </div>

            <label className="block text-[#94A3B8]">
              Shift Name
              <input
                type="text"
                required
                placeholder="Continuous Casting Shift D"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[#94A3B8]">
                Start Time
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block text-[#94A3B8]">
                End Time
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[#94A3B8]">
              <input
                type="checkbox"
                checked={isNightShift}
                onChange={(e) => setIsNightShift(e.target.checked)}
              />
              Mark as Night Shift (OSH Code Night Safeguards)
            </label>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2.5 font-semibold text-white hover:bg-amber-600"
            >
              <Plus className="h-4 w-4" />
              Create Shift Template
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
