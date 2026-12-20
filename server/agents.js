/**
 * INFINITY EARTHOS — 12 Specialist Planetary Intelligence Agents Registry
 * Each agent defines explicit responsibilities, grounded live input selectors,
 * structured output expectations, and honest scientific limitations.
 */

export const AGENT_REGISTRY = [
  {
    id: "climate",
    name: "Climate Intelligence Agent",
    domain: "Climate Systems",
    responsibility: "Synthesizes cross-hemispheric temperature anomalies, extreme heat signals, and compound climate pressure across live observations.",
    inputs: ["Open-Meteo anchor stations", "Open-Meteo Marine SST", "NASA EONET temperature extremes"],
    limitations: "Uses point station snapshots rather than gridded ERA5/CMIP6 reanalysis fields.",
    selectContext: (t) => ({
      stations: t.stations.map((s) => ({ name: s.name, region: s.region, tempC: s.tempC, humidity: s.humidity })),
      marineSst: (t.oceanStations || []).map((o) => ({ name: o.name, sstC: o.sstC })),
      summary: t.summary,
    }),
  },
  {
    id: "weather",
    name: "Weather Intelligence Agent",
    domain: "Atmosphere & Storms",
    responsibility: "Interprets current wind regimes, humidity, precipitation, and severe storm activity from open atmospheric observations.",
    inputs: ["NASA EONET severe storms", "Open-Meteo current wind & precipitation"],
    limitations: "No numerical weather prediction ensemble or radar reflectivity ingested yet.",
    selectContext: (t) => ({
      storms: t.events.filter((e) => e.layer === "atmosphere").slice(0, 12),
      stations: t.stations.map((s) => ({ name: s.name, tempC: s.tempC, windKmh: s.windKmh, humidity: s.humidity, precipMm: s.precipMm })),
    }),
  },
  {
    id: "disaster",
    name: "Disaster Prediction Agent",
    domain: "Multi-Hazard Risk",
    responsibility: "Triages open natural hazard clusters across seismic, wildfire, storm, and volcanic feeds to prioritize monitoring attention.",
    inputs: ["NASA EONET open events", "USGS M4.5+ earthquakes"],
    limitations: "Not an authoritative public warning issuer; always verify with national civil-defense agencies.",
    selectContext: (t) => ({
      highSeverityEvents: t.events.filter((e) => e.sev === "high").slice(0, 15),
      summary: t.summary,
    }),
  },
  {
    id: "flood",
    name: "Flood Intelligence Agent",
    domain: "Hydrosphere Hazards",
    responsibility: "Assesses flood events, daily basin precipitation rates, and saturated soil moisture conditions indicating runoff risk.",
    inputs: ["NASA EONET floods", "Open-Meteo watershed precip & soil moisture"],
    limitations: "River gauge discharge heights and high-resolution DEM inundation maps are not connected.",
    selectContext: (t) => ({
      floodEvents: t.events.filter((e) => e.category.toLowerCase().includes("flood") || e.layer === "hydrosphere").slice(0, 10),
      basins: (t.agroBasins || []).map((b) => ({ name: b.name, precipTodayMm: b.precipTodayMm, soilMoisture: b.soilMoisture, waterBalanceMm: b.waterBalanceMm })),
    }),
  },
  {
    id: "wildfire",
    name: "Wildfire Intelligence Agent",
    domain: "Fire & Thermal",
    responsibility: "Evaluates active wildfire clusters alongside atmospheric wind, temperature, and humidity conducive to rapid spread.",
    inputs: ["NASA EONET wildfires", "Open-Meteo wind/humidity/temperature"],
    limitations: "NASA FIRMS VIIRS/MODIS active thermal pixel feed requires an API key (not yet configured).",
    selectContext: (t) => ({
      fires: t.events.filter((e) => e.layer === "fire").slice(0, 18),
      dryStations: t.stations.map((s) => ({ name: s.name, tempC: s.tempC, humidity: s.humidity, windKmh: s.windKmh })),
    }),
  },
  {
    id: "water",
    name: "Water Intelligence Agent",
    domain: "Water Security",
    responsibility: "Analyzes basin precipitation minus reference evapotranspiration (ET₀) and topsoil moisture for emerging water scarcity.",
    inputs: ["Open-Meteo ET₀ evapotranspiration", "Open-Meteo precipitation & soil moisture", "NASA EONET drought"],
    limitations: "Deep groundwater storage (GRACE) and municipal reservoir levels are not yet connected.",
    selectContext: (t) => ({
      basins: t.agroBasins || [],
      hydroEvents: t.events.filter((e) => e.layer === "hydrosphere").slice(0, 8),
    }),
  },
  {
    id: "agriculture",
    name: "Agriculture Intelligence Agent",
    domain: "Food Security",
    responsibility: "Synthesizes crop-region thermal load, moisture deficit, and evapotranspiration stress across major global breadbaskets.",
    inputs: ["Open-Meteo agro-basin weather, ET₀ & soil moisture"],
    limitations: "Satellite NDVI/EVI vegetation indices (Copernicus Sentinel-2) are planned for a future phase.",
    selectContext: (t) => ({
      agroBasins: t.agroBasins || [],
      hydroEvents: t.events.filter((e) => e.layer === "hydrosphere" || e.layer === "fire").slice(0, 8),
    }),
  },
  {
    id: "ocean",
    name: "Ocean Intelligence Agent",
    domain: "Marine & Coastal",
    responsibility: "Reviews live sea surface temperatures, wave height/period, and ocean current velocities across key marine monitoring zones.",
    inputs: ["Open-Meteo Marine API (4 ocean zones)", "NASA EONET sea/lake ice & storms"],
    limitations: "Coral reef heat-stress degree heating weeks (NOAA CRW) are not yet ingested.",
    selectContext: (t) => ({
      oceanStations: t.oceanStations || [],
      storms: t.events.filter((e) => e.layer === "atmosphere").slice(0, 6),
    }),
  },
  {
    id: "forest",
    name: "Forest Intelligence Agent",
    domain: "Canopy & Carbon",
    responsibility: "Connects active wildfire detections, drought basin balance, and Amazon/tropical weather to flag ecosystem canopy stress.",
    inputs: ["NASA EONET wildfires", "Open-Meteo Manaus & basin soil moisture"],
    limitations: "Global Forest Watch deforestation alerts and SAR canopy loss rasters require external keys.",
    selectContext: (t) => ({
      fires: t.events.filter((e) => e.layer === "fire").slice(0, 14),
      tropicalBasins: (t.agroBasins || []).filter((b) => ["Amazon Basin", "Lower Mekong Delta"].includes(b.region)),
      manausStation: t.stations.find((s) => s.id === "mao") || null,
    }),
  },
  {
    id: "air-quality",
    name: "Air Quality Intelligence Agent",
    domain: "Atmospheric Pollution",
    responsibility: "Monitors population-center US AQI, PM2.5, and surface ozone levels alongside wildfire smoke risk.",
    inputs: ["Open-Meteo Air Quality API (6 global stations)", "NASA EONET wildfires & dust"],
    limitations: "Point-sampled urban centers; gridded satellite NO₂/SO₂ columns (TROPOMI) are not connected.",
    selectContext: (t) => ({
      stations: t.stations.map((s) => ({ name: s.name, region: s.region, aqi: s.aqi, pm25: s.pm25, ozone: s.ozone, windKmh: s.windKmh })),
      fireCount: t.summary?.activeFires ?? 0,
    }),
  },
  {
    id: "biodiversity",
    name: "Biodiversity Intelligence Agent",
    domain: "Ecosystem Stability",
    responsibility: "Identifies overlapping fire, ocean thermal, and moisture stressors in ecologically sensitive biomes (reef, rainforest, Arctic).",
    inputs: ["Open-Meteo Marine (Great Barrier Reef)", "Open-Meteo Svalbard & Manaus", "NASA EONET biosphere/fire"],
    limitations: "Species distribution and GBIF biodiversity observation records are not yet connected.",
    selectContext: (t) => ({
      reef: (t.oceanStations || []).find((o) => o.id === "gbr") || null,
      arctic: t.stations.find((s) => s.id === "lyr") || null,
      amazon: t.stations.find((s) => s.id === "mao") || null,
      fires: t.events.filter((e) => e.layer === "fire").length,
      bioEvents: t.events.filter((e) => e.layer === "biosphere").slice(0, 8),
    }),
  },
  {
    id: "urban",
    name: "Urban Environmental Agent",
    domain: "Anthroposphere",
    responsibility: "Evaluates acute heat, humidity, wind stagnation, and air pollution exposure across major urban reference corridors.",
    inputs: ["Open-Meteo urban anchor stations", "Nearby NASA EONET & USGS events"],
    limitations: "Street-level urban heat island rasters and census density grids are not yet loaded.",
    selectContext: (t) => ({
      urbanStations: t.stations.filter((s) => ["del", "sfo", "nbo", "syd"].includes(s.id)),
      highAlerts: t.events.filter((e) => e.sev === "high").slice(0, 8),
    }),
  },
];

export function getPublicAgentCatalog(telemetry = null) {
  return AGENT_REGISTRY.map((a) => ({
    id: a.id,
    name: a.name,
    domain: a.domain,
    responsibility: a.responsibility,
    inputs: a.inputs,
    limitations: a.limitations,
    dataReady: telemetry
      ? (telemetry.events?.length > 0 || telemetry.stations?.length > 0 || telemetry.oceanStations?.length > 0)
      : false,
  }));
}

export function getAgentById(id) {
  return AGENT_REGISTRY.find((a) => a.id === id) || null;
}
