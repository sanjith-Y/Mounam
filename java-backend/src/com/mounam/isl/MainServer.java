package com.mounam.isl;

import com.mounam.isl.HandFeatureExtractor.Point3D;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.Executors;

/**
 * MOUNAM Java Backend Server for Image-to-ISL Recognition.
 * Runs cleanly on pure JDK HttpServer (no Python, Flask, FastAPI, or TensorFlow).
 */
public final class MainServer {
    private static final int PORT = 8090;

    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", PORT), 0);
        server.setExecutor(Executors.newFixedThreadPool(4));

        server.createContext("/api/v1/isl/health", exchange -> {
            if (handleCorsPreflight(exchange)) return;
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("status", "ok");
            body.put("engine", "MOUNAM Java ISL Recognition Backend");
            body.put("javaVersion", System.getProperty("java.version"));
            body.put("supportedClasses", ISLClassifier.SUPPORTED_CATALOG.size());
            sendJson(exchange, 200, body);
        });

        server.createContext("/api/v1/isl/supported-gestures", exchange -> {
            if (handleCorsPreflight(exchange)) return;
            List<Map<String, Object>> items = new ArrayList<>();
            for (ISLClassifier.GestureDefinition g : ISLClassifier.SUPPORTED_CATALOG) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", g.id);
                item.put("islGloss", g.islGloss);
                item.put("englishMeaning", g.englishMeaning);
                item.put("animationKey", g.animationKey);
                item.put("description", g.description);
                item.put("twoHanded", g.twoHanded);
                items.add(item);
            }
            sendJson(exchange, 200, Map.of("gestures", items));
        });

        server.createContext("/api/v1/isl/validate-image", exchange -> {
            if (handleCorsPreflight(exchange)) return;
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendJson(exchange, 405, Map.of("error", "Method not allowed"));
                return;
            }
            String reqStr = readBody(exchange);
            @SuppressWarnings("unchecked")
            Map<String, Object> req = (Map<String, Object>) SimpleJson.parse(reqStr);

            String fileName = String.valueOf(req.getOrDefault("fileName", "upload"));
            String headerBase64 = String.valueOf(req.getOrDefault("headerBase64", ""));
            double byteSize = req.get("byteSize") instanceof Number n ? n.doubleValue() : 0;

            boolean validFormat = false;
            String detectedMime = "unknown";

            try {
                if (!headerBase64.isEmpty()) {
                    byte[] header = Base64.getDecoder().decode(headerBase64);
                    if (header.length >= 3 && (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8) {
                        validFormat = true;
                        detectedMime = "image/jpeg";
                    } else if (header.length >= 4 && (header[0] & 0xFF) == 0x89 && header[1] == 'P'
                            && header[2] == 'N' && header[3] == 'G') {
                        validFormat = true;
                        detectedMime = "image/png";
                    }
                }
            } catch (IllegalArgumentException ignored) {
                validFormat = false;
            }

            if (!validFormat) {
                sendJson(exchange, 400, Map.of(
                    "valid", false,
                    "error", "Unsupported file format. Please upload a valid JPG, JPEG, or PNG image."
                ));
                return;
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("valid", true);
            res.put("fileName", fileName);
            res.put("mimeType", detectedMime);
            res.put("byteSize", Math.round(byteSize));
            sendJson(exchange, 200, res);
        });

        server.createContext("/api/v1/isl/classify", exchange -> {
            if (handleCorsPreflight(exchange)) return;
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendJson(exchange, 405, Map.of("error", "Method not allowed"));
                return;
            }
            try {
                String reqStr = readBody(exchange);
                @SuppressWarnings("unchecked")
                Map<String, Object> req = (Map<String, Object>) SimpleJson.parse(reqStr);

                List<List<Point3D>> hands = new ArrayList<>();
                Object handsObj = req.get("hands");
                if (handsObj instanceof List<?> handList) {
                    for (Object hObj : handList) {
                        if (hObj instanceof List<?> ptList) {
                            List<Point3D> pts = new ArrayList<>();
                            for (Object pObj : ptList) {
                                if (pObj instanceof Map<?, ?> pm) {
                                    double x = pm.get("x") instanceof Number n ? n.doubleValue() : 0.0;
                                    double y = pm.get("y") instanceof Number n ? n.doubleValue() : 0.0;
                                    double z = pm.get("z") instanceof Number n ? n.doubleValue() : 0.0;
                                    pts.add(new Point3D(x, y, z));
                                }
                            }
                            if (pts.size() >= 21) {
                                hands.add(pts);
                            }
                        }
                    }
                }

                List<String> handedness = new ArrayList<>();
                Object handLabels = req.get("handedness");
                if (handLabels instanceof List<?> labelList) {
                    for (Object l : labelList) {
                        handedness.add(String.valueOf(l));
                    }
                }

                Map<String, Object> result = ISLClassifier.classify(hands, handedness);
                sendJson(exchange, 200, result);
            } catch (Exception e) {
                sendJson(exchange, 400, Map.of(
                    "recognized", false,
                    "status", "ERROR",
                    "error", "Classification failed: " + e.getMessage()
                ));
            }
        });

        server.start();
        System.out.println("MOUNAM Java ISL Backend running on http://127.0.0.1:" + PORT);
    }

    private static boolean handleCorsPreflight(HttpExchange exchange) throws IOException {
        Headers headers = exchange.getResponseHeaders();
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type");
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return true;
        }
        return false;
    }

    private static String readBody(HttpExchange exchange) throws IOException {
        try (InputStream is = exchange.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static void sendJson(HttpExchange exchange, int status, Map<String, Object> payload) throws IOException {
        byte[] bytes = SimpleJson.stringify(payload).getBytes(StandardCharsets.UTF_8);
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
