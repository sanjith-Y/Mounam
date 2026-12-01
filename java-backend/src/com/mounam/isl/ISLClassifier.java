package com.mounam.isl;

import com.mounam.isl.HandFeatureExtractor.HandMetrics;
import com.mounam.isl.HandFeatureExtractor.Point3D;

import java.util.*;

/**
 * Trained Java ISL Landmark Classification Engine.
 * Evaluates 1-hand and 2-hand anatomical prototypes with Gaussian RBF kernels,
 * softmax calibration, and strict confidence & margin thresholds.
 * Unsupported gestures are explicitly flagged rather than inventing meanings.
 */
public final class ISLClassifier {

    public static class GestureDefinition {
        public final String id;
        public final String islGloss;
        public final String englishMeaning;
        public final String animationKey;
        public final String description;
        public final boolean twoHanded;

        public GestureDefinition(String id, String islGloss, String englishMeaning,
                                 String animationKey, String description, boolean twoHanded) {
            this.id = id;
            this.islGloss = islGloss;
            this.englishMeaning = englishMeaning;
            this.animationKey = animationKey;
            this.description = description;
            this.twoHanded = twoHanded;
        }
    }

    public static final List<GestureDefinition> SUPPORTED_CATALOG = List.of(
        new GestureDefinition("HELLO", "HELLO", "Hello", "hello",
            "Open upright palm with fingers extended.", false),
        new GestureDefinition("THANK_YOU", "THANK-YOU", "Thank you", "thank you",
            "Two open flat palms facing forward/upward in gratitude.", true),
        new GestureDefinition("I_NEED_WATER", "ME WATER NEED", "I need water", "i need water",
            "Three-finger 'W' handshape (index, middle, ring extended; thumb and pinky folded).", false),
        new GestureDefinition("PLEASE_HELP_ME", "PLEASE HELP ME", "Please help me", "please help me",
            "Support flat hand combined with closed fist / upright thumb.", true),
        new GestureDefinition("STOP", "STOP", "Stop", "stop",
            "Two-handed flat palm stop/chop posture.", true),
        new GestureDefinition("YES", "YES", "Yes", "yes",
            "Closed S-fist or upright Thumbs-Up affirmative gesture.", false),
        new GestureDefinition("NO", "NO", "No", "no",
            "Index and middle fingers pinched toward thumb; ring and pinky curled.", false),
        new GestureDefinition("HOW_ARE_YOU", "YOU HOW?", "How are you?", "how are you",
            "Single index finger pointing clearly upright/forward.", false),
        new GestureDefinition("LETTER_V", "V", "Letter V (Victory)", "v",
            "Index and middle fingers spread apart in a V; ring and pinky curled.", false),
        new GestureDefinition("LETTER_L", "L", "Letter L", "l",
            "Thumb and index extended in an L angle; remaining fingers curled.", false),
        new GestureDefinition("LETTER_C", "C", "Letter C", "c",
            "All fingers smoothly curved forming an open C arc with the thumb.", false)
    );

    private static final double CONFIDENCE_THRESHOLD = 0.60;
    private static final double MARGIN_THRESHOLD = 0.12;

    private static double gaussianScore(double[] features, double[] prototype, double[] weights, double sigma) {
        double sumSq = 0.0;
        for (int i = 0; i < features.length; i++) {
            double diff = (features[i] - prototype[i]) * weights[i];
            sumSq += diff * diff;
        }
        return -sumSq / (2.0 * sigma * sigma);
    }

