import 'package:flutter/material.dart';
import 'screens/dashboard_screen.dart';
import 'screens/chart_screen.dart';
import 'screens/alerts_screen.dart';

void main() {
  runApp(const SmartAquariumApp());
}

class SmartAquariumApp extends StatelessWidget {
  const SmartAquariumApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Smart Aquarium',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        primarySwatch: Colors.blue,
        scaffoldBackgroundColor: const Color(0xFFF7F9FC),
      ),
      home: const MainScreen(),
    );
  }
}

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  int _selectedIndex = 0;

  final List<Widget> _pages = const [
    DashboardScreen(),
    ChartScreen(),
    AlertsScreen(),
  ];

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(child: _pages[_selectedIndex]),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _selectedIndex,
        onTap: _onItemTapped,
        selectedItemColor: Colors.blue,
        unselectedItemColor: Colors.grey,
        backgroundColor: Colors.white,
        type: BottomNavigationBarType.fixed,
        items: const [
          BottomNavigationBarItem(
              icon: Icon(Icons.dashboard_rounded), label: "Trang chủ"),
          BottomNavigationBarItem(
              icon: Icon(Icons.show_chart_rounded), label: "Biểu đồ"),
          BottomNavigationBarItem(
              icon: Icon(Icons.warning_amber_rounded), label: "Cảnh báo"),
        ],
      ),
    );
  }
}
