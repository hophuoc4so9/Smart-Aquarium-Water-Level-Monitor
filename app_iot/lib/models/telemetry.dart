/// Model cho dữ liệu telemetry từ backend
/// Hệ thống Smart Aquarium gồm:
/// - Temperature sensor (DS18B20)
/// - 2 Float switches (HIGH/LOW)
/// - Motor control (AUTO/MANUAL)
/// - KHÔNG có pH sensor

class AquariumTelemetry {
  final double? temperature;
  final bool? floatHigh;
  final bool? floatLow;
  final bool? motorRunning;
  final int? duty;
  final String? mode;
  final String? timestamp;

  AquariumTelemetry({
    this.temperature,
    this.floatHigh,
    this.floatLow,
    this.motorRunning,
    this.duty,
    this.mode,
    this.timestamp,
  });

  factory AquariumTelemetry.fromJson(Map<String, dynamic> json) {
    return AquariumTelemetry(
      temperature: json['temperature']?.toDouble(),
      floatHigh: json['floatHigh'],
      floatLow: json['floatLow'],
      motorRunning: json['motorRunning'],
      duty: json['duty'],
      mode: json['mode'],
      timestamp: json['timestamp'],
    );
  }

  // Tính toán mức nước dựa trên float switches
  int get waterLevelPercent {
    if (floatLow == false) return 15; // Dưới mức tối thiểu
    if (floatHigh == true) return 95; // Bể đầy
    return 60; // Mức bình thường
  }

  String get waterLevelStatus {
    if (floatLow == false) return "CRITICAL - Below minimum";
    if (floatHigh == true) return "HIGH - Tank full";
    return "NORMAL";
  }
}
