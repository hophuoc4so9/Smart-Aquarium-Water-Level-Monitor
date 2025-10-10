import 'package:flutter/material.dart';
import '../widgets/water_level_widget.dart';
import '../widgets/control_buttons.dart';
import '../widgets/alerts_panel.dart';
import '../models/alert.dart';
import 'package:intl/intl.dart'; 


class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  // Hàm lấy thời gian hiện tại dạng "HH:mm:ss"
  String _getCurrentTime() {
    return DateFormat('HH:mm:ss').format(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    final alerts = [
      Alert(message: "pH quá cao", time: _getCurrentTime()),
      Alert(message: "Nhiệt độ cao", time: _getCurrentTime()),
      Alert(message: "Mực nước thấp", time: _getCurrentTime()),
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            "Smart Aquarium — Dashboard",
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 16),

          // ✅ Mực nước full chiều ngang
          const WaterLevelWidget(level: 45),

          const SizedBox(height: 16),

          // ✅ Cảnh báo gần đây full chiều ngang
          AlertsPanel(alerts: alerts),

          const SizedBox(height: 24),

          // ✅ Các nút điều khiển ở cuối
          const ControlButtons(),
        ],
      ),
    );
  }
}
