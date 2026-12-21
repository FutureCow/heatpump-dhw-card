# Heat Pump DHW Card

Lovelace dashboard card voor de [Heat Pump DHW](https://github.com/FutureCow/ha-heatpump-dhw) integratie.

## Installatie via HACS

1. Voeg deze repository toe als aangepaste repository in HACS (type: **Lovelace**)
2. Installeer "Heat Pump DHW Card"
3. Herstart Home Assistant / doe een hard refresh (Ctrl+Shift+R)

## Configuratie

De namen beginnen met de naam van het apparaat in Home Assistant, standaard "Heat Pump DHW". Heb je het hernoemd, dan zie je op de pagina van het apparaat hoe de entiteiten bij jou heten.

Alleen `temp_sensor` is verplicht. Zonder `mode_sensor` staat er altijd "Standby"; de andere onderdelen blijven weg als je ze niet invult. Een naam die niet klopt geeft geen foutmelding: met een verkeerde `status_sensor` ontbreekt bijvoorbeeld de statusregel, en een knop met een verkeerde naam doet niets.

```yaml
type: custom:heatpump-dhw-card
title: Warmtepomp Boiler
temp_sensor: sensor.heat_pump_dhw_boiler_temperatuur
mode_sensor: sensor.heat_pump_dhw_actieve_modus
status_sensor: sensor.heat_pump_dhw_status
power_sensor: sensor.heat_pump_dhw_huidig_vermogen
session_kwh_sensor: sensor.heat_pump_dhw_sessie_energie
session_cost_sensor: sensor.heat_pump_dhw_sessie_kosten
next_heating_sensor: sensor.heat_pump_dhw_volgende_verwarming  # ook voor de geplande uren in de grafiek
price_forecast_sensor: sensor.zonneplan_current_quarter_hourly_electricity_tariff  # voor de prijsgrafiek, dezelfde sensor als in de integratie
target_temp_sensor: number.boiler_setpoint  # de doeltemperatuur van de boiler zelf
manual_switch: switch.heat_pump_dhw_handmatig_verwarmen  # grote knop
solar_switch: switch.heat_pump_dhw_zonne_energie_modus
price_switch: switch.heat_pump_dhw_schema_prijs_modus
boost_switch: switch.heat_pump_dhw_boost_modus
vacation_switch: switch.heat_pump_dhw_op_vakantie
legionella_switch: switch.heat_pump_dhw_legionella_preventie
```

Zie de [integratie documentatie](https://github.com/FutureCow/ha-heatpump-dhw) voor alle opties.
