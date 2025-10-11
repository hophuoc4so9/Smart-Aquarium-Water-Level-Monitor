import React, { useEffect, useState, useRef } from "react";
import SensorCard from "./SensorCard";
import WaterLevelGauge from "./WaterLevelGauge";
import HistoryChart from "./HistoryChart";
import ControlButtons from "./ControlButtons";
import ModeControl from "./ModeControl";
import Toast from "./Toast";
import SettingsModal from "./SettingsModal";
import SockJS from "sockjs-client/dist/sockjs.min.js";
import { Client } from "@stomp/stompjs";
import AlertsPanel from "./AlertsPanel";

const initial = {
  waterLevel: 50,
  temp: 25.0,
  floatHigh: false,
  floatLow: false,
};

export default function Dashboard() {
  const [data, setData] = useState(initial);
  const [toast, setToast] = useState("");
  const [pumpOn, setPumpOn] = useState(false);
  const [mode, setMode] = useState("AUTO");
  const [motorDirection, setMotorDirection] = useState("STOP"); // NEW: track motor direction
  const [alerts, setAlerts] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thresholds, setThresholds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("aq-thresholds")) || {};
    } catch (e) {
      return {};
    }
  });

  const [history, setHistory] = useState(() => {
    const labels = Array.from({ length: 30 }, (_, i) => "");
    return {
      labels,
      water: Array.from({ length: 30 }, () => initial.waterLevel),
      temp: Array.from({ length: 30 }, () => initial.temp),
    };
  });

  const stompClientRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const mockIntervalRef = useRef(null);
  const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8080";

  // Fetch latest status from backend on mount
  useEffect(() => {
    async function fetchLatest() {
      try {
        const res = await fetch(`${API_BASE}/api/control/status/latest`);
        if (res.ok) {
          const telemetry = await res.json();
          console.log("Latest telemetry:", telemetry);
          updateDataFromTelemetry(telemetry);
        }
      } catch (e) {
        console.error("Failed to fetch latest status:", e);
      }
    }
    fetchLatest();
  }, []);

  function updateDataFromTelemetry(payload) {
    // Map ESP32 telemetry fields to UI state
    console.log('[Dashboard] Received telemetry:', payload);
    const newData = { ...data };
    
    if (payload.temperature !== undefined && payload.temperature !== null) {
      newData.temp = parseFloat(payload.temperature);
    }
    
    if (payload.floatHigh !== undefined) {
      newData.floatHigh = payload.floatHigh === true || payload.floatHigh === "true";
      console.log('[Dashboard] floatHigh:', payload.floatHigh, '->', newData.floatHigh);
    }
    
    if (payload.floatLow !== undefined) {
      newData.floatLow = payload.floatLow === true || payload.floatLow === "true";
      console.log('[Dashboard] floatLow:', payload.floatLow, '->', newData.floatLow);
    }
    
    // Calculate water level percentage from float switches
    // Logic: floatXXX = true nghĩa là phao đã nổi (có nước ở mức đó)
    // floatHigh=true AND floatLow=true  -> Tank FULL (95%) - cả 2 phao đều nổi
    // floatHigh=false AND floatLow=true -> Normal level (50%) - chỉ phao thấp nổi
    // floatHigh=true AND floatLow=false -> IMPOSSIBLE (phao cao nổi mà phao thấp chưa nổi???)
    // floatHigh=false AND floatLow=false -> LOW level (15%) - cả 2 phao đều chưa nổi
    if (newData.floatHigh && newData.floatLow) {
      newData.waterLevel = 95;  // Tank full - cả 2 phao đều nổi
    } else if (!newData.floatHigh && newData.floatLow) {
      newData.waterLevel = 50;  // Normal level - chỉ phao thấp nổi
    } else if (newData.floatHigh && !newData.floatLow) {
      // Impossible case: phao cao nổi nhưng phao thấp chưa nổi
      // Có thể do lỗi phần cứng hoặc đấu dây sai
      newData.waterLevel = 20;  
      console.warn('[Dashboard] ⚠️ IMPOSSIBLE STATE: floatHigh=true but floatLow=false!');
    } else {
      newData.waterLevel = 15;  // Low level - cả 2 phao đều chưa nổi (cần châm nước gấp!)
    }
    
    if (payload.motorRunning !== undefined) {
      const isRunning = payload.motorRunning === true || payload.motorRunning === "true";
      setPumpOn(isRunning);
    }
    
    // NEW: Update motor direction from ESP32
    if (payload.direction !== undefined) {
      setMotorDirection(payload.direction);
      console.log("[Dashboard] Motor direction:", payload.direction);
    }
    
    if (payload.mode !== undefined) {
      setMode(payload.mode);
    }
    
    setData(newData);
  }

  useEffect(() => {
    // Setup STOMP client and connect to backend WebSocket
    // SockJS requires http:// or https:// URL, NOT ws://
    const wsUrl = `${API_BASE}/ws`;
    console.log("Connecting to WebSocket:", wsUrl);
    
    const client = new Client({
      webSocketFactory: () => new SockJS(wsUrl),
      debug: function (str) {
        console.log("STOMP:", str);
      },
      onConnect: (frame) => {
        console.log("WebSocket connected!");
        setConnected(true);
        
        client.subscribe("/topic/stream", (msg) => {
          try {
            const body = JSON.parse(msg.body);
            console.log("WebSocket message:", body);
            
            if (body && body.data) {
              const payload = typeof body.data === "string" ? JSON.parse(body.data) : body.data;
              updateDataFromTelemetry(payload);
            }
          } catch (e) {
            console.error("Invalid WS message", e);
          }
        });
      },
      onStompError: (frame) => {
        console.error("STOMP error", frame);
        setConnected(false);
      },
      onDisconnect: () => {
        console.log("WebSocket disconnected");
        setConnected(false);
      },
    });
    
    stompClientRef.current = client;
    client.activate();

    return () => {
      if (client) {
        client.deactivate();
      }
    };
  }, []);

  // Update history whenever `data` changes
  useEffect(() => {
    setHistory((h) => {
      const push = (arr, v) => [...arr.slice(1), v];
      return {
        labels: [...h.labels.slice(1), new Date().toLocaleTimeString()],
        water: push(h.water, data.waterLevel),
        temp: push(h.temp, data.temp),
      };
    });
  }, [data]);

  // Threshold checks -> produce alerts
  const TH = {
    waterLow: 20,
    waterHigh: 85,
    tempLow: 18,
    tempHigh: 30,
    ...thresholds,
  };
  const waterAlert =
    data.waterLevel <= TH.waterLow
      ? "Water level LOW"
      : data.waterLevel >= TH.waterHigh
      ? "Water level HIGH"
      : "";
  const tempAlert =
    data.temp < TH.tempLow
      ? "Temperature too LOW"
      : data.temp > TH.tempHigh
      ? "Temperature too HIGH"
      : "";

  useEffect(() => {
    const messages = [waterAlert, tempAlert].filter(Boolean);
    if (messages.length > 0) {
      const msg = messages.join(" • ");
      setToast(msg);
      setAlerts((a) => [
        ...a.slice(-49),
        { message: msg, ts: new Date().toLocaleString(), level: "WARN" },
      ]);
      const t = setTimeout(() => setToast(""), 6000);
      return () => clearTimeout(t);
    }
  }, [waterAlert, tempAlert]);

  function handlePumpToggle(next) {
    setPumpOn(next);
    setToast(next ? "Pump started" : "Pump stopped");
    setTimeout(() => setToast(""), 3000);
  }

  function handleRefill() {
    setToast("Refill requested");
    setTimeout(() => setToast(""), 3000);
  }

  function handleModeChange(newMode) {
    setMode(newMode);
    setToast(`Mode changed to ${newMode}`);
    setTimeout(() => setToast(""), 3000);
  }

  function handleSaveThresholds(vals) {
    setThresholds(vals);
    localStorage.setItem("aq-thresholds", JSON.stringify(vals));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Mode Control */}
        <ModeControl currentMode={mode} onModeChange={handleModeChange} />
        
        {/* Water Level Display */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-xl font-medium mb-4">Water Level</h2>
          <WaterLevelGauge 
            value={data.waterLevel}
            floatHigh={data.floatHigh}
            floatLow={data.floatLow}
          />
          
          {/* Float Switch Status */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className={`p-3 rounded-lg ${data.floatHigh ? 'bg-blue-100' : 'bg-gray-100'}`}>
              <div className="text-sm font-medium text-gray-700">Float HIGH</div>
              <div className={`text-lg font-bold ${data.floatHigh ? 'text-blue-600' : 'text-gray-400'}`}>
                {data.floatHigh ? "🌊 FULL" : "○ Open"}
              </div>
            </div>
            <div className={`p-3 rounded-lg ${data.floatLow ? 'bg-green-100' : 'bg-red-100'}`}>
              <div className="text-sm font-medium text-gray-700">Float LOW</div>
              <div className={`text-lg font-bold ${data.floatLow ? 'text-green-600' : 'text-red-600'}`}>
                {data.floatLow ? "✓ OK" : "⚠ LOW"}
              </div>
            </div>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              Last updated: {new Date().toLocaleTimeString()}
              {connected && <span className="ml-2 text-green-600">● Connected</span>}
              {!connected && <span className="ml-2 text-red-600">● Disconnected</span>}
            </div>
            <div>
              <button
                onClick={() => setSettingsOpen(true)}
                className="text-sm px-2 py-1 border rounded hover:bg-gray-50"
              >
                ⚙️ Settings
              </button>
            </div>
          </div>
          
          {/* System Status Summary */}
          <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs font-medium text-slate-600 mb-2">System Status:</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500">Mode:</span>{' '}
                <span className={`font-bold ${mode === 'AUTO' ? 'text-blue-600' : 'text-orange-600'}`}>
                  {mode}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Pump:</span>{' '}
                <span className={`font-bold ${pumpOn ? 'text-green-600' : 'text-gray-400'}`}>
                  {pumpOn ? 'RUNNING' : 'STOPPED'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Direction:</span>{' '}
                <span className="font-bold text-slate-700">{motorDirection}</span>
              </div>
              <div>
                <span className="text-slate-500">Water Level:</span>{' '}
                <span className="font-bold text-blue-600">{data.waterLevel}%</span>
              </div>
            </div>
          </div>
          
          {/* Control Buttons - only enabled in MANUAL mode */}
          {mode === "MANUAL" && (
            <ControlButtons
              onPumpToggle={handlePumpToggle}
              pumpOn={pumpOn}
              onRefill={handleRefill}
              motorDirection={motorDirection}
            />
          )}
          {mode === "AUTO" && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
              ⚙️ Pump is controlled automatically based on water level
            </div>
          )}
        </div>
        
        {/* History Chart */}
        <div className="mt-6">
          <HistoryChart
            title="Recent sensor values"
            labels={history.labels}
            series={[
              {
                label: "Water %",
                data: history.water,
                color: "rgba(14,165,233,0.9)",
              },
              {
                label: "Temp °C",
                data: history.temp,
                color: "rgba(234,88,12,0.9)",
              },
            ]}
          />
        </div>
      </div>

      <div className="space-y-6">
        <SensorCard
          title="Temperature"
          value={data.temp}
          unit="°C"
          ranges={[
            { label: "Cold", max: 20, color: "bg-blue-100" },
            { label: "Ideal", max: 28, color: "bg-emerald-100" },
            { label: "Hot", max: 40, color: "bg-amber-100" },
          ]}
          alert={tempAlert}
        />
        
        {/* Pump Status Card */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-xl font-medium mb-4">Pump Status</h2>
          <div className={`p-4 rounded-lg text-center ${
            motorDirection === 'FORWARD' ? 'bg-green-100' : 
            motorDirection === 'BACKWARD' ? 'bg-orange-100' : 
            'bg-gray-100'
          }`}>
            <div className="text-3xl mb-2">
              {motorDirection === 'FORWARD' ? "⬆️" : 
               motorDirection === 'BACKWARD' ? "⬇️" : 
               "○"}
            </div>
            <div className={`text-lg font-bold ${
              motorDirection === 'FORWARD' ? 'text-green-600' : 
              motorDirection === 'BACKWARD' ? 'text-orange-600' : 
              'text-gray-400'
            }`}>
              {motorDirection === 'FORWARD' ? "PUMPING UP" : 
               motorDirection === 'BACKWARD' ? "DRAINING" : 
               "STOPPED"}
            </div>
            {motorDirection !== 'STOPPED' && (
              <div className="text-xs text-gray-600 mt-1">
                Direction: {motorDirection}
              </div>
            )}
          </div>
        </div>
        
        <AlertsPanel alerts={alerts} />
      </div>
      
      <Toast
        message={toast}
        type={
          toast
            ? toast.includes("too") ||
              toast.includes("LOW") ||
              toast.includes("HIGH")
              ? "warn"
              : "info"
            : "info"
        }
      />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveThresholds}
      />
    </div>
  );
}
