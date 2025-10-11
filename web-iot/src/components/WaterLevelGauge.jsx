import React from "react";

export default function WaterLevelGauge({ value = 0, floatHigh, floatLow }) {
  const level = Math.max(0, Math.min(100, Math.round(value)));
  
  // Log float switch status for debugging
  console.log('[WaterLevelGauge] floatHigh:', floatHigh, 'floatLow:', floatLow, 'level:', level);
  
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
          {floatHigh && floatLow ? (
            <span className="text-blue-600">Tank Full</span>
          ) : floatHigh && !floatLow ? (
            <span className="text-rose-600">⚠️ IMPOSSIBLE STATE</span>
          ) : !floatHigh && floatLow ? (
            <span className="text-emerald-600">Normal</span>
          ) : (
            <span className="text-amber-600">Low - Need Refill</span>
          )}
        </div>
        
        {/* Float switch indicators */}
        {(floatHigh !== undefined || floatLow !== undefined) && (
          <div className="mt-2 flex gap-2 text-xs">
            {floatHigh !== undefined && (
              <div className={`px-2 py-1 rounded ${floatHigh ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                High: {floatHigh ? '●' : '○'}
              </div>
            )}
            {floatLow !== undefined && (
              <div className={`px-2 py-1 rounded ${floatLow ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                Low: {floatLow ? '●' : '○'}
              </div>
            )}
          </div>
        )}
        
        <div className="mt-3 text-sm text-slate-500">Recommendations:</div>
        <ul className="mt-2 list-disc list-inside text-sm text-slate-600">
          {!floatLow && !floatHigh && (
            <li className="text-red-700 font-medium">
              Water level CRITICALLY LOW - Refill immediately!
            </li>
          )}
          {floatHigh && !floatLow && (
            <li className="text-rose-700 font-medium">
              Unusual state: Check float switch wiring!
            </li>
          )}
          {floatHigh && floatLow && (
            <li className="text-blue-700">
              Tank is full - may trigger automatic drain.
            </li>
          )}
          {floatLow && !floatHigh && (
            <li className="text-slate-600">
              Levels are good — monitor regularly.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