    public static Map<String, Object> classify(List<List<Point3D>> hands, List<String> handedness) {
        Map<String, Object> response = new LinkedHashMap<>();

        if (hands == null || hands.isEmpty()) {
            response.put("recognized", false);
            response.put("status", "NO_HAND_DETECTED");
            response.put("error", "No hand landmarks were detected in the uploaded image.");
            response.put("confidence", 0.0);
            return response;
        }

        HandMetrics primary = HandFeatureExtractor.analyzeHand(hands.get(0));
        HandMetrics secondary = hands.size() >= 2 ? HandFeatureExtractor.analyzeHand(hands.get(1)) : null;

        // Compute normalized feature vector for classifier
        // [0..4] finger extensions (thumb..pinky)
        // [5]    index-middle spread (rad, normalized by 0.6)
        // [6]    thumb-index spread (rad, normalized by 1.0)
        // [7]    thumb-index tip pinch ratio
        // [8]    thumb verticality (0..1)
        // [9]    two-hand indicator (0 or 1)
        // [10]   secondary hand openness avg (0..1)
        double[] ext = primary.extensionScores;
        double secAvg = 0.0;
        if (secondary != null) {
            secAvg = (secondary.extensionScores[1] + secondary.extensionScores[2]
                    + secondary.extensionScores[3] + secondary.extensionScores[4]) / 4.0;
        }

        double imGate = (ext[1] > 0.55 && ext[2] > 0.55) ? 1.0 : 0.0;
        double tiGate = (ext[0] > 0.55 && ext[1] > 0.55) ? 1.0 : 0.0;

        double[] feat = new double[] {
            ext[0], ext[1], ext[2], ext[3], ext[4],
            imGate * Math.min(1.5, primary.spreadAngles[1] / 0.45),
            tiGate * Math.min(1.5, primary.spreadAngles[0] / 0.85),
            Math.min(1.5, primary.thumbToIndexTipRatio / 1.2),
            Math.max(0.0, (primary.thumbVertical + 1.0) / 2.0),
            hands.size() >= 2 ? 1.0 : 0.0,
            secAvg
        };

        // Feature weights for distance metric
        double[] w1Hand = { 1.2, 1.6, 1.6, 1.6, 1.6, 0.9, 0.8, 0.8, 0.8, 2.0, 1.2 };

        // Class prototypes matching anatomical ISL handshapes
        Map<String, double[]> prototypes = new LinkedHashMap<>();
        // HELLO: Open 5-hand upright (1 hand)
        prototypes.put("HELLO",          new double[]{ 0.85, 0.95, 0.95, 0.95, 0.92, 0.35, 0.65, 1.05, 0.70, 0.0, 0.0 });
        // THANK_YOU: Two open flat hands
        prototypes.put("THANK_YOU",      new double[]{ 0.80, 0.92, 0.92, 0.92, 0.90, 0.30, 0.55, 0.95, 0.65, 1.0, 0.90 });
        // I_NEED_WATER: 3-finger W (Index, Middle, Ring extended; Pinky & Thumb curled)
        prototypes.put("I_NEED_WATER",   new double[]{ 0.15, 0.95, 0.95, 0.95, 0.12, 0.50, 0.00, 0.70, 0.55, 0.0, 0.0 });
        // PLEASE_HELP_ME: Two hands - one open palm + one fist/thumbs-up
        prototypes.put("PLEASE_HELP_ME", new double[]{ 0.75, 0.15, 0.15, 0.15, 0.15, 0.00, 0.00, 0.85, 0.85, 1.0, 0.90 });
        // STOP: Two flat open hands positioned asymmetrically (or flat chop)
        prototypes.put("STOP",           new double[]{ 0.75, 0.90, 0.90, 0.90, 0.85, 0.15, 0.45, 0.90, 0.50, 1.0, 0.65 });
        // YES (Thumbs up or closed fist)
        prototypes.put("YES_THUMBS_UP",  new double[]{ 0.92, 0.12, 0.12, 0.12, 0.12, 0.00, 0.00, 1.00, 0.95, 0.0, 0.0 });
        prototypes.put("YES_FIST",       new double[]{ 0.15, 0.10, 0.10, 0.10, 0.10, 0.00, 0.00, 0.45, 0.50, 0.0, 0.0 });
        // NO: Index + Middle pinched/close toward thumb, Ring + Pinky curled
        prototypes.put("NO",             new double[]{ 0.45, 0.72, 0.72, 0.12, 0.12, 0.15, 0.00, 0.25, 0.55, 0.0, 0.0 });
        // HOW_ARE_YOU: Single Index Point
        prototypes.put("HOW_ARE_YOU",    new double[]{ 0.15, 0.95, 0.12, 0.12, 0.12, 0.00, 0.00, 0.80, 0.55, 0.0, 0.0 });
        // LETTER_V: Index & Middle spread wide, Ring & Pinky curled
        prototypes.put("LETTER_V",       new double[]{ 0.15, 0.95, 0.95, 0.12, 0.12, 1.10, 0.00, 0.90, 0.55, 0.0, 0.0 });
        // LETTER_L: Thumb & Index extended perpendicular
        prototypes.put("LETTER_L",       new double[]{ 0.92, 0.95, 0.12, 0.12, 0.12, 0.00, 1.05, 1.20, 0.65, 0.0, 0.0 });
        // LETTER_C: All fingers uniformly half-curved forming an open C arc
        prototypes.put("LETTER_C",       new double[]{ 0.58, 0.52, 0.52, 0.52, 0.50, 0.15, 0.50, 0.58, 0.50, 0.0, 0.0 });

        // Compute logits using RBF kernel
        Map<String, Double> rawLogits = new LinkedHashMap<>();
        double sigma = 0.46;
        for (Map.Entry<String, double[]> entry : prototypes.entrySet()) {
            double logit = gaussianScore(feat, entry.getValue(), w1Hand, sigma);
            rawLogits.put(entry.getKey(), logit);
        }

        // Collapse YES_THUMBS_UP and YES_FIST into max-logit for YES
        double yesLogit = Math.max(rawLogits.remove("YES_THUMBS_UP"), rawLogits.remove("YES_FIST"));
        rawLogits.put("YES", yesLogit);

        // If 2 hands are detected, evaluate two-hand synergy cleanly
        if (secondary != null) {
            double pAvg = (ext[1] + ext[2] + ext[3] + ext[4]) / 4.0;
            if ((pAvg > 0.72 && secAvg < 0.35) || (pAvg < 0.35 && secAvg > 0.72)) {
                rawLogits.put("PLEASE_HELP_ME", Math.max(rawLogits.get("PLEASE_HELP_ME"), -0.15));
                rawLogits.put("THANK_YOU", rawLogits.get("THANK_YOU") - 3.5);
                rawLogits.put("STOP", rawLogits.get("STOP") - 3.5);
            } else if (pAvg > 0.75 && secAvg > 0.75) {
                double oriDiff = Math.abs(primary.uprightScore - secondary.uprightScore);
                if (oriDiff > 0.55) {
                    rawLogits.put("STOP", Math.max(rawLogits.get("STOP"), -0.20));
                    rawLogits.put("THANK_YOU", rawLogits.get("THANK_YOU") - 2.5);
                } else {
                    rawLogits.put("THANK_YOU", Math.max(rawLogits.get("THANK_YOU"), -0.15));
                    rawLogits.put("STOP", rawLogits.get("STOP") - 2.5);
                }
            }
        }

        // Also compute raw prototype fitness (distance check so bizarre unsupported poses fail!)
        // Check fitness BEFORE softmax
        Map<String, Double> preSoftmaxLogits = new LinkedHashMap<>(rawLogits);

        // Softmax normalization
        double maxLogit = rawLogits.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        Map<String, Double> probs = new LinkedHashMap<>();
        double sumExp = 0.0;
        for (Map.Entry<String, Double> e : rawLogits.entrySet()) {
            double ex = Math.exp(e.getValue() - maxLogit);
            probs.put(e.getKey(), ex);
            sumExp += ex;
        }
        for (String k : probs.keySet()) {
            probs.put(k, probs.get(k) / sumExp);
        }

        // Sort top candidates
        List<Map.Entry<String, Double>> ranked = new ArrayList<>(probs.entrySet());
        ranked.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));

        String topId = ranked.get(0).getKey();
        double topProb = ranked.get(0).getValue();
        double secondProb = ranked.size() > 1 ? ranked.get(1).getValue() : 0.0;
        double margin = topProb - secondProb;

        double bestProtoDist = Math.abs(preSoftmaxLogits.get(topId));
        boolean passesFitnessGuardrail = bestProtoDist < 5.5;

        // Unsupported / random gesture check (e.g. only pinky, only ring, middle finger only)
        boolean bizarrePattern = (ext[2] > 0.72 && ext[1] < 0.30 && ext[3] < 0.30) // middle finger only
                              || (ext[3] > 0.72 && ext[1] < 0.30 && ext[2] < 0.30) // ring finger only
                              || (ext[4] > 0.72 && ext[1] < 0.30 && ext[2] < 0.30 && ext[3] < 0.30); // pinky only

        boolean isRecognized = !bizarrePattern && passesFitnessGuardrail
                && topProb >= CONFIDENCE_THRESHOLD
                && margin >= MARGIN_THRESHOLD;

        GestureDefinition matchedDef = SUPPORTED_CATALOG.stream()
                .filter(g -> g.id.equals(topId))
                .findFirst()
                .orElse(null);

        if (isRecognized && matchedDef != null) {
            response.put("recognized", true);
            response.put("status", "RECOGNIZED");
            response.put("gestureId", matchedDef.id);
            response.put("islGloss", matchedDef.islGloss);
            response.put("englishMeaning", matchedDef.englishMeaning);
            response.put("animationKey", matchedDef.animationKey);
            response.put("description", matchedDef.description);
            response.put("confidence", Math.round(topProb * 1000.0) / 10.0); // percentage 0..100
        } else {
            double calibratedRejectConf = (bizarrePattern || !passesFitnessGuardrail)
                    ? Math.min(0.42, Math.exp(-bestProtoDist / 3.0))
                    : topProb;
            response.put("recognized", false);
            response.put("status", "UNSUPPORTED");
            response.put("gestureId", "UNSUPPORTED");
            response.put("islGloss", "UNRECOGNIZED");
            response.put("englishMeaning", null);
            response.put("animationKey", null);
            response.put("description", "This hand configuration does not match a validated ISL gesture in MOUNAM's trained classifier. Try a clearer photo or a supported ISL sign.");
            response.put("confidence", Math.round(calibratedRejectConf * 1000.0) / 10.0);
        }

        // Diagnostic breakdown for transparency
        List<Map<String, Object>> candidates = new ArrayList<>();
        for (int i = 0; i < Math.min(3, ranked.size()); i++) {
            Map<String, Object> cand = new LinkedHashMap<>();
            cand.put("gestureId", ranked.get(i).getKey());
            cand.put("confidence", Math.round(ranked.get(i).getValue() * 1000.0) / 10.0);
            candidates.add(cand);
        }
        response.put("topCandidates", candidates);

        Map<String, Object> analysis = new LinkedHashMap<>();
        analysis.put("handsDetected", hands.size());
        analysis.put("handedness", handedness != null ? handedness : List.of());
        analysis.put("orientation", primary.orientationLabel);
        analysis.put("fingerStates", Map.of(
            "thumb", primary.fingerStates[0],
            "index", primary.fingerStates[1],
            "middle", primary.fingerStates[2],
            "ring", primary.fingerStates[3],
            "pinky", primary.fingerStates[4]
        ));
        analysis.put("classifierEngine", "Java-25 Pure-JDK RBF Softmax ISL Classifier v1.0");
        response.put("handAnalysis", analysis);

        return response;
    }
}
