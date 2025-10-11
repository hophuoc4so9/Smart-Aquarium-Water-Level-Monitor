import React, { useState, useEffect } from "react";

/**
 * Component để điều khiển chế độ AUTO/MANUAL của ESP32
 */
export default function ModeControl({ currentMode, onModeChange }) {
  const [mode, setMode] = useState(currentMode || "AUTO");
  const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8080";

  useEffect(() => {
    if (currentMode) setMode(currentMode);
  }, [currentMode]);

  async function handleModeChange(newMode) {
    try {
      const url = `${API_BASE}/api/control/mode?mode=${newMode}`;
      const res = await fetch(url, { method: "POST" });
      if (res.ok) {
        setMode(newMode);
        onModeChange && onModeChange(newMode);
      } else {
        console.error("Failed to set mode:", res.statusText);
      }
    } catch (e) {
      console.error("Error setting mode:", e);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow p-6">
      <h2 className="text-xl font-medium mb-4">Control Mode</h2>
      <div className="flex gap-3">
        <button
          onClick={() => handleModeChange("AUTO")}
          className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors ${
            mode === "AUTO"
              ? "bg-blue-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          🤖 AUTO Mode
        </button>
        <button
          onClick={() => handleModeChange("MANUAL")}
          className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors ${
            mode === "MANUAL"
              ? "bg-orange-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          ✋ MANUAL Mode
        </button>
      </div>
      <div className="mt-4 text-sm text-gray-600">
        <p className="mb-2">
          <strong>Current Mode:</strong>{" "}
          <span className={mode === "AUTO" ? "text-blue-600" : "text-orange-600"}>
            {mode}
          </span>
        </p>
        <p className="text-xs">
          {mode === "AUTO"
            ? "⚙️ System automatically controls pump based on water level"
            : "✋ Manual control - use buttons below to control pump"}
        </p>
      </div>
    </div>
  );
}
