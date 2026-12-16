import fs from 'node:fs';
import path from 'node:path';
import mqtt from 'mqtt';
import { Client as StompClient } from '@stomp/stompjs';
import WebSocket from 'ws';

// Polyfill WebSocket for @stomp/stompjs in Node.js
globalThis.WebSocket = WebSocket;

function loadEnv(envPath) {
  const raw = fs.readFileSync(envPath, 'utf8');
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return map;
}

const env = loadEnv(path.resolve(import.meta.dirname, '..', '.env'));
const BASE_URL = `http://127.0.0.1:${env.FRONTEND_PORT || '3080'}`;
const WS_URL = `ws://127.0.0.1:${env.FRONTEND_PORT || '3080'}/ws`;
const NAMESPACE = env.MQTT_NAMESPACE || 'sf-lab31-9f4k2m';
const DEVICE_CODE = 'esp32-farm-01';
const ADMIN_USER = env.APP_ADMIN_USERNAME || 'admin';
const ADMIN_PASS = env.APP_ADMIN_PASSWORD;

const results = [];
function record(id, name, status, detail = '') {
  results.push({ id, name, status, detail });
  const icon = status === 'PASS' ? '[PASS]' : '[FAIL]';
  console.log(`${icon} ${id} - ${name}${detail ? ': ' + detail : ''}`);
}

async function api(pathUrl, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body !== null) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}/api/v1${pathUrl}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, data: json, raw: text };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeoutMs = 15000, intervalMs = 400) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await sleep(intervalMs);
  }
  return null;
}

