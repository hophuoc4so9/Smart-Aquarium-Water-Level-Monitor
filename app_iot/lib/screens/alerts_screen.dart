import 'package:flutter/material.dart';
import '../widgets/alerts_panel.dart';
import '../models/alert.dart';
import '../models/telemetry.dart';
import '../services/api_service.dart';
import 'package:intl/intl.dart';
import 'dart:async';

class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  AquariumTelemetry? _telemetry;
  bool _isLoading = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _fetchData();
    _timer = Timer.periodic(const Duration(seconds: 2), (timer) {
      _fetchData();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _fetchData() async {
    try {
      final telemetry = await ApiService.fetchLatestTelemetry();
      setState(() {
        _telemetry = telemetry;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
    }
  }

  // Hàm lấy thời gian hiện tại dạng "HH:mm:ss"
  String _getCurrentTime() {
    return DateFormat('HH:mm:ss').format(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    // Generate alerts based on real telemetry data
    List<Alert> alerts = [];

    if (_telemetry != null) {
      // Temperature alerts
      if (_telemetry!.temperature != null) {
        if (_telemetry!.temperature! < 18) {
          alerts.add(
            Alert(
              message:
                  "⚠️ Nhiệt độ quá thấp: ${_telemetry!.temperature!.toStringAsFixed(1)}°C",
              time: _getCurrentTime(),
            ),
          );
        } else if (_telemetry!.temperature! > 30) {
          alerts.add(
            Alert(
              message:
                  "🔥 Nhiệt độ quá cao: ${_telemetry!.temperature!.toStringAsFixed(1)}°C",
              time: _getCurrentTime(),
            ),
          );
        }
      }

      // Water level alerts
      if (_telemetry!.floatLow == false && _telemetry!.floatHigh == false) {
        alerts.add(
          Alert(
            message: "🚨 Mực nước CỰC THẤP - Cần châm nước ngay!",
            time: _getCurrentTime(),
          ),
        );
      } else if (_telemetry!.floatLow == false) {
        alerts.add(
          Alert(
            message: "⚠️ Mực nước dưới mức tối thiểu",
            time: _getCurrentTime(),
          ),
        );
      } else if (_telemetry!.floatHigh == true &&
          _telemetry!.floatLow == true) {
        alerts.add(
          Alert(
            message: "💧 Bể đầy - Có thể tự động xả nước",
            time: _getCurrentTime(),
          ),
        );
      } else if (_telemetry!.floatHigh == true &&
          _telemetry!.floatLow == false) {
        alerts.add(
          Alert(
            message: "⚠️ Trạng thái BẤT THƯỜNG - Kiểm tra phao!",
            time: _getCurrentTime(),
          ),
        );
      }

      // Motor running alert
      if (_telemetry!.motorRunning == true) {
        alerts.add(
          Alert(message: "🔄 Motor đang hoạt động", time: _getCurrentTime()),
        );
      }

      // Mode alert
      if (_telemetry!.mode == 'MANUAL') {
        alerts.add(
          Alert(
            message: "✋ Đang ở chế độ MANUAL - Điều khiển thủ công",
            time: _getCurrentTime(),
          ),
        );
      }
    }

    // Add default message if no alerts
    if (alerts.isEmpty) {
      alerts.add(
        Alert(
          message: "✅ Hệ thống hoạt động bình thường",
          time: _getCurrentTime(),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text("Cảnh báo"),
        backgroundColor: Colors.blue,
        actions: [
          if (_isLoading)
            const Padding(
              padding: EdgeInsets.all(16.0),
              child: SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              ),
            ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: AlertsPanel(alerts: alerts),
      ),
    );
  }
}
