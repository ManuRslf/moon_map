# Open-Meteo fixtures

Real responses, saved on 2026-12-19 (the grids) and 2026-12-27 (the place: runs, layers and run times). Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), ECMWF.

| File                 | Request                                                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| members-geneva.json  | https://ensemble-api.open-meteo.com/v1/ensemble?latitude=46.21&longitude=6.15&hourly=cloud_cover&models=ecmwf_ifs025&forecast_days=16&timeformat=unixtime&timezone=GMT                                                                |
| forecast-geneva.json | https://api.open-meteo.com/v1/forecast?latitude=46.21&longitude=6.15&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation,visibility,weather_code&models=ecmwf_ifs&forecast_days=16&timeformat=unixtime&timezone=GMT |
| grid-three.json      | https://ensemble-api.open-meteo.com/v1/ensemble?latitude=46.07,46.07,45.83&longitude=5.98,6.33,6.33&hourly=cloud_cover&models=ecmwf_ifs025_ensemble_mean&forecast_days=16&timeformat=unixtime&timezone=GMT&cell_selection=nearest     |
| grid-one.json        | https://ensemble-api.open-meteo.com/v1/ensemble?latitude=46.07&longitude=5.98&hourly=cloud_cover&models=ecmwf_ifs025_ensemble_mean&forecast_days=16&timeformat=unixtime&timezone=GMT&cell_selection=nearest                           |
| meta-ensemble.json   | https://ensemble-api.open-meteo.com/data/ecmwf_ifs025_ensemble/static/meta.json                                                                                                                                                       |
| meta-forecast.json   | https://api.open-meteo.com/data/ecmwf_ifs/static/meta.json                                                                                                                                                                            |
