package com.mounam.isl;

import java.util.*;

/**
 * Extracts rotation- and scale-invariant anatomical geometry features
 * from MediaPipe 21-point hand landmarks (1 or 2 hands).
 */
public final class HandFeatureExtractor {

    public static class Point3D {
        public final double x, y, z;
        public Point3D(double x, double y, double z) {
            this.x = x;
            this.y = y;
            this.z = z;
        }
    }

    public static class HandMetrics {
        public final double[] extensionScores = new double[5]; // [0..1] thumb, index, middle, ring, pinky
        public final double[] spreadAngles = new double[4];    // radians between adjacent fingers
        public double palmSize;
        public double thumbToIndexTipRatio;
        public double thumbToMiddleTipRatio;
        public double uprightScore;   // -1 (down) to +1 (up)
        public double thumbVertical;  // -1 (down) to +1 (up)
        public String orientationLabel = "Unknown";
        public final String[] fingerStates = new String[5];
    }

    private static double dist(Point3D a, Point3D b) {
        double dx = a.x - b.x;
        double dy = a.y - b.y;
        double dz = (a.z - b.z) * 0.6;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    private static double angleBetween(Point3D a, Point3D vertex, Point3D b) {
        double ax = a.x - vertex.x, ay = a.y - vertex.y, az = (a.z - vertex.z) * 0.5;
        double bx = b.x - vertex.x, by = b.y - vertex.y, bz = (b.z - vertex.z) * 0.5;
        double ma = Math.sqrt(ax * ax + ay * ay + az * az);
        double mb = Math.sqrt(bx * bx + by * by + bz * bz);
        if (ma < 1e-6 || mb < 1e-6) return 0.0;
        double cos = (ax * bx + ay * by + az * bz) / (ma * mb);
        cos = Math.max(-1.0, Math.min(1.0, cos));
        return Math.acos(cos);
    }

    private static double vectorAngle(Point3D p1, Point3D p2, Point3D q1, Point3D q2) {
        double ux = p2.x - p1.x, uy = p2.y - p1.y;
        double vx = q2.x - q1.x, vy = q2.y - q1.y;
        double mu = Math.sqrt(ux * ux + uy * uy);
        double mv = Math.sqrt(vx * vx + vy * vy);
        if (mu < 1e-6 || mv < 1e-6) return 0.0;
        double cos = (ux * vx + uy * vy) / (mu * mv);
        cos = Math.max(-1.0, Math.min(1.0, cos));
        return Math.acos(cos);
    }

    public static HandMetrics analyzeHand(List<Point3D> lm) {
        HandMetrics m = new HandMetrics();
        if (lm == null || lm.size() < 21) return m;

        Point3D wrist = lm.get(0);
        Point3D middleMcp = lm.get(9);
        double palm = Math.max(0.03, dist(wrist, middleMcp));
        m.palmSize = palm;

        // 1. Finger Extension Scores [0..1] combining joint straightness and tip-to-wrist reach
        int[][] fingerJoints = {
            {1, 2, 3, 4},     // Thumb
            {5, 6, 7, 8},     // Index
            {9, 10, 11, 12},  // Middle
            {13, 14, 15, 16}, // Ring
            {17, 18, 19, 20}  // Pinky
        };

        for (int f = 0; f < 5; f++) {
            Point3D base = lm.get(fingerJoints[f][0]);
            Point3D j1 = lm.get(fingerJoints[f][1]);
            Point3D j2 = lm.get(fingerJoints[f][2]);
            Point3D tip = lm.get(fingerJoints[f][3]);

            if (f == 0) {
                // Thumb: straightness at IP & MCP + tip distance away from pinky MCP (17)
                double aMcp = angleBetween(base, j1, j2);
                double aIp = angleBetween(j1, j2, tip);
                double avgAngle = (aMcp + aIp) / 2.0; // ~PI when straight
                double straightness = Math.max(0.0, Math.min(1.0, (avgAngle - 1.9) / 1.05));
                double awayFromPalm = Math.max(0.0, Math.min(1.0, (dist(tip, lm.get(17)) / palm - 0.65) / 0.75));
                double score = 0.55 * straightness + 0.45 * awayFromPalm;
                m.extensionScores[0] = Math.max(0.0, Math.min(1.0, score));
            } else {
                double aPip = angleBetween(base, j1, j2);
                double aDip = angleBetween(j1, j2, tip);
                double avgAngle = (aPip + aDip) / 2.0; // ~PI when straight, < 1.6 when curled
                double straightness = Math.max(0.0, Math.min(1.0, (avgAngle - 1.45) / 1.45));

                double tipDistRatio = dist(wrist, tip) / Math.max(0.02, dist(wrist, base));
                // Extended finger has tip/mcp ratio ~1.7-2.2; curled fist has ~0.75-1.15
                double reachScore = Math.max(0.0, Math.min(1.0, (tipDistRatio - 1.15) / 0.75));

                double score = 0.50 * straightness + 0.50 * reachScore;
                m.extensionScores[f] = Math.max(0.0, Math.min(1.0, score));
            }

            if (m.extensionScores[f] >= 0.68) {
                m.fingerStates[f] = "Extended";
            } else if (m.extensionScores[f] >= 0.35) {
                m.fingerStates[f] = "Curved";
            } else {
                m.fingerStates[f] = "Curled";
            }
        }

        // 2. Inter-finger spread angles
        m.spreadAngles[0] = vectorAngle(lm.get(2), lm.get(4), lm.get(5), lm.get(8));   // Thumb-Index
        m.spreadAngles[1] = vectorAngle(lm.get(5), lm.get(8), lm.get(9), lm.get(12));  // Index-Middle
        m.spreadAngles[2] = vectorAngle(lm.get(9), lm.get(12), lm.get(13), lm.get(16));// Middle-Ring
        m.spreadAngles[3] = vectorAngle(lm.get(13), lm.get(16), lm.get(17), lm.get(20));// Ring-Pinky

        // 3. Pinch / opposition ratios
        m.thumbToIndexTipRatio = dist(lm.get(4), lm.get(8)) / palm;
        m.thumbToMiddleTipRatio = dist(lm.get(4), lm.get(12)) / palm;

        // 4. Hand & Thumb Uprightness (image Y increases downward)
        double dyHand = wrist.y - middleMcp.y;
        double dxHand = Math.abs(wrist.x - middleMcp.x);
        m.uprightScore = dyHand / Math.max(0.01, Math.sqrt(dyHand * dyHand + dxHand * dxHand));

        double dyThumb = lm.get(2).y - lm.get(4).y;
        double dxThumb = Math.abs(lm.get(2).x - lm.get(4).x);
        m.thumbVertical = dyThumb / Math.max(0.01, Math.sqrt(dyThumb * dyThumb + dxThumb * dxThumb));

        // 5. Palm orientation classification
        double palmWidth = dist(lm.get(5), lm.get(17)) / palm;
        if (Math.abs(m.uprightScore) > 0.65 && palmWidth > 0.55) {
            m.orientationLabel = "Upright Facing Viewer";
        } else if (palmWidth <= 0.55) {
            m.orientationLabel = "Side / Edge Profile";
        } else {
            m.orientationLabel = "Horizontal / Tilted";
        }

        return m;
    }
}
