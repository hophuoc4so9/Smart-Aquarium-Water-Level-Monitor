package backend_iot_aquarium.backend_iot_aquarium.service;

import backend_iot_aquarium.backend_iot_aquarium.model.Telemetry;
import backend_iot_aquarium.backend_iot_aquarium.repository.TelemetryRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.io.IOException;

@Service
public class TelemetryService {

    private final TelemetryRepository repository;
    private final AlertService alertService;
    private final ObjectMapper mapper = new ObjectMapper();

    public TelemetryService(TelemetryRepository repository, AlertService alertService) {
        this.repository = repository;
        this.alertService = alertService;
    }

    public void processIncoming(String payload) {
        try {
            JsonNode n = mapper.readTree(payload);
            Telemetry t = new Telemetry();
            if (n.has("temperature")) t.setTemperature(n.get("temperature").asDouble());
            if (n.has("waterLevel")) t.setWaterLevel(n.get("waterLevel").asDouble());
            // ESP32-specific fields (from your main.cpp status JSON)
            if (n.has("floatHigh")) t.setFloatHigh(n.get("floatHigh").asBoolean());
            if (n.has("floatLow")) t.setFloatLow(n.get("floatLow").asBoolean());
            if (n.has("motorRunning")) t.setMotorRunning(n.get("motorRunning").asBoolean());
            if (n.has("duty")) t.setDuty(n.get("duty").asInt());
            if (n.has("mode")) t.setMode(n.get("mode").asText());
            if (n.has("uptime_ms")) t.setUptimeMs(n.get("uptime_ms").asLong());
            t.setRawPayload(payload);
            repository.save(t);
            alertService.evaluate(t);
        } catch (IOException e) {
            // if not JSON, still save raw
            Telemetry t = new Telemetry();
            t.setRawPayload(payload);
            repository.save(t);
        }
    }
}
