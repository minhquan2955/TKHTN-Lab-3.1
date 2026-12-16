package com.smartfarm.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "farm_configs")
public class FarmConfig {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false, unique = true)
    private Farm farm;

    @Column(name = "soil_on", nullable = false)
    private int soilOn = 30;

    @Column(name = "soil_off", nullable = false)
    private int soilOff = 60;

    @Column(name = "temp_on", nullable = false)
    private double tempOn = 35.0;

    @Column(name = "temp_off", nullable = false)
    private double tempOff = 32.0;

    @Column(name = "light_on", nullable = false)
    private int lightOn = 30;

    @Column(name = "light_off", nullable = false)
    private int lightOff = 40;

    @Column(name = "humidity_on", nullable = false)
    private double humidityOn = 40.0;

    @Column(name = "humidity_off", nullable = false)
    private double humidityOff = 60.0;

    @Column(name = "water_min", nullable = false)
    private int waterMin = 15;

    @Column(name = "water_recover", nullable = false)
    private int waterRecover = 20;

    @Column(name = "max_pump_runtime_sec", nullable = false)
    private int maxPumpRuntimeSec = 60;

    @Column(name = "auto_mode", nullable = false)
    private boolean autoMode = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Farm getFarm() { return farm; }
    public void setFarm(Farm farm) { this.farm = farm; }
    public int getSoilOn() { return soilOn; }
    public void setSoilOn(int soilOn) { this.soilOn = soilOn; }
    public int getSoilOff() { return soilOff; }
    public void setSoilOff(int soilOff) { this.soilOff = soilOff; }
    public double getTempOn() { return tempOn; }
    public void setTempOn(double tempOn) { this.tempOn = tempOn; }
    public double getTempOff() { return tempOff; }
    public void setTempOff(double tempOff) { this.tempOff = tempOff; }
    public int getLightOn() { return lightOn; }
    public void setLightOn(int lightOn) { this.lightOn = lightOn; }
    public int getLightOff() { return lightOff; }
    public void setLightOff(int lightOff) { this.lightOff = lightOff; }
    public double getHumidityOn() { return humidityOn; }
    public void setHumidityOn(double humidityOn) { this.humidityOn = humidityOn; }
    public double getHumidityOff() { return humidityOff; }
    public void setHumidityOff(double humidityOff) { this.humidityOff = humidityOff; }
    public int getWaterMin() { return waterMin; }
    public int getWaterRecover() { return waterRecover; }
    public int getMaxPumpRuntimeSec() { return maxPumpRuntimeSec; }
    public boolean isAutoMode() { return autoMode; }
    public void setAutoMode(boolean autoMode) { this.autoMode = autoMode; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
