import 'package:flutter/material.dart';

/// A clear, edge-lit control surface shared by the mobile app shell.
///
/// This deliberately avoids BackdropFilter blur: the surface keeps the content
/// beneath it legible and uses specular highlights, a fine rim, and a soft
/// shadow to suggest formed glass instead of a frosted pane.
class SmartCardGlassSurface extends StatelessWidget {
  const SmartCardGlassSurface({
    super.key,
    required this.child,
    this.padding = EdgeInsets.zero,
    this.borderRadius = 24,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final rim = isDark ? Colors.white.withValues(alpha: 0.30) : Colors.white.withValues(alpha: 0.88);
    final edge = isDark ? const Color(0xFF8DA8D7).withValues(alpha: 0.22) : const Color(0xFF6D88B8).withValues(alpha: 0.18);

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(color: edge),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.32 : 0.12),
            blurRadius: 22,
            offset: const Offset(0, 9),
          ),
          BoxShadow(
            color: rim.withValues(alpha: isDark ? 0.08 : 0.42),
            blurRadius: 1,
            spreadRadius: 0.5,
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: isDark
                  ? [
                      const Color(0xFF353945).withValues(alpha: 0.84),
                      const Color(0xFF20232B).withValues(alpha: 0.78),
                      const Color(0xFF15171D).withValues(alpha: 0.88),
                    ]
                  : [
                      Colors.white.withValues(alpha: 0.86),
                      const Color(0xFFF9FBFF).withValues(alpha: 0.68),
                      const Color(0xFFE7EEFC).withValues(alpha: 0.76),
                    ],
            ),
          ),
          child: Stack(
            children: [
              Positioned.fill(
                child: IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        center: const Alignment(-0.82, -1.12),
                        radius: 1.28,
                        colors: [
                          Colors.white.withValues(alpha: isDark ? 0.20 : 0.72),
                          Colors.white.withValues(alpha: isDark ? 0.04 : 0.10),
                          Colors.transparent,
                        ],
                        stops: const [0, 0.28, 1],
                      ),
                    ),
                  ),
                ),
              ),
              Padding(padding: padding, child: child),
            ],
          ),
        ),
      ),
    );
  }
}
