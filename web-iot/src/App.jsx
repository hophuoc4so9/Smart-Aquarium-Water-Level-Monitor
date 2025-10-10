import React from "react";
import Dashboard from "./components/Dashboard";

export default function App() {
  return (
    <div className="min-h-screen p-6">
      <header className="max-w-6xl mx-auto mb-6">
        <h1 className="text-3xl font-semibold">Smart Aquarium — Dashboard</h1>
        <p className="text-sm text-slate-500">
          Monitoring water level, pH and temperature in real time
        </p>
      </header>
      <main className="max-w-6xl mx-auto">
        <Dashboard />
      </main>
    </div>
  );
}
