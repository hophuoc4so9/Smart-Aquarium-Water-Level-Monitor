import React from "react";

export default function WaterLevelGauge({ value = 0 }) {
  const level = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-6">
      <div className="w-36 h-56 bg-gradient-to-b from-sky-100 to-sky-300 rounded-xl relative overflow-hidden shadow-inner">
        <div
          className="absolute bottom-0 left-0 right-0 transition-all duration-700 ease-out"
          style={{ height: `${level}%` }}
        >
          <div className="h-full bg-gradient-to-b from-sky-600 to-sky-400 opacity-90 flex items-center justify-center text-white text-xl font-bold">
            {level}%
          </div>
        </div>
      </div>
      <div className="flex-1">
        <div className="text-sm text-slate-500 mb-2">Status</div>
        <div className="text-lg font-medium">
          {level >= 80 ? (
            <span className="text-rose-600">High</span>
          ) : level <= 20 ? (
            <span className="text-amber-600">Low</span>
          ) : (
            <span className="text-emerald-600">Normal</span>
          )}
        </div>
        <div className="mt-3 text-sm text-slate-500">Recommendations:</div>
        <ul className="mt-2 list-disc list-inside text-sm text-slate-600">
          {level <= 20 && (
            <li className="text-amber-700">
              Refill water to maintain healthy levels.
            </li>
          )}
          {level >= 80 && (
            <li className="text-rose-700">
              Check overflow and water displacement.
            </li>
          )}
          {level > 20 && level < 80 && (
            <li className="text-slate-600">
              Levels are good — monitor regularly.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
