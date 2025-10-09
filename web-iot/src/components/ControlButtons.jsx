import React from "react";

export default function ControlButtons({ onPumpToggle, pumpOn, onRefill }) {
  return (
    <div className="mt-4 flex gap-3">
      <button
        onClick={() => onPumpToggle(!pumpOn)}
        className={`px-3 py-2 rounded-md text-white ${
          pumpOn ? "bg-red-600" : "bg-green-600"
        }`}
      >
        {pumpOn ? "Stop Pump" : "Start Pump"}
      </button>
      <button
        onClick={onRefill}
        className="px-3 py-2 rounded-md bg-blue-600 text-white"
      >
        Refill
      </button>
    </div>
  );
}
