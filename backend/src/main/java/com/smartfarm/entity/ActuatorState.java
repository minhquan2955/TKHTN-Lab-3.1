package com.smartfarm.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "actuator_states")
public class ActuatorState {
    @Id
    @Column(name = "device_id")
    private Long deviceId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "device_id")
    private Device device;

    @Column(name = "pump_state", nullable = false)
    private boolean pumpState;

    @Column(name = "valve_a_state", nullable = false)
    private boolean valveAState;

    @Column(name = "valve_b_state", nullable = false)
    private boolean valveBState;

    @Column(name = "fan_state", nullable = false)
    private boolean fanState;

    @Column(name = "lamp_state", nullable = false)
    private boolean lampState;

    @Column(name = "mist_state", nullable = false)
    private boolean mistState;

    @Column(name = "auto_mode", nullable = false)
    private boolean autoMode = true;

    @Column(name = "alarm_active", nullable = false)
    private boolean alarmActive;

    @Column(name = "water_locked", nullable = false)
    private boolean waterLocked = true;

    @Column(name = "pump_timeout", nullable = false)
    private boolean pumpTimeout;

    @Column(name = "dht_valid", nullable = false)
    private boolean dhtValid;

    @Column(name = "water_valid", nullable = false)
    private boolean waterValid;

    @Column(name = "pump_runtime", nullable = false)
    private int pumpRuntime;

    private Double temperature;
    private Double humidity;

    @Column(name = "soil_a")
    private Integer soilA;

    @Column(name = "soil_b")
    private Integer soilB;

    @Column(name = "light_level")
    private Integer lightLevel;

    @Column(name = "water_level")
    private Integer waterLevel;

    @Column(name = "water_distance")
    private Double waterDistance;

    @Column(name = "wifi_rssi")
    private Integer wifiRssi;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getDeviceId() { return deviceId; }
    public void setDeviceId(Long deviceId) { this.deviceId = deviceId; }
    public Device getDevice() { return device; }
    public void setDevice(Device device) { this.device = device; }
    public boolean isPumpState() { return pumpState; }
    public void setPumpState(boolean pumpState) { this.pumpState = pumpState; }
    public boolean isValveAState() { return valveAState; }
    public void setValveAState(boolean valveAState) { this.valveAState = valveAState; }
    public boolean isValveBState() { return valveBState; }
    public void setValveBState(boolean valveBState) { this.valveBState = valveBState; }
    public boolean isFanState() { return fanState; }
    public void setFanState(boolean fanState) { this.fanState = fanState; }
    public boolean isLampState() { return lampState; }
    public void setLampState(boolean lampState) { this.lampState = lampState; }
    public boolean isMistState() { return mistState; }
    public void setMistState(boolean mistState) { this.mistState = mistState; }
    public boolean isAutoMode() { return autoMode; }
    public void setAutoMode(boolean autoMode) { this.autoMode = autoMode; }
    public boolean isAlarmActive() { return alarmActive; }
    public void setAlarmActive(boolean alarmActive) { this.alarmActive = alarmActive; }
    public boolean isWaterLocked() { return waterLocked; }
    public void setWaterLocked(boolean waterLocked) { this.waterLocked = waterLocked; }
    public boolean isPumpTimeout() { return pumpTimeout; }
    public void setPumpTimeout(boolean pumpTimeout) { this.pumpTimeout = pumpTimeout; }
    public boolean isDhtValid() { return dhtValid; }
    public void setDhtValid(boolean dhtValid) { this.dhtValid = dhtValid; }
    public boolean isWaterValid() { return waterValid; }
    public void setWaterValid(boolean waterValid) { this.waterValid = waterValid; }
    public int getPumpRuntime() { return pumpRuntime; }
    public void setPumpRuntime(int pumpRuntime) { this.pumpRuntime = pumpRuntime; }
    public Double getTemperature() { return temperature; }
    public void setTemperature(Double temperature) { this.temperature = temperature; }
    public Double getHumidity() { return humidity; }
    public void setHumidity(Double humidity) { this.humidity = humidity; }
    public Integer getSoilA() { return soilA; }
    public void setSoilA(Integer soilA) { this.soilA = soilA; }
    public Integer getSoilB() { return soilB; }
    public void setSoilB(Integer soilB) { this.soilB = soilB; }
    public Integer getLightLevel() { return lightLevel; }
    public void setLightLevel(Integer lightLevel) { this.lightLevel = lightLevel; }
    public Integer getWaterLevel() { return waterLevel; }
    public void setWaterLevel(Integer waterLevel) { this.waterLevel = waterLevel; }
    public Double getWaterDistance() { return waterDistance; }
    public void setWaterDistance(Double waterDistance) { this.waterDistance = waterDistance; }
    public Integer getWifiRssi() { return wifiRssi; }
    public void setWifiRssi(Integer wifiRssi) { this.wifiRssi = wifiRssi; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
