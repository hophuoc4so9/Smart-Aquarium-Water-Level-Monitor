import React, { useEffect, useState, useRef } from "react";
import SensorCard from "./SensorCard";
import WaterLevelGauge from "./WaterLevelGauge";
import HistoryChart from "./HistoryChart";
import ControlButtons from "./ControlButtons";
import Toast from "./Toast";
import SettingsModal from "./SettingsModal";
import SockJS from "sockjs-client/dist/sockjs.min.js";
import { Client } from "@stomp/stompjs";
import AlertsPanel from "./AlertsPanel";

const initial = {
  waterLevel: 65,
  ph: 7.2,
  temp: 26.5,
};

export default function Dashboard() {
  const [data, setData] = useState(initial);
  const [toast, setToast] = useState("");
  const [pumpOn, setPumpOn] = useState(false);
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
      ph: Array.from({ length: 30 }, () => initial.ph),
      temp: Array.from({ length: 30 }, () => initial.temp),
    };
  });

  const stompClientRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const mockIntervalRef = useRef(null);

  useEffect(() => {
    // Start mock interval initially. If websocket connects, we'll clear it.
    mockIntervalRef.current = setInterval(() => {
      setData((prev) => ({
        waterLevel: Math.max(
          0,
          Math.min(100, prev.waterLevel + (Math.random() * 6 - 3))
        ),
        ph: +Math.max(
          6,
          Math.min(9, prev.ph + (Math.random() * 0.2 - 0.1))
        ).toFixed(2),
        temp: +Math.max(
          15,
          Math.min(35, prev.temp + (Math.random() * 0.6 - 0.3))
        ).toFixed(1),
      }));
    }, 2000);

    // Setup STOMP client and connect to backend WebSocket
    const wsUrl = window.location.origin.replace(/^http/, "ws") + "/ws";
    const client = new Client({
      webSocketFactory: () => new SockJS(wsUrl),
      debug: function (str) {
        /*console.log(str)*/
      },
      onConnect: (frame) => {
        setConnected(true);
        // stop mock data
        if (mockIntervalRef.current) {
          clearInterval(mockIntervalRef.current);
          mockIntervalRef.current = null;
        }
        client.subscribe("/topic/stream", (msg) => {
          try {
            const body = JSON.parse(msg.body);
            // message shape: { topic, data }
            if (body && body.data) {
              const d = body.data;
              // if device telemetry, map fields
              // accept either object or JSON string
              const payload = typeof d === "string" ? JSON.parse(d) : d;
              // update UI with payload (assume fields waterLevel, ph, temp)
              setData((prev) => ({
                waterLevel: payload.waterLevel ?? prev.waterLevel,
                ph: payload.ph ?? prev.ph,
                temp: payload.temp ?? prev.temp,
              }));
            }
          } catch (e) {
            console.error("Invalid WS message", e);
          }
        });
      },
      onStompError: (frame) => console.error("STOMP error", frame),
    });
    stompClientRef.current = client;
    client.activate();

    return () => {
      if (mockIntervalRef.current) {
        clearInterval(mockIntervalRef.current);
      }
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
        ph: push(h.ph, data.ph),
        temp: push(h.temp, data.temp),
      };
    });
  }, [data]);

  // Threshold checks -> produce alerts
  const TH = {
    waterLow: 20,
    waterHigh: 85,
    phLow: 6.8,
    phHigh: 8.0,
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
  const phAlert =
    data.ph < TH.phLow
      ? "pH too LOW"
      : data.ph > TH.phHigh
      ? "pH too HIGH"
      : "";
  const tempAlert =
    data.temp < TH.tempLow
      ? "Temperature too LOW"
      : data.temp > TH.tempHigh
      ? "Temperature too HIGH"
      : "";

  useEffect(() => {
    const messages = [waterAlert, phAlert, tempAlert].filter(Boolean);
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
  }, [waterAlert, phAlert, tempAlert]);

  function handlePumpToggle(next) {
    setPumpOn(next);
    setToast(next ? "Pump started" : "Pump stopped");
    setTimeout(() => setToast(""), 3000);
    // TODO: call backend API to control pump
  }

  function handleRefill() {
    setToast("Refill requested (mock)");
    setTimeout(() => setToast(""), 3000);
    // TODO: call backend API to trigger refill routine
  }

  function handleSaveThresholds(vals) {
    setThresholds(vals);
    localStorage.setItem("aq-thresholds", JSON.stringify(vals));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-xl font-medium mb-4">Water Level</h2>
          <WaterLevelGauge value={data.waterLevel} />
          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              Last updated: {new Date().toLocaleTimeString()}
            </div>
            <div>
              <button
                onClick={() => setSettingsOpen(true)}
                className="text-sm px-2 py-1 border rounded"
              >
                Settings
              </button>
            </div>
          </div>
          <ControlButtons
            onPumpToggle={handlePumpToggle}
            pumpOn={pumpOn}
            onRefill={handleRefill}
          />
        </div>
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
              { label: "pH", data: history.ph, color: "rgba(34,197,94,0.9)" },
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
          title="pH Level"
          value={data.ph}
          unit="pH"
          ranges={[
            { label: "Acidic", max: 6.9, color: "bg-rose-100" },
            { label: "Normal", max: 7.8, color: "bg-emerald-100" },
            { label: "Alkaline", max: 14, color: "bg-amber-100" },
          ]}
          alert={phAlert}
        />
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
      </div>
      <div className="mt-4">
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
