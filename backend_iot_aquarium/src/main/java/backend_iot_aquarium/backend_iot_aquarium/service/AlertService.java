package backend_iot_aquarium.backend_iot_aquarium.service;

import backend_iot_aquarium.backend_iot_aquarium.model.Telemetry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;

@Service
public class AlertService {

    @Value("${alerts.temperature.high}")
    private double highTemp;

    @Value("${alerts.temperature.low}")
    private double lowTemp;

    private final MqttService mqttService;

    public AlertService(@Lazy MqttService mqttService) {
        this.mqttService = mqttService;
    }

    public void evaluate(Telemetry t) {
        // Temperature alerts (if present)
        if (t.getTemperature() != null) {
            if (t.getTemperature() > highTemp) {
                String msg = "ALERT: temperature high=" + t.getTemperature();
                System.out.println(msg);
                mqttService.publish("alerts/temperature", msg);
            } else if (t.getTemperature() < lowTemp) {
                String msg = "ALERT: temperature low=" + t.getTemperature();
                System.out.println(msg);
                mqttService.publish("alerts/temperature", msg);
            }
        }

        // Water level alert: if floatLow is present and false -> water is below minimum
        if (t.getFloatLow() != null) {
            if (!t.getFloatLow()) {
                String msg = "ALERT: water level LOW (floatLow=false)";
                System.out.println(msg);
                mqttService.publish("alerts/waterlevel", msg);
            }
        }

        // also check for high water level (floatHigh == true)
        alertIfHighWater(t);
    }

    /**
     * Public helper to alert when the high float is triggered (tank is full).
     * This is kept as a separate method so callers can trigger only high-level checks if needed.
     */
    public void alertIfHighWater(Telemetry t) {
        if (t.getFloatHigh() != null && t.getFloatHigh()) {
            String msg = "ALERT: water level HIGH (floatHigh=true)";
            System.out.println(msg);
            mqttService.publish("alerts/waterlevel", msg);
        }
    }
}