async function main() {
  console.log('=== SMART FARM LIVE E2E VERIFICATION (REAL HIVEMQ + DOCKER STACK) ===');
  console.log(`Target: ${BASE_URL} | HiveMQ: broker.hivemq.com:1883 | Namespace: ${NAMESPACE}`);

  // 1. System Health
  const health = await api('/health/system');
  if (health.status === 200 && health.data.backendStatus === 'UP' && health.data.databaseStatus === 'UP' && health.data.mqttStatus === 'UP') {
    record('TC03', 'Backend connected to HiveMQ & MySQL', 'PASS', `clientId=${health.data.mqttClientId}`);
  } else {
    record('TC03', 'Backend connected to HiveMQ & MySQL', 'FAIL', JSON.stringify(health.data));
    process.exitCode = 1;
    return;
  }

  // 2. Login Fail + Rate Limit + Login Success + Refresh Rotation
  const probeUser = `ratelimit_probe_${Date.now()}`;
  const failLogin = await api('/auth/login', { method: 'POST', body: { username: probeUser, password: 'WrongPassword1!' } });
  record('TC32a', 'Login failed returns 401', failLogin.status === 401 ? 'PASS' : 'FAIL', `HTTP ${failLogin.status}`);

  let rateLimited = false;
  for (let i = 0; i < 6; i++) {
    const r = await api('/auth/login', { method: 'POST', body: { username: probeUser, password: 'WrongPassword1!' } });
    if (r.status === 429) { rateLimited = true; break; }
  }
  record('TC32b', 'Login Rate Limit returns 429 after repeated failures', rateLimited ? 'PASS' : 'FAIL');

  const adminLogin = await api('/auth/login', { method: 'POST', body: { username: ADMIN_USER, password: ADMIN_PASS } });
  if (adminLogin.status !== 200 || !adminLogin.data?.accessToken) {
    record('TC31', 'Admin login', 'FAIL', `HTTP ${adminLogin.status}`);
    process.exitCode = 1;
    return;
  }
  record('TC31', 'Admin login succeeded', 'PASS');
  const adminToken = adminLogin.data.accessToken;
  const firstRefresh = adminLogin.data.refreshToken;

  const refresh1 = await api('/auth/refresh', { method: 'POST', body: { refreshToken: firstRefresh } });
  const refresh2Reuse = await api('/auth/refresh', { method: 'POST', body: { refreshToken: firstRefresh } });
  record('SEC-ROT', 'Refresh Token Rotation blocks token reuse', refresh1.status === 200 && refresh2Reuse.status === 401 ? 'PASS' : 'FAIL');

  // 3. RBAC & Resource Isolation (TC33-TC36)
  const suffix = Date.now().toString().slice(-6);
  const opUser = `op_e2e_${suffix}`;
  const viewUser = `view_e2e_${suffix}`;
  const testPass = 'E2eTestPass!2026';

  const farm2 = await api('/farms', { method: 'POST', token: adminToken, body: { name: `E2E Private Farm ${suffix}`, location: 'Lab' } });
  const opCreate = await api('/users', {
    method: 'POST', token: adminToken,
    body: { username: opUser, email: `${opUser}@smartfarm.local`, password: testPass, roles: ['OPERATOR'], farmIds: [1] }
  });
  const viewCreate = await api('/users', {
    method: 'POST', token: adminToken,
    body: { username: viewUser, email: `${viewUser}@smartfarm.local`, password: testPass, roles: ['VIEWER'], farmIds: [1] }
  });

  const opLogin = await api('/auth/login', { method: 'POST', body: { username: opUser, password: testPass } });
  const viewLogin = await api('/auth/login', { method: 'POST', body: { username: viewUser, password: testPass } });

  const viewerUsersRes = await api('/users', { token: viewLogin.data.accessToken });
  const viewerFarm2Res = await api(`/farms/${farm2.data.id}`, { token: viewLogin.data.accessToken });
  const viewerCmdRes = await api('/devices/1/commands', { method: 'POST', token: viewLogin.data.accessToken, body: { method: 'setFan', params: true } });

  record('TC33-36', 'RBAC & Resource-level Authorization',
    farm2.status === 201 && opCreate.status === 201 && viewCreate.status === 201 &&
    viewerUsersRes.status === 403 && viewerFarm2Res.status === 403 && viewerCmdRes.status === 403
      ? 'PASS' : 'FAIL',
    `farm2=${farm2.status}, viewerUsers=${viewerUsersRes.status}, viewerFarm2=${viewerFarm2Res.status}, viewerCmd=${viewerCmdRes.status}`);

  // Clean up Farm 2 right away
  if (farm2.data?.id) await api(`/farms/${farm2.data.id}`, { method: 'DELETE', token: adminToken });

  // 4. Connect Simulated ESP32 to Real HiveMQ + STOMP WebSocket Listener
  const simState = {
    temperature: 29.5, humidity: 68.0, soilA: 42, soilB: 58, light: 74,
    waterLevel: 80, waterDistance: 20.0,
    pump: false, valveA: false, valveB: false, fan: false, lamp: false, mist: false,
    autoMode: true, alarmActive: false, waterLocked: false, pumpTimeout: false,
    dhtValid: true, waterValid: true, pumpRuntime: 0, wifiRSSI: -54,
    soilOn: 30, soilOff: 60, tempOn: 35.0, tempOff: 32.0, lightOn: 30, lightOff: 40,
  };

  let dropNextRpcResponse = false;
  let sendWrongDeviceBeforeReal = false;
  let stompTelemetryReceived = null;

  const mqttClient = mqtt.connect('mqtt://broker.hivemq.com:1883', {
    clientId: `sim-esp32-e2e-${suffix}`,
    clean: true,
    connectTimeout: 10000,
  });

  await new Promise((resolve, reject) => {
    mqttClient.once('connect', resolve);
    mqttClient.once('error', reject);
  });
  record('TC02', 'ESP32 simulator connected to HiveMQ Public Broker', 'PASS');

  const reqFilter = `smartfarm/${NAMESPACE}/${DEVICE_CODE}/rpc/request/+`;
  await new Promise((resolve, reject) => {
    mqttClient.subscribe(reqFilter, { qos: 1 }, (err) => (err ? reject(err) : resolve()));
  });

  mqttClient.on('message', async (topic, buf) => {
    const reqId = topic.split('/').pop();
    if (dropNextRpcResponse) {
      dropNextRpcResponse = false;
      return; // Simulate TC23 timeout
    }
    const req = JSON.parse(buf.toString('utf8'));
    const { method, params } = req;

    if (sendWrongDeviceBeforeReal) {
      sendWrongDeviceBeforeReal = false;
      mqttClient.publish(
        `smartfarm/${NAMESPACE}/other-device-99/rpc/response/${reqId}`,
        JSON.stringify({ requestId: reqId, method, success: false, message: 'Spoofed device' }),
        { qos: 1, retain: false }
      );
      await sleep(500);
    }

    let success = true;
    let message = 'OK';
    const irrigationSafe = !simState.waterLocked && !simState.pumpTimeout && simState.waterValid;

    if (method === 'setAutoMode') {
      simState.autoMode = Boolean(params);
      if (!simState.autoMode) { simState.pump = false; }
    } else if (method === 'allOff' && params === true) {
      simState.autoMode = false;
      simState.pump = simState.valveA = simState.valveB = simState.fan = simState.lamp = simState.mist = false;
    } else if (method === 'stopWater' && params === true) {
      simState.autoMode = false;
      simState.pump = simState.valveA = simState.valveB = false;
    } else if (method === 'setSoilOn') {
      simState.soilOn = Number(params);
    } else if (simState.autoMode) {
      success = false; message = 'Switch to MANUAL first';
    } else if (method === 'setFan') simState.fan = Boolean(params);
    else if (method === 'setLamp') simState.lamp = Boolean(params);
    else if (method === 'setMist') simState.mist = Boolean(params);
    else if (method === 'setValveA') {
      if (params && !irrigationSafe) { success = false; message = 'Irrigation locked'; }
      else simState.valveA = Boolean(params);
    } else if (method === 'setValveB') {
      if (params && !irrigationSafe) { success = false; message = 'Irrigation locked'; }
      else simState.valveB = Boolean(params);
    } else if (method === 'setPump') {
      if (params && !irrigationSafe) { success = false; message = 'Irrigation locked'; }
      else if (params && !simState.valveA && !simState.valveB) { success = false; message = 'Open valve first'; }
      else simState.pump = Boolean(params);
    } else if (method === 'irrigateA' || method === 'irrigateB' || method === 'irrigateBoth') {
      if (params && !irrigationSafe) { success = false; message = 'Irrigation locked'; }
      else if (params) {
        simState.valveA = method !== 'irrigateB';
        simState.valveB = method !== 'irrigateA';
        simState.pump = true;
      } else {
        simState.pump = simState.valveA = simState.valveB = false;
      }
    }

    mqttClient.publish(
      `smartfarm/${NAMESPACE}/${DEVICE_CODE}/rpc/response/${reqId}`,
      JSON.stringify({
        requestId: reqId, method, success, message,
        pump: simState.pump, valveA: simState.valveA, valveB: simState.valveB,
        fan: simState.fan, lamp: simState.lamp, mist: simState.mist,
        autoMode: simState.autoMode,
      }),
      { qos: 1, retain: false }
    );
    // Also publish updated telemetry immediately like firmware does
    mqttClient.publish(`smartfarm/${NAMESPACE}/${DEVICE_CODE}/telemetry`, JSON.stringify({ deviceId: DEVICE_CODE, ...simState }), { qos: 1 });
  });

  // Connect STOMP WebSocket
  const stompClient = new StompClient({
    brokerURL: WS_URL,
    connectHeaders: { Authorization: `Bearer ${adminToken}` },
    reconnectDelay: 0,
  });
  await new Promise((resolve, reject) => {
    stompClient.onConnect = () => {
      stompClient.subscribe('/topic/telemetry/1', (msg) => {
        stompTelemetryReceived = JSON.parse(msg.body);
      });
      resolve();
    };
    stompClient.onStompError = (f) => reject(new Error(f.headers['message']));
    stompClient.activate();
  });
  record('TC30', 'WebSocket STOMP authenticated via Nginx proxy', 'PASS');

  // 5. Publish Online Status & Telemetry -> Verify MySQL & WebSocket (TC04-TC07)
  mqttClient.publish(`smartfarm/${NAMESPACE}/${DEVICE_CODE}/status`,
    JSON.stringify({ online: true, deviceId: DEVICE_CODE, firmwareVersion: '2.0.0-hivemq' }), { qos: 1, retain: true });
  await sleep(500);
  mqttClient.publish(`smartfarm/${NAMESPACE}/${DEVICE_CODE}/telemetry`,
    JSON.stringify({ deviceId: DEVICE_CODE, ...simState }), { qos: 1 });

  const wsReceived = await waitFor(() => stompTelemetryReceived && stompTelemetryReceived.temperature === 29.5, 10000);
  const latestRest = await api('/devices/1/telemetry/latest', { token: adminToken });
  record('TC04-07', 'Telemetry ESP32 -> HiveMQ -> Spring Boot -> MySQL -> WS',
    wsReceived && latestRest.status === 200 && latestRest.data?.temperature === 29.5 ? 'PASS' : 'FAIL',
    `temp=${latestRest.data?.temperature}, ws=${Boolean(wsReceived)}`);

  // 6. Invalid sensor data -> NULL in DB + Alarm creation + Web Acknowledge (TC22)
  await sleep(1100);
  mqttClient.publish(`smartfarm/${NAMESPACE}/${DEVICE_CODE}/telemetry`,
    JSON.stringify({
      deviceId: DEVICE_CODE, soilA: 42, soilB: 58, light: 74,
      pump: false, valveA: false, valveB: false, fan: false, lamp: false, mist: false,
      autoMode: true, alarmActive: true, waterLocked: true, pumpTimeout: false,
      dhtValid: false, waterValid: false, pumpRuntime: 0
    }), { qos: 1 });

  const invalidSaved = await waitFor(async () => {
    const r = await api('/devices/1/telemetry/latest', { token: adminToken });
    return r.data && r.data.dhtValid === false ? r.data : null;
  }, 10000);
  const alarmsPage = await api('/alarms?status=ACTIVE', { token: opLogin.data.accessToken });
  const activeAlarm = alarmsPage.data?.content?.[0];
  let ackOk = false;
  if (activeAlarm) {
    const ackRes = await api(`/alarms/${activeAlarm.id}/acknowledge`, { method: 'POST', token: opLogin.data.accessToken });
    ackOk = ackRes.status === 200 && ackRes.data.status === 'ACKNOWLEDGED';
  }
  record('TC22', 'Invalid sensors stored as NULL (not 0) + Alarm Ack',
    invalidSaved && invalidSaved.temperature === null && invalidSaved.waterLevel === null && ackOk ? 'PASS' : 'FAIL',
    `dhtValid=${invalidSaved?.dhtValid}, temp=${invalidSaved?.temperature}, water=${invalidSaved?.waterLevel}, alarmId=${activeAlarm?.id}, ackOk=${ackOk}`);

  // Restore valid telemetry
  mqttClient.publish(`smartfarm/${NAMESPACE}/${DEVICE_CODE}/telemetry`,
    JSON.stringify({ deviceId: DEVICE_CODE, ...simState }), { qos: 1 });
  await sleep(1200);

  // 7. RPC Commands Suite (TC08-TC19)
  const opToken = opLogin.data.accessToken;
  const runRpc = async (method, params, expectedStatus = 'SUCCESS') => {
    const sent = await api('/devices/1/commands', { method: 'POST', token: opToken, body: { method, params } });
    if (sent.status !== 202) return { ok: false, status: `HTTP ${sent.status}` };
    const final = await waitFor(async () => {
      const check = await api(`/commands/${sent.data.requestId}`, { token: opToken });
      return ['SUCCESS', 'REJECTED', 'FAILED', 'TIMEOUT'].includes(check.data?.status) ? check.data : null;
    }, 14000);
    return { ok: final?.status === expectedStatus, status: final?.status ?? 'STILL_PENDING', err: final?.errorMessage };
  };

  const tc08 = await runRpc('setAutoMode', false);
  const tc09 = await runRpc('setFan', true);
  const tc10 = await runRpc('setLamp', true);
  const tc11 = await runRpc('setMist', true);
  const tc12 = await runRpc('setValveA', true);
  const tc14 = await runRpc('setPump', true);
  const tc15 = await runRpc('irrigateA', true);
  const tc16 = await runRpc('irrigateB', true);
  const tc17 = await runRpc('irrigateBoth', true);
  const tc18 = await runRpc('stopWater', true);
  const tc19 = await runRpc('allOff', true);
  const tcThreshold = await runRpc('setSoilOn', 32);

  const allRpcOk = [tc08, tc09, tc10, tc11, tc12, tc14, tc15, tc16, tc17, tc18, tc19, tcThreshold].every((x) => x.ok);
  record('TC08-19', 'Full RPC device & irrigation & threshold suite over HiveMQ',
    allRpcOk ? 'PASS' : 'FAIL',
    `auto=${tc08.status}, fan=${tc09.status}, pump=${tc14.status}, both=${tc17.status}, allOff=${tc19.status}, thr=${tcThreshold.status}`);

  // 8. TC20: Low water safety rejection
  simState.waterLocked = true;
  const tc20 = await runRpc('irrigateA', true, 'REJECTED');
  simState.waterLocked = false;
  record('TC20', 'Low water safety lock rejects irrigation RPC', tc20.ok ? 'PASS' : 'FAIL', tc20.status);

  // 9. TC24: Mismatched deviceCode response ignored before valid response
  sendWrongDeviceBeforeReal = true;
  const tc24 = await runRpc('setFan', false, 'SUCCESS');
  record('TC24', 'RPC response with mismatched deviceCode is ignored', tc24.ok ? 'PASS' : 'FAIL', tc24.status);

  // 10. TC23: RPC Timeout (CommandTimeoutService)
  dropNextRpcResponse = true;
  const tc23 = await runRpc('setLamp', false, 'TIMEOUT');
  record('TC23', 'Unanswered RPC transitions to TIMEOUT (no auto-retry)', tc23.ok ? 'PASS' : 'FAIL', tc23.status);

  // Restore AUTO mode & clean thresholds
  await runRpc('setSoilOn', 30);
  await runRpc('setAutoMode', true);

  // 11. TC38 & TC39: History, Statistics, CSV Export
  const stats = await api('/devices/1/telemetry/statistics', { token: adminToken });
  const csvRes = await fetch(`${BASE_URL}/api/v1/devices/1/telemetry/export`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const csvText = await csvRes.text();
  record('TC38-39', 'Telemetry statistics & CSV export',
    stats.status === 200 && stats.data.recordCount > 0 && csvRes.status === 200 && csvText.includes('recordedAt,deviceCode')
      ? 'PASS' : 'FAIL',
    `records=${stats.data?.recordCount}`);

  // Clean up MQTT & WS
  await stompClient.deactivate();
  mqttClient.end(true);

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== SUMMARY: ${passed} PASS, ${failed} FAIL ===`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('E2E Fatal Error:', err);
  process.exitCode = 1;
});
