import React from "react";

export default function ControlButtons({
  onPumpToggle,
  pumpOn,
  onRefill,
  deviceId,
}) {
  const API_BASE = import.meta.env.VITE_API_BASE ?? "";

  async function callMotorCommand(cmd, params = {}) {
    try {
      // Build query string
      const qp = new URLSearchParams({ cmd, ...params }).toString();
      const url = `${API_BASE}/api/control/motor?${qp}`;
      const res = await fetch(url, { method: "POST" });
      return res.ok;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  async function handlePump() {
    // Map pump on/off to motor commands (FORWARD = start, STOP = stop)
    const ok = await callMotorCommand(pumpOn ? "STOP" : "FORWARD");
    onPumpToggle && onPumpToggle(!pumpOn);
    return ok;
  }

  async function handleRefill() {
    // Try calling backend motor with DUTY (duty example 600)
    const ok = await callMotorCommand("DUTY", { duty: 600 });
    onRefill && onRefill();
    return ok;
  }

  return (
    <div className="mt-4 flex gap-3">
      <button
        onClick={handlePump}
        className={`px-3 py-2 rounded-md text-white ${
          pumpOn ? "bg-red-600" : "bg-green-600"
        }`}
      >
        {pumpOn ? "Stop Pump" : "Start Pump"}
      </button>
      <button
        onClick={handleRefill}
        className="px-3 py-2 rounded-md bg-blue-600 text-white"
      >
        Refill
      </button>
    </div>
  );
}
