import React from "react";
import Dashboard from "./components/Dashboard";

/**
 * Smart Aquarium System - Web Dashboard
 * 
 * Hệ thống gồm:
 * - Cảm biến nhiệt độ (DS18B20)
 * - 2 Float switches (HIGH/LOW water level)
 * - Motor control (AUTO/MANUAL)
 * - KHÔNG có pH sensor (đã xóa)
 */

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <header className="max-w-6xl mx-auto mb-6">
        <h1 className="text-3xl font-semibold text-slate-800">
          🐠 Smart Aquarium Monitor
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Temperature, Water Level & Motor Control System
        </p>
      </header>
      <main className="max-w-6xl mx-auto">
        <Dashboard />
      </main>
    </div>
  );
}
