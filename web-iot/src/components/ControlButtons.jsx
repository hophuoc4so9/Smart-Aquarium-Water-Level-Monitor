import React from "react";

export default function ControlButtons({
  onPumpToggle,
  pumpOn,
  onRefill,
  deviceId,
}) {
  async function callCommand(action, duration) {
    if (!deviceId) return false;
    try {
      const body = duration ? { action, duration } : { action };
      const res = await fetch(`/api/devices/${deviceId}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return res.ok;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  async function handlePump() {
    if (deviceId) {
      const ok = await callCommand(pumpOn ? "pump_off" : "pump_on");
      onPumpToggle && onPumpToggle(!pumpOn);
      return ok;
    }
    onPumpToggle && onPumpToggle(!pumpOn);
    return true;
  }

  async function handleRefill() {
    if (deviceId) {
      // default: refill until 40% or 120s
      const ok = await callCommand("refill", 120);
      onRefill && onRefill();
      return ok;
    }
    onRefill && onRefill();
    return true;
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
