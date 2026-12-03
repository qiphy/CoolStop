import { useEffect, useMemo, useRef, useState } from "react";
import type { Group, Material, MeshStandardMaterialParameters, Object3D } from "three";
import OpenStreetMapPanel from "./OpenStreetMapPanel";
import FaqPage, { FaqLink } from "./FaqPage";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";
const ELMINA_CENTER: Coords = { latitude: 3.180368, longitude: 101.517298 };
const SEMAK = [
  ["ground_firm", "Ground is firm and level"],
  ["sun_on_roof", "Sun reaches the roof"],
  ["near_work_area", "Near the work area"],
  ["safe_from_cranes", "Safe from crane operations"],
] as const;
const UJI = [
  ["air_speed", "Air speed is within range"],
  ["no_leaks", "No water or air leaks"],
  ["insulation", "Insulation is secure"],
  ["cooling_on", "Cooling switches on"],
  ["solar_output", "Solar output is detected"],
  ["battery_charge", "Battery charges correctly"],
  ["water_flow", "Water flow is consistent"],
  ["fan_operation", "All fans operate"],
  ["presence_sensor", "Presence sensor responds"],
  ["filter_condition", "Filter and pads are clean"],
  ["drainage_clear", "Drainage is clear"],
  ["mounting_secure", "Mounting is secure"],
] as const;
const INSTALLATION = [
  ["site_prepared", "Site prepared for installation"],
  ["structure_secured", "Shelter or stop structure secured"],
  ["equipment_installed", "Fixtures and equipment installed"],
  ["power_connected", "Power and solar connections completed"],
  ["area_safe", "Installation area left clean and safe"],
] as const;
const DEPLOYMENT_EVIDENCE_KEY = "coolstop-deployment-evidence";
const MAX_EVIDENCE_PHOTOS = 3;
type Role = "user" | "infrastructure" | "operations";
type FacilityType = "cooling_shelter" | "pickup_dropoff";
type Coords = { latitude: number; longitude: number };
type DeploymentEvidence = {
  ground_photos: string[];
  installation_photos: string[];
  installation_checks: Record<string, boolean>;
  installation_date: string;
  installation_notes: string;
};
type Telemetry = {
  temperature_c: number;
  humidity_pct: number;
  water_level_pct: number | null;
  power_w: number | null;
  cooler_on: boolean | null;
  crowd_level: string;
  fault_code: string | null;
  timestamp: string;
};
type Solar = { solar_voltage_v: number; solar_status: string; timestamp: string };
type DeviceTelemetry = Telemetry & { device_id: string };
type DeviceSolar = Solar & { device_id: string };
type Infrastructure = {
  id: string;
  name: string;
  stop_id: string;
  facility_type: FacilityType;
  latitude: number;
  longitude: number;
  status: "active" | "commissioning";
  site_assessment: Record<string, boolean>;
  commissioning_checks: Record<string, boolean>;
  deployment?: DeploymentEvidence;
  telemetry: Telemetry | null;
  solar: Solar | null;
  energy_collected_kwh: number | null;
  demo?: boolean;
};
type Advertisement = {
  id: number | string;
  advertiser: string;
  title: string;
  detail: string;
  relevance_score?: number;
};
type ApiStatus = "loading" | "connected" | "offline";

const demoInfrastructure: Infrastructure[] = [
  {
    id: "demo-usj7",
    name: "USJ 7 Cooling Shelter",
    stop_id: "USJ7",
    facility_type: "cooling_shelter",
    latitude: 3.0547,
    longitude: 101.5926,
    status: "active",
    site_assessment: Object.fromEntries(SEMAK.map(([id]) => [id, true])),
    commissioning_checks: Object.fromEntries(UJI.map(([id]) => [id, true])),
    telemetry: {
      temperature_c: 29.4,
      humidity_pct: 68,
      water_level_pct: 76,
      power_w: 14.6,
      cooler_on: true,
      crowd_level: "Moderate",
      fault_code: null,
      timestamp: new Date().toISOString(),
    },
    solar: {
      solar_voltage_v: 18.4,
      solar_status: "GENERATING ELECTRICITY",
      timestamp: new Date().toISOString(),
    },
    energy_collected_kwh: null,
    demo: true,
  },
  {
    id: "demo-subang",
    name: "Subang Jaya Cooling Shelter",
    stop_id: "Subang Jaya",
    facility_type: "cooling_shelter",
    latitude: 3.081,
    longitude: 101.5854,
    status: "active",
    site_assessment: Object.fromEntries(SEMAK.map(([id]) => [id, true])),
    commissioning_checks: Object.fromEntries(UJI.map(([id]) => [id, true])),
    telemetry: {
      temperature_c: 30.1,
      humidity_pct: 69,
      water_level_pct: 94,
      power_w: 11.2,
      cooler_on: true,
      crowd_level: "Low",
      fault_code: null,
      timestamp: new Date().toISOString(),
    },
    solar: null,
    energy_collected_kwh: null,
    demo: true,
  },
  {
    id: "demo-elmina-lakeside",
    name: "Elmina Lakeside Mall Cooling Shelter",
    stop_id: "Elmina Lakeside Mall",
    facility_type: "cooling_shelter",
    latitude: ELMINA_CENTER.latitude,
    longitude: ELMINA_CENTER.longitude,
    status: "active",
    site_assessment: Object.fromEntries(SEMAK.map(([id]) => [id, true])),
    commissioning_checks: Object.fromEntries(UJI.map(([id]) => [id, true])),
    telemetry: {
      temperature_c: 29.1,
      humidity_pct: 68,
      water_level_pct: 76,
      power_w: 14.6,
      cooler_on: true,
      crowd_level: "Moderate",
      fault_code: null,
      timestamp: new Date().toISOString(),
    },
    solar: {
      solar_voltage_v: 18.4,
      solar_status: "GENERATING ELECTRICITY",
      timestamp: new Date().toISOString(),
    },
    energy_collected_kwh: null,
    demo: true,
  },
  {
    id: "demo-putra",
    name: "Putra Heights Pick-up Point",
    stop_id: "Putra Heights",
    facility_type: "pickup_dropoff",
    latitude: 2.992,
    longitude: 101.572,
    status: "commissioning",
    site_assessment: Object.fromEntries(SEMAK.map(([id]) => [id, true])),
    commissioning_checks: Object.fromEntries(UJI.map(([id], index) => [id, index < 8])),
    telemetry: {
      temperature_c: 32.2,
      humidity_pct: 74,
      water_level_pct: 61,
      power_w: 0.4,
      cooler_on: false,
      crowd_level: "High",
      fault_code: "STANDBY",
      timestamp: new Date().toISOString(),
    },
    solar: null,
    energy_collected_kwh: null,
    demo: true,
  },
];

const fallbackAds: Advertisement[] = [
  {
    id: "offer-1",
    advertiser: "Neighbourhood Market",
    title: "A little refreshment nearby",
    detail: "Show this offer at the market for a cool drink on your way.",
    relevance_score: 92,
  },
  {
    id: "offer-2",
    advertiser: "Subang Coffee Co.",
    title: "Pause, sip, and recharge",
    detail: "A short walk from the stop. Local favourites, made fresh.",
    relevance_score: 81,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function latestByDevice<T extends { device_id: string; timestamp: string }>(readings: T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const reading of readings) {
    const current = latest.get(reading.device_id);
    if (!current || Date.parse(reading.timestamp) >= Date.parse(current.timestamp)) {
      latest.set(reading.device_id, reading);
    }
  }
  return latest;
}

function withLiveReadings(
  items: Infrastructure[],
  telemetryReadings: DeviceTelemetry[],
  solarReadings: DeviceSolar[],
): Infrastructure[] {
  const telemetryByDevice = latestByDevice(telemetryReadings);
  const solarByDevice = latestByDevice(solarReadings);
  return items.map((item) => ({
    ...item,
    telemetry: telemetryByDevice.get(item.stop_id) ?? item.telemetry,
    solar: solarByDevice.get(item.stop_id) ?? item.solar,
  }));
}

function readLocalInfrastructure(): Infrastructure[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem("coolstop-infrastructure") ?? "[]");
    return Array.isArray(stored) ? (stored as Infrastructure[]) : [];
  } catch {
    return [];
  }
}

function readDeploymentEvidence(): Record<string, DeploymentEvidence> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(DEPLOYMENT_EVIDENCE_KEY) ?? "{}");
    return isRecord(stored) ? stored as Record<string, DeploymentEvidence> : {};
  } catch {
    return {};
  }
}

function withDeploymentEvidence(items: Infrastructure[]): Infrastructure[] {
  const evidence = readDeploymentEvidence();
  return items.map((item) => ({
    ...item,
    deployment: item.deployment ?? evidence[item.id],
  }));
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = isRecord(body) && typeof body.detail === "string" ? body.detail : response.statusText;
    throw new Error(message || `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function distanceMeters(a: Coords, b: Coords): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function distanceLabel(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m away` : `${(meters / 1000).toFixed(1)} km away`;
}

function prettyFacility(type: FacilityType): string {
  return type === "cooling_shelter" ? "Cooling shelter" : "Pick-up / drop-off";
}

function App() {
  const [role, setRole] = useState<Role>("user");
  const [entryScreen, setEntryScreen] = useState<"splash" | "splash-exit" | "account-selection" | "dashboard" | "faq">("splash");
  const [faqReturnScreen, setFaqReturnScreen] = useState<"account-selection" | "dashboard">("account-selection");
  const [theme, setTheme] = useState<"light" | "dark">(
    localStorage.getItem("coolstop-theme") === "dark" ? "dark" : "light",
  );
  const [apiStatus, setApiStatus] = useState<ApiStatus>("loading");
  const [infrastructures, setInfrastructures] = useState<Infrastructure[]>(demoInfrastructure);
  const [usingDemoData, setUsingDemoData] = useState(true);
  const [location, setLocation] = useState<Coords>(ELMINA_CENTER);
  const [locationMessage, setLocationMessage] = useState("Showing nearby stops around Elmina");
  const [selectedId, setSelectedId] = useState("demo-subang");
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [ads, setAds] = useState<Advertisement[]>(fallbackAds);
  const [adLoading, setAdLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [commissioningId, setCommissioningId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const activeInfrastructure = infrastructures.filter((item) => item.status === "active");
  const visibleInfrastructure = role === "user" ? activeInfrastructure : infrastructures;
  const closest = useMemo(
    () =>
      [...activeInfrastructure].sort(
        (a, b) => distanceMeters(location, a) - distanceMeters(location, b),
      ),
    [activeInfrastructure, location],
  );
  const selected = visibleInfrastructure.find((item) => item.id === selectedId)
    ?? (role === "user" ? closest[0] : visibleInfrastructure[0]);
  const selectedDistance = selected ? distanceMeters(location, selected) : 0;
  const selectStop = (id: string) => {
    setSelectedId(id);
    setSelectionVersion((current) => current + 1);
  };
  const toggleTheme = () => setTheme((current) => (current === "light" ? "dark" : "light"));
  const openFaq = () => {
    if (entryScreen === "faq") return;
    setFaqReturnScreen(entryScreen === "dashboard" ? "dashboard" : "account-selection");
    setEntryScreen("faq");
  };
  const closeFaq = () => setEntryScreen(faqReturnScreen);
  const chooseAccount = (accountRole: Role) => {
    setRole(accountRole);
    setEntryScreen("dashboard");
  };
  const logOut = () => {
    setShowCreate(false);
    setCommissioningId(null);
    setNotice("");
    setEntryScreen("account-selection");
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("coolstop-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (entryScreen !== "splash") return;
    const timer = window.setTimeout(() => setEntryScreen("splash-exit"), 2800);
    return () => window.clearTimeout(timer);
  }, [entryScreen]);

  useEffect(() => {
    if (entryScreen !== "splash-exit") return;
    const timer = window.setTimeout(() => setEntryScreen("account-selection"), 800);
    return () => window.clearTimeout(timer);
  }, [entryScreen]);

  useEffect(() => {
    let cancelled = false;
    let loadedAtLeastOnce = false;
    let autoSelectedLiveStop = false;
    let refreshTimeout: number | undefined;
    const load = async () => {
      try {
        const [infrastructureResult, telemetryResult, solarResult] = await Promise.all([
          request<{ items: Infrastructure[] }>("/infrastructures"),
          request<{ items: DeviceTelemetry[] }>("/telemetry?limit=500"),
          request<{ items: DeviceSolar[] }>("/telemetry/solar?limit=500"),
        ]);
        if (cancelled) return;
        const remoteItems = withDeploymentEvidence(infrastructureResult.items);
        const localItems = withDeploymentEvidence(readLocalInfrastructure());
        const merged = [...remoteItems, ...localItems.filter((local) => !remoteItems.some((remote) => remote.id === local.id))];
        const items = withLiveReadings(
          merged.length ? merged : demoInfrastructure,
          telemetryResult.items,
          solarResult.items,
        );
        setInfrastructures(items);
        setUsingDemoData(merged.length === 0);
        setApiStatus("connected");
        if (!autoSelectedLiveStop) {
          const liveStop = items.find(
            (item) =>
              telemetryResult.items.some((reading) => reading.device_id === item.stop_id) ||
              solarResult.items.some((reading) => reading.device_id === item.stop_id),
          );
          if (liveStop) {
            setSelectedId((current) => current === "demo-subang" ? liveStop.id : current);
            autoSelectedLiveStop = true;
          }
        }
        loadedAtLeastOnce = true;
      } catch {
        if (cancelled) return;
        if (!loadedAtLeastOnce) {
          const localItems = withDeploymentEvidence(readLocalInfrastructure());
          const merged = [...localItems, ...demoInfrastructure.filter((demo) => !localItems.some((local) => local.id === demo.id))];
          setInfrastructures(merged);
          setUsingDemoData(true);
        }
        setApiStatus("offline");
      } finally {
        if (!cancelled) refreshTimeout = window.setTimeout(() => void load(), 5000);
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (refreshTimeout !== undefined) window.clearTimeout(refreshTimeout);
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setAdLoading(true);
    const query = new URLSearchParams({
      stop_id: selected.stop_id,
      temperature_c: String(selected.telemetry?.temperature_c ?? 30),
      crowd_level: selected.telemetry?.crowd_level ?? "Unknown",
    });
    void request<{ items: Advertisement[] }>(`/advertisements/recommendations?${query}`)
      .then((result) => {
        if (!cancelled) setAds(result.items.length ? result.items : []);
      })
      .catch(() => {
        if (!cancelled) setAds(fallbackAds);
      })
      .finally(() => {
        if (!cancelled) setAdLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.stop_id, selected?.telemetry?.temperature_c, selected?.telemetry?.crowd_level]);

  useEffect(() => {
    if (selected && !visibleInfrastructure.some((item) => item.id === selectedId)) {
      setSelectedId(selected.id);
    }
  }, [selected, selectedId, visibleInfrastructure]);

  const updateLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Location is not available in this browser.");
      return;
    }
    setLocationMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const currentLocation = { latitude: coords.latitude, longitude: coords.longitude };
        setLocation(currentLocation);
        const nearest = [...activeInfrastructure].sort(
          (a, b) => distanceMeters(currentLocation, a) - distanceMeters(currentLocation, b),
        )[0];
        if (nearest) setSelectedId(nearest.id);
        setLocationMessage("Using your current location");
      },
      () => setLocationMessage("Location permission was not granted. Showing Elmina."),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const saveInfrastructure = async (item: Infrastructure): Promise<Infrastructure> => {
    if (item.deployment) {
      const evidence = readDeploymentEvidence();
      evidence[item.id] = item.deployment;
      localStorage.setItem(DEPLOYMENT_EVIDENCE_KEY, JSON.stringify(evidence));
    }
    if (apiStatus === "connected") {
      const payload = {
        name: item.name,
        stop_id: item.stop_id,
        facility_type: item.facility_type,
        latitude: item.latitude,
        longitude: item.longitude,
        site_assessment: item.site_assessment,
        commissioning_checks: item.commissioning_checks,
      };
      const saved = await request<Infrastructure>("/infrastructures", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (item.deployment && saved.id !== item.id) {
        const evidence = readDeploymentEvidence();
        delete evidence[item.id];
        evidence[saved.id] = item.deployment;
        localStorage.setItem(DEPLOYMENT_EVIDENCE_KEY, JSON.stringify(evidence));
      }
      setInfrastructures((current) => [{ ...saved, deployment: item.deployment }, ...current.filter((entry) => !entry.demo)]);
      setUsingDemoData(false);
      setSelectedId(saved.id);
      return { ...saved, deployment: item.deployment };
    }
    const localItem = { ...item };
    delete localItem.deployment;
    const saved = [localItem, ...readLocalInfrastructure()];
    localStorage.setItem("coolstop-infrastructure", JSON.stringify(saved));
    setInfrastructures((current) => [item, ...current.filter((entry) => entry.id !== item.id)]);
    setSelectedId(item.id);
    return item;
  };

  const saveCommissioning = async (id: string, checks: Record<string, boolean>) => {
    const current = infrastructures.find((item) => item.id === id);
    if (!current) return;
    if (!current.demo && apiStatus === "connected") {
      const updated = await request<Infrastructure>(`/infrastructures/${id}/commissioning`, {
        method: "PUT",
        body: JSON.stringify({ checks }),
      });
      setInfrastructures((items) => items.map((item) => (item.id === id ? { ...updated, deployment: item.deployment } : item)));
      return;
    }
    const updated = { ...current, commissioning_checks: checks, status: UJI.every(([key]) => checks[key]) ? "active" as const : "commissioning" as const };
    setInfrastructures((items) => items.map((item) => (item.id === id ? updated : item)));
    if (!current.demo) {
      const local = readLocalInfrastructure().map((item) => {
        if (item.id !== id) return item;
        const localItem = { ...updated };
        delete localItem.deployment;
        return localItem;
      });
      localStorage.setItem("coolstop-infrastructure", JSON.stringify(local));
    }
  };

  if (entryScreen === "splash" || entryScreen === "splash-exit") {
    return <SplashScreen isLeaving={entryScreen === "splash-exit"} />;
  }
  if (entryScreen === "account-selection") {
    return <AccountSelectionScreen theme={theme} onToggleTheme={toggleTheme} onOpenFaq={openFaq} onSelect={chooseAccount} />;
  }
  if (entryScreen === "faq") {
    return (
      <div className="app-shell">
        <header className="topbar">
          <a className="brand" href="#" aria-label="CoolStop home" onClick={(event) => { event.preventDefault(); closeFaq(); }}>
            <span className="brand-mark">c</span>
            <span>coolstop<span className="brand-dot">.</span></span>
          </a>
          <div className="topbar-actions">
            <button type="button" className="button button-outline faq-back-button" onClick={closeFaq}>← Back</button>
            <FaqLink active onClick={openFaq} />
            <ThemeToggleButton theme={theme} onToggle={toggleTheme} />
          </div>
        </header>
        <FaqPage />
        <footer className="page-footer">
          <span><span className="brand-mark small">c</span> Cooler waits, clearer journeys.</span>
          <span>Solar-powered · Rain-fed · Ad-funded</span>
        </footer>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="CoolStop home">
          <span className="brand-mark">c</span>
          <span>coolstop<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-context">
          <span className="live-dot" />
          <span>Cooling network</span>
          <span className="context-divider" />
          <span className="muted">Selangor, MY</span>
        </div>
        <div className="topbar-actions">
          <button type="button" className="button button-outline logout-button" onClick={logOut}>↪ Log out</button>
          <FaqLink onClick={openFaq} />
          <ThemeToggleButton theme={theme} onToggle={toggleTheme} />
          <span className="avatar" aria-hidden="true">{role === "user" ? "U" : role === "infrastructure" ? "I" : "O"}</span>
        </div>
      </header>

      <main className="main-content">
        {(apiStatus === "offline" || usingDemoData) && (
          <div className="demo-banner">
            <span className="banner-icon">i</span>
            <span>{apiStatus === "offline" ? "Preview mode · showing sample stops. Start the CoolStop API to sync live infrastructure and sensor data." : "Preview locations · no infrastructure is registered yet; sensor readings still appear when a device ID matches a sample stop."}</span>
          </div>
        )}
        {notice && <div className="notice-banner" role="status">{notice}<button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}

        {role === "user" && (
          <UserDashboard
            infrastructures={visibleInfrastructure}
            closest={closest}
            location={location}
            locationMessage={locationMessage}
            selected={selected}
            selectedDistance={selectedDistance}
            selectionVersion={selectionVersion}
            onSelect={selectStop}
            onLocate={updateLocation}
          />
        )}
        {role === "infrastructure" && (
          <InfrastructureDashboard
            infrastructures={visibleInfrastructure}
            selected={selected}
            ads={ads}
            adLoading={adLoading}
            onSelect={setSelectedId}
            onLocate={updateLocation}
          />
        )}
        {role === "operations" && (
          <OperationsDashboard
            infrastructures={infrastructures}
            onCreate={() => setShowCreate(true)}
            onCommission={setCommissioningId}
            onSelect={setSelectedId}
          />
        )}
      </main>
      <footer className="page-footer">
        <span><span className="brand-mark small">c</span> Cooler waits, clearer journeys.</span>
        <span>Solar-powered · Rain-fed · Ad-funded</span>
      </footer>

      {showCreate && (
        <InfrastructureForm
          onClose={() => setShowCreate(false)}
          onSave={saveInfrastructure}
          onSaveCommissioning={saveCommissioning}
          onError={(message) => setNotice(message)}
          onSuccess={(commissioned) => setNotice(commissioned
            ? "Stop commissioned and ready to appear for users."
            : "Stop saved as pending. Finish the remaining UJI checks when ready.")}
        />
      )}
      {commissioningId && (
        <CommissioningForm
          infrastructure={infrastructures.find((item) => item.id === commissioningId)!}
          onClose={() => setCommissioningId(null)}
          onSave={saveCommissioning}
          onError={(message) => setNotice(message)}
          onSuccess={() => setNotice("Commissioning checklist saved.")}
        />
      )}
    </div>
  );
}

function ThemeToggleButton({ theme, onToggle }: { theme: "light" | "dark"; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
    >
      {theme === "light" ? "☾" : "☀"}
    </button>
  );
}

function SplashScreen({ isLeaving }: {
  isLeaving: boolean;
}) {
  return (
    <main className={`entry-screen splash-screen${isLeaving ? " is-leaving" : ""}`} aria-label="CoolStop welcome screen">
      <div className="splash-content">
        <p className="splash-kicker"><span /> A COOLER KIND OF OUTDOOR SHELTER</p>
        <div className="splash-hero">
          <InteractiveShelterModel variant="splash" />
          <div className="splash-copy">
            <div className="splash-logo">
              <span className="brand-mark splash-brand-mark">c</span>
              <div>
                <h1 className="splash-wordmark">coolstop<span>.</span></h1>
                <p>Cooler waits. Clearer journeys.</p>
              </div>
            </div>
            <p className="splash-description">A little shade, a breath of cool air, and a better journey — right where you need it.</p>
            <div className="splash-features"><span>☀ Solar-powered</span><span>✳ Naturally cooled</span></div>
          </div>
        </div>
        <div className="splash-bottom">
          <div className="splash-progress" aria-hidden="true"><span /></div>
          <p className="splash-status">A cooler journey starts here</p>
        </div>
      </div>
      <footer className="entry-footer">Solar-powered · Rain-fed · Ad-funded</footer>
    </main>
  );
}

function AccountSelectionScreen({ theme, onToggleTheme, onOpenFaq, onSelect }: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenFaq: () => void;
  onSelect: (role: Role) => void;
}) {
  const accounts: { role: Role; label: string; icon: string; description: string }[] = [
    { role: "user", label: "User", icon: "⌖", description: "Find nearby cooling stops and check comfort readings." },
    { role: "infrastructure", label: "Infrastructure", icon: "▦", description: "View facility conditions and relevant offers." },
    { role: "operations", label: "Operations", icon: "⌁", description: "Monitor sites, assess locations, and commission stops." },
  ];

  return (
    <main className="entry-screen account-screen">
      <header className="account-header">
        <div className="brand" aria-label="CoolStop">
          <span className="brand-mark">c</span>
          <span>coolstop<span className="brand-dot">.</span></span>
        </div>
        <div className="account-header-actions">
          <FaqLink onClick={onOpenFaq} />
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
        </div>
      </header>
      <section className="account-selection">
        <p className="eyebrow">WELCOME TO COOLSTOP</p>
        <h1>Choose an account</h1>
        <p className="account-intro">Select the view that fits what you need to do.</p>
        <div className="account-choices">
          {accounts.map((account) => (
            <button type="button" className={`account-choice account-${account.role}`} key={account.role} onClick={() => onSelect(account.role)}>
              <span className="account-choice-icon" aria-hidden="true">{account.icon}</span>
              <span className="account-choice-copy"><strong>{account.label}</strong><small>{account.description}</small></span>
              <span className="account-choice-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
        <p className="account-demo-note">Demo account views · no sign-in required</p>
      </section>
      <footer className="entry-footer">Solar-powered · Rain-fed · Ad-funded</footer>
    </main>
  );
}

function PageHeading({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="heading-description">{description}</p>
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}

function StatCard({ label, value, detail, icon, tone = "orange" }: { label: string; value: string; detail: string; icon: string; tone?: string }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <div className="stat-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function UserDashboard({ infrastructures, closest, location, locationMessage, selected, selectedDistance, selectionVersion, onSelect, onLocate }: {
  infrastructures: Infrastructure[];
  closest: Infrastructure[];
  location: Coords;
  locationMessage: string;
  selected?: Infrastructure;
  selectedDistance: number;
  selectionVersion: number;
  onSelect: (id: string) => void;
  onLocate: () => void;
}) {
  return (
    <>
      <PageHeading eyebrow="YOUR COOLER COMMUTE" title="Find a cool stop." description="Discover nearby solar-powered cooling shelters and comfortable places to wait.">
        <button type="button" className="button button-outline" onClick={onLocate}><span>⌖</span> Use my location</button>
      </PageHeading>
      <p className="location-note"><span className="location-pulse" /> {locationMessage}</p>
      <div className="user-overview">
        <OpenStreetMapPanel infrastructures={infrastructures} selected={selected} location={location} onSelect={onSelect} selectionVersion={selectionVersion} />
        <SelectedStopCard item={selected} distance={selectedDistance} />
      </div>
      <section className="nearby-section">
        <div className="section-heading"><div><p className="section-kicker">CLOSE TO YOU</p><h2>Nearby cooling</h2></div><span className="muted">{closest.length} active {closest.length === 1 ? "stop" : "stops"}</span></div>
        <div className="nearby-grid">
          {closest.map((item, index) => (
            <button type="button" className={`nearby-card ${selected?.id === item.id ? "selected" : ""}`} key={item.id} onClick={() => onSelect(item.id)}>
              <span className={`nearby-number ${index === 0 ? "first" : ""}`}>{String(index + 1).padStart(2, "0")}</span>
              <span className="nearby-info"><strong>{item.name}</strong><small>{prettyFacility(item.facility_type)} · {distanceLabel(distanceMeters(location, item))}</small></span>
              <span className="arrow-mark">↗</span>
            </button>
          ))}
          {closest.length === 0 && <p className="empty-note">No commissioned cooling stops nearby yet.</p>}
        </div>
      </section>
    </>
  );
}

function SelectedStopCard({ item, distance }: { item?: Infrastructure; distance: number }) {
  if (!item) return <aside className="selected-card empty-card"><p>Choose an active cooling stop on the map.</p></aside>;
  const reading = item.telemetry;
  return (
    <aside className="selected-card" key={item.id}>
      <div className="selected-topline"><span className="status-pill active"><i /> OPEN & COOLING</span><span className="card-menu">•••</span></div>
      <div className="selected-title-row"><div className="stop-illustration">✳</div><div><h2>{item.name}</h2><p>{prettyFacility(item.facility_type)} <span className="muted">·</span> {distanceLabel(distance)}</p></div></div>
      <div className="comfort-callout"><span className="comfort-sun">☼</span><div><strong>Take a cooler break</strong><small>Cool air, shade, and a place to recharge.</small></div></div>
      <div className="selected-metrics">
        <div><span className="metric-icon orange-text">♨</span><strong>{reading ? `${reading.temperature_c.toFixed(1)}°` : "—"}</strong><small>Air temperature</small></div>
        <div><span className="metric-icon green-text">⌁</span><strong>{reading?.water_level_pct == null ? "—" : `${Math.round(reading.water_level_pct)}%`}</strong><small>Water remaining</small></div>
        <div><span className="metric-icon blue-text">☀</span><strong>{item.solar ? `${item.solar.solar_voltage_v.toFixed(1)} V` : "—"}</strong><small>Solar voltage</small></div>
      </div>
      <div className="energy-info">
        <div className="energy-icon">↗</div><div><strong>Energy collected</strong><small>{item.energy_collected_kwh == null ? "Energy meter not connected" : `${item.energy_collected_kwh.toFixed(1)} kWh today`}</small></div><span className="info-dot" title="The current solar sensor measures voltage only. Energy needs a current/energy meter.">i</span>
      </div>
      <div className="selected-foot"><span>Updated {reading ? new Date(reading.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "when sensors connect"}</span><span className="foot-crowd">◉ {reading?.crowd_level ?? "Crowd unknown"}</span></div>
      <button type="button" className="button button-dark wide-button" onClick={() => window.open(`https://maps.google.com/?q=${item.latitude},${item.longitude}`, "_blank", "noopener,noreferrer")}>Get directions <span>↗</span></button>
    </aside>
  );
}

function InteractiveShelterModel({ variant = "dashboard" }: { variant?: "dashboard" | "splash" }) {
  const [showCoolingSystem, setShowCoolingSystem] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [modelError, setModelError] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<Group | null>(null);
  const systemRef = useRef<Group | null>(null);
  const showCoolingSystemRef = useRef(showCoolingSystem);
  const autoRotateRef = useRef(autoRotate);
  const drag = useRef<{ pointerId: number; clientX: number; clientY: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};

    void import("three").then((THREE) => {
      if (cancelled || !stageRef.current) return;
      try {
        const stage = stageRef.current;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
        const cameraTarget = new THREE.Vector3(0, 1.45, 0);
        camera.position.set(6.5, 5.8, 9);
        camera.lookAt(cameraTarget);
        const cameraOffset = camera.position.clone().sub(cameraTarget);
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        stage.appendChild(renderer.domElement);

        scene.add(new THREE.HemisphereLight(0xfff6df, 0x7d8b81, 2.1));
        const sunlight = new THREE.DirectionalLight(0xfff0d7, 3.2);
        sunlight.position.set(-4, 9, 6);
        sunlight.castShadow = true;
        sunlight.shadow.mapSize.set(1024, 1024);
        scene.add(sunlight);

        const model = new THREE.Group();
        model.rotation.y = 0;
        model.scale.setScalar(variant === "splash" && !reduceMotion ? 0.01 : 1);
        scene.add(model);
        modelRef.current = model;

        const makeMaterial = (color: number, options: MeshStandardMaterialParameters = {}) =>
          new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...options });
        const addBox = (
          parent: Object3D,
          width: number,
          height: number,
          depth: number,
          surface: Material,
          x: number,
          y: number,
          z: number,
        ) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
          mesh.position.set(x, y, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        };
        const addCylinder = (
          parent: Object3D,
          radius: number,
          height: number,
          surface: Material,
          x: number,
          y: number,
          z: number,
          horizontal = false,
        ) => {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), surface);
          mesh.position.set(x, y, z);
          if (horizontal) mesh.rotation.x = Math.PI / 2;
          mesh.castShadow = true;
          parent.add(mesh);
          return mesh;
        };
        const metal = makeMaterial(0x77848c, { metalness: 0.34 });
        const roofMaterial = makeMaterial(0xe4e8e9);
        const solarMaterial = makeMaterial(0x153b65, { metalness: 0.26, roughness: 0.4 });
        const panelMaterial = makeMaterial(0xc8e0df, { transparent: true, opacity: 0.77, side: THREE.DoubleSide });
        const coolBlue = makeMaterial(0x62a8c0, { emissive: 0x153d4c, roughness: 0.42 });
        const tankMaterial = makeMaterial(0x86b79a);
        const building = new THREE.Group();
        model.add(building);

        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(24, 24),
          makeMaterial(0xf1e8d1, { roughness: 1 }),
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.13;
        ground.receiveShadow = true;
        building.add(ground);
        addBox(building, 7.4, 0.12, 4.7, makeMaterial(0xe0dccf), 0, -0.06, 0);

        for (const [x, z] of [[-2.85, -1.55], [0, -1.55], [2.85, -1.55], [-2.85, 1.55], [0, 1.55], [2.85, 1.55]]) {
          addBox(building, 0.11, 3.05, 0.11, metal, x, 1.52, z);
          addBox(building, 0.55, 0.2, 0.55, makeMaterial(0xd7d3c8), x, 0.12, z);
        }

        addBox(building, 6.8, 0.18, 4.1, roofMaterial, 0, 3.12, 0);
        addBox(building, 6.85, 0.14, 0.12, makeMaterial(0xf3a126), 0, 3.02, 2.04);
        addBox(building, 6.75, 0.07, 0.1, makeMaterial(0x8db89c), 0, 3.23, -2.02);

        for (const x of [-1.9, 0, 1.9]) {
          addBox(building, 1.68, 0.035, 1.34, solarMaterial, x, 3.23, -0.12);
          for (const offset of [-0.42, 0, 0.42]) {
            addBox(building, 0.012, 0.01, 1.3, makeMaterial(0x8eacc3), x + offset, 3.253, -0.12);
          }
          for (const offset of [-0.43, 0, 0.43]) {
            addBox(building, 1.66, 0.01, 0.012, makeMaterial(0x8eacc3), x, 3.253, -0.12 + offset);
          }
        }

        const coolingPositions = [-2.4, -1.45, -0.5, 0.5, 1.45, 2.4];
        for (const x of coolingPositions) {
          addBox(building, 0.78, 1.12, 0.1, panelMaterial, x, 1.9, 1.3);
          for (const offset of [-0.35, -0.16, 0.04, 0.24]) {
            addBox(building, 0.025, 1.02, 0.018, makeMaterial(0x9dc6cb), x + offset, 1.9, 1.37);
          }
          addBox(building, 0.81, 0.06, 0.13, makeMaterial(0xf1b942), x, 2.47, 1.31);
          addBox(building, 0.035, 1.15, 0.13, metal, x - 0.4, 1.9, 1.31);
          addBox(building, 0.035, 1.15, 0.13, metal, x + 0.4, 1.9, 1.31);

          const fanX = x;
          const fanY = 2.12;
          const fanZ = 1.38;
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.17, 0.025, 8, 24),
            makeMaterial(0x53646a),
          );
          ring.position.set(fanX, fanY, fanZ);
          building.add(ring);
          addCylinder(building, 0.14, 0.04, makeMaterial(0xf3f1e7), fanX, fanY, fanZ + 0.01, true);
          addCylinder(building, 0.035, 0.06, metal, fanX, fanY, fanZ + 0.045, true);
          for (let blade = 0; blade < 3; blade += 1) {
            const vane = addBox(
              building,
              0.045,
              0.11,
              0.015,
              coolBlue,
              fanX,
              fanY + 0.08,
              fanZ + 0.05,
            );
            vane.rotation.z = blade * ((Math.PI * 2) / 3);
          }

          for (const [dropX, dropY] of [[-0.23, 0.18], [0.24, -0.02], [-0.12, -0.22]]) {
            const drop = new THREE.Mesh(
              new THREE.SphereGeometry(0.035, 10, 8),
              makeMaterial(0x62b8df, { transparent: true, opacity: 0.75 }),
            );
            drop.position.set(x + dropX, 1.9 + dropY, 1.43);
            building.add(drop);
          }
        }

        addBox(building, 5.1, 0.12, 0.5, makeMaterial(0xc4a878), 0, 0.78, 0.45);
        for (const x of [-2.1, -0.7, 0.7, 2.1]) {
          addBox(building, 0.08, 0.62, 0.08, metal, x, 0.42, 0.45);
        }

        const coolerMaterial = makeMaterial(0xf2f1e9);
        addBox(building, 1.4, 0.62, 0.82, coolerMaterial, 0.05, 3.56, -1.08);
        for (const x of [-0.38, 0.05, 0.48]) {
          addCylinder(building, 0.16, 0.045, makeMaterial(0x444c50), x, 3.9, -1.08);
          addCylinder(building, 0.035, 0.055, makeMaterial(0xcbd1ce), x, 3.93, -1.08);
          addBox(building, 0.28, 0.34, 0.025, makeMaterial(0xe6cc83), x, 3.53, -0.655);
        }

        addBox(building, 0.96, 1.58, 0.92, tankMaterial, 3.55, 0.84, 0.94);
        addBox(building, 1.04, 0.12, 1, makeMaterial(0x7fac91), 3.55, 0.12, 0.94);
        for (const offset of [-0.34, -0.17, 0, 0.17, 0.34]) {
          addBox(building, 0.025, 1.36, 0.025, makeMaterial(0x6f9e84), 3.55 + offset, 0.84, 1.42);
        }

        const pipeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(3.15, 3.18, -1.9),
          new THREE.Vector3(3.15, 3.05, 1.85),
          new THREE.Vector3(3.35, 2.85, 1.85),
          new THREE.Vector3(3.55, 1.8, 1.4),
        ]);
        const rainPipe = new THREE.Mesh(
          new THREE.TubeGeometry(pipeCurve, 36, 0.035, 8, false),
          makeMaterial(0x73a88a),
        );
        building.add(rainPipe);
        addBox(building, 0.06, 1.45, 0.06, metal, 2.62, 0.95, 0.55);
        addBox(building, 0.42, 0.7, 0.18, makeMaterial(0x586168), 2.62, 1.72, 0.55);

        const systemHighlights = new THREE.Group();
        systemHighlights.visible = showCoolingSystemRef.current;
        model.add(systemHighlights);
        systemRef.current = systemHighlights;
        const airflowMaterial = makeMaterial(0x3db6df, {
          emissive: 0x147a9c,
          transparent: true,
          opacity: 0.8,
        });
        for (const x of [-1.7, 0, 1.7]) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x, 2.05, 1.3),
            new THREE.Vector3(x - 0.1, 2.35, 0.75),
            new THREE.Vector3(x + 0.1, 2.55, 0.2),
          ]);
          systemHighlights.add(new THREE.Mesh(
            new THREE.TubeGeometry(curve, 24, 0.025, 8, false),
            airflowMaterial,
          ));
          const arrow = new THREE.Mesh(
            new THREE.ConeGeometry(0.08, 0.2, 10),
            airflowMaterial,
          );
          arrow.position.set(x + 0.1, 2.55, 0.2);
          arrow.rotation.x = -Math.PI / 2;
          systemHighlights.add(arrow);
        }

        const resize = () => {
          const { width, height } = stage.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        resize();
        window.addEventListener("resize", resize);
        let animationTime = 0;
        let previousFrameTime: number | null = null;
        renderer.setAnimationLoop((time) => {
          const delta = previousFrameTime === null ? 0 : Math.min((time - previousFrameTime) / 1000, 0.05);
          previousFrameTime = time;
          if (variant === "splash" && !reduceMotion) {
            animationTime += delta;
            const entranceProgress = Math.min(animationTime / 0.65, 1);
            model.scale.setScalar(0.01 + 0.99 * (1 - (1 - entranceProgress) ** 3));
            if (!drag.current) {
              model.rotation.y += delta * 0.72;
              const zoom = 1 - 0.08 * (0.5 - 0.5 * Math.cos(animationTime * 1.35));
              camera.position.copy(cameraTarget).addScaledVector(cameraOffset, zoom);
              camera.lookAt(cameraTarget);
            }
          } else if (variant === "dashboard" && autoRotateRef.current && !drag.current) {
            model.rotation.y += delta * 0.72;
          }
          renderer.render(scene, camera);
        });
        setModelReady(true);

        dispose = () => {
          window.removeEventListener("resize", resize);
          renderer.setAnimationLoop(null);
          const materials = new Set<Material>();
          scene.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            object.geometry.dispose();
            for (const surface of Array.isArray(object.material) ? object.material : [object.material]) {
              materials.add(surface);
            }
          });
          materials.forEach((surface) => surface.dispose());
          renderer.dispose();
          renderer.domElement.remove();
          modelRef.current = null;
          systemRef.current = null;
        };
      } catch (error) {
        if (!cancelled) {
          setModelError(error instanceof Error ? error.message : "WebGL is unavailable.");
        }
      }
    }).catch((error: unknown) => {
      if (!cancelled) {
        setModelError(error instanceof Error ? error.message : "Could not load the 3D model.");
      }
    });

    return () => {
      cancelled = true;
      dispose();
    };
  }, [variant]);

  useEffect(() => {
    showCoolingSystemRef.current = showCoolingSystem;
    if (systemRef.current) systemRef.current.visible = showCoolingSystem;
  }, [showCoolingSystem]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const rotateModel = (amount: number) => {
    if (modelRef.current) modelRef.current.rotation.y += amount;
  };
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    drag.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveModel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId || !modelRef.current) return;
    const distanceX = event.clientX - drag.current.clientX;
    const distanceY = event.clientY - drag.current.clientY;
    drag.current.clientX = event.clientX;
    drag.current.clientY = event.clientY;
    modelRef.current.rotation.y += distanceX * 0.01;
    modelRef.current.rotation.x = Math.max(-0.45, Math.min(0.45, modelRef.current.rotation.x + distanceY * 0.008));
  };
  const stopDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  return (
    <div className={`infra-summary-art ${variant === "splash" ? "splash-model-art" : ""}${showCoolingSystem ? " system-view" : ""}`}>
      {variant === "dashboard" && (
        <div className="model-toolbar">
          <div className="model-view-switch" role="group" aria-label="Model view">
            <button type="button" aria-pressed={!showCoolingSystem} onClick={() => setShowCoolingSystem(false)}>Exterior</button>
            <button type="button" aria-pressed={showCoolingSystem} onClick={() => setShowCoolingSystem(true)}>Cooling system</button>
          </div>
          <span className="model-concept-label">ILLUSTRATIVE MODEL</span>
        </div>
      )}
      <div
        ref={stageRef}
        className="model-stage"
        role="img"
        aria-label={`Interactive 3D cooling shelter ${showCoolingSystem ? "cooling system" : "exterior"} model. Drag to orbit.`}
        onPointerDown={startDrag}
        onPointerMove={moveModel}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
      >
        {!modelReady && !modelError && <span className="model-loading">Loading 3D shelter…</span>}
        {modelError && <span className="model-error" role="alert">3D model unavailable: {modelError}</span>}
        {variant === "dashboard" && <div className="model-sun">☼</div>}
        <div className="model-system-note">{showCoolingSystem ? "Solar roof · evaporative pads · fans · water tank" : "Solar-powered, open-air cooling shelter"}</div>
      </div>
      {variant === "dashboard" && (
        <div className="model-controls">
          <span>Drag to rotate</span>
          <button
            type="button"
            className="auto-rotate-toggle"
            aria-pressed={autoRotate}
            onClick={() => setAutoRotate((enabled) => !enabled)}
          >
            Auto-rotate
          </button>
          <div>
            <button type="button" aria-label="Rotate shelter left" onClick={() => rotateModel(-Math.PI / 6)}>↶</button>
            <button type="button" aria-label="Rotate shelter right" onClick={() => rotateModel(Math.PI / 6)}>↷</button>
          </div>
        </div>
      )}
    </div>
  );
}

function InfrastructureDashboard({ infrastructures, selected, ads, adLoading, onSelect, onLocate }: {
  infrastructures: Infrastructure[];
  selected?: Infrastructure;
  ads: Advertisement[];
  adLoading: boolean;
  onSelect: (id: string) => void;
  onLocate: () => void;
}) {
  const telemetry = selected?.telemetry;
  return (
    <>
      <PageHeading eyebrow="INFRASTRUCTURE ACCOUNT" title="Your stop, at a glance." description="See the cooling experience, live readings, and offers running at this location.">
        <button type="button" className="button button-outline" onClick={onLocate}><span>⌖</span> Use my location</button>
      </PageHeading>
      <div className="infra-select-row">
        <div className="select-stop"><span className="select-stop-icon">✳</span><div><small>SELECTED INFRASTRUCTURE</small><select value={selected?.id ?? ""} onChange={(event) => onSelect(event.target.value)} aria-label="Select infrastructure">{infrastructures.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div></div>
        {selected && <span className={`status-pill ${selected.status}`}><i /> {selected.status === "active" ? "OPERATIONAL" : "PENDING"}</span>}
      </div>
      {selected && (
        <>
          <div className="infra-summary">
            <div className="infra-summary-main"><p className="section-kicker">{prettyFacility(selected.facility_type).toUpperCase()} · {selected.stop_id}</p><h2>{selected.name}</h2><p>{selected.status === "active" ? "This stop is ready to welcome people." : "Pending commissioning. This stop stays saved but is not visible to users until all checks pass."}</p><span className="coordinates">⌖ {selected.latitude.toFixed(4)}° N, {selected.longitude.toFixed(4)}° E</span></div>
            <InteractiveShelterModel />
          </div>
          <div className="section-heading infra-readings-title"><div><p className="section-kicker">LIVE READINGS</p><h2>{selected.facility_type === "cooling_shelter" ? "Shelter conditions" : "Pick-up point conditions"}</h2></div><span className="live-label"><i /> SENSOR STATUS</span></div>
          <div className="stats-grid four">
            <StatCard label="Air temperature" value={telemetry ? `${telemetry.temperature_c.toFixed(1)}°C` : "—"} detail="Inside the shelter" icon="♨" />
            {selected.facility_type === "cooling_shelter" ? (
              <>
                <StatCard label="Water remaining" value={telemetry?.water_level_pct == null ? "—" : `${Math.round(telemetry.water_level_pct)}%`} detail={telemetry?.water_level_pct != null && telemetry.water_level_pct < 20 ? "Refill recommended" : "Rain-fed tank"} icon="⌁" tone="green" />
                <StatCard label="Cooling status" value={telemetry?.cooler_on == null ? "Unknown" : telemetry.cooler_on ? "On" : "Standby"} detail={telemetry?.fault_code ? `Alert: ${telemetry.fault_code}` : "Fans and wet pads"} icon="❄" tone="blue" />
                <StatCard label="People waiting" value={telemetry?.crowd_level ?? "—"} detail="Waiting-area estimate" icon="◉" tone="yellow" />
              </>
            ) : (
              <>
                <StatCard label="People waiting" value={telemetry?.crowd_level ?? "—"} detail="Waiting-area estimate" icon="◉" tone="green" />
                <StatCard label="Solar status" value={selected.solar?.solar_status?.replaceAll("_", " ") ?? "No reading"} detail={selected.solar ? `${selected.solar.solar_voltage_v.toFixed(1)} V panel voltage` : "Panel data unavailable"} icon="☀" tone="yellow" />
                <StatCard label="Cooling status" value={telemetry?.cooler_on == null ? "Unknown" : telemetry.cooler_on ? "On" : "Standby"} detail="Pick-up / drop-off area" icon="❄" tone="blue" />
              </>
            )}
          </div>
          <div className="infra-lower-grid">
            <section className="panel ad-panel">
              <div className="section-heading"><div><p className="section-kicker">ON-SITE CAMPAIGNS</p><h2>Offers at this stop</h2></div><span className="ad-tag">AD-FUNDED</span></div>
              {adLoading ? <p className="empty-note">Finding relevant offers…</p> : ads.length === 0 ? <p className="empty-note">No active offers are running at this stop.</p> : <div className="ad-list">{ads.map((ad, index) => <article className="ad-card" key={ad.id}><div className={`ad-art art-${index % 2}`}><span>{index % 2 === 0 ? "fresh" : "local"}<br /><b>{index % 2 === 0 ? "break" : "favourite"}</b></span></div><div className="ad-copy"><span className="ad-sponsor">{ad.advertiser}</span><strong>{ad.title}</strong><p>{ad.detail}</p><small>{selected.stop_id} · {ad.relevance_score ?? 78}% audience match</small></div><button type="button" className="more-button" aria-label={`More about ${ad.title}`}>•••</button></article>)}</div>}
            </section>
            <section className="panel infra-detail-panel">
              <div className="section-heading"><div><p className="section-kicker">SYSTEM HEALTH</p><h2>At a glance</h2></div><span className={`health-symbol ${selected.status}`}>{selected.status === "active" ? "✓" : "…"}</span></div>
              <div className="health-row"><span>Site assessment · SEMAK</span><strong className="good-value">4 / 4 passed</strong></div>
              <div className="health-row"><span>Commissioning · UJI</span><strong className={selected.status === "active" ? "good-value" : "pending-value"}>{Object.values(selected.commissioning_checks).filter(Boolean).length} / 12 passed</strong></div>
              <div className="health-row"><span>Solar voltage</span><strong>{selected.solar ? `${selected.solar.solar_voltage_v.toFixed(1)} V` : "No reading"}</strong></div>
              <div className="health-row"><span>Energy collected</span><strong>{selected.energy_collected_kwh == null ? "Meter not connected" : `${selected.energy_collected_kwh.toFixed(1)} kWh`}</strong></div>
              <p className="health-footnote">Energy totals require a current or energy meter. Voltage alone cannot measure energy.</p>
            </section>
          </div>
        </>
      )}
    </>
  );
}

function OperationsDashboard({ infrastructures, onCreate, onCommission, onSelect }: {
  infrastructures: Infrastructure[];
  onCreate: () => void;
  onCommission: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const active = infrastructures.filter((item) => item.status === "active").length;
  const pending = infrastructures.length - active;
  const faults = infrastructures.filter((item) => item.telemetry?.fault_code).length;
  return (
    <>
      <PageHeading eyebrow="OPERATIONS ACCOUNT" title="CoolStop network." description="Monitor each installation and guide new stops from ground checks through commissioning.">
        <button type="button" className="button button-primary" onClick={onCreate}><span>＋</span> Add infrastructure</button>
      </PageHeading>
      <div className="stats-grid operations-stats">
        <StatCard label="Total infrastructure" value={String(infrastructures.length).padStart(2, "0")} detail="Across your network" icon="▦" />
        <StatCard label="Operational" value={String(active).padStart(2, "0")} detail="Available to the public" icon="✓" tone="green" />
        <StatCard label="Pending" value={String(pending).padStart(2, "0")} detail="Until all 12 UJI checks pass" icon="◷" tone="yellow" />
        <StatCard label="Needs attention" value={String(faults).padStart(2, "0")} detail="Sensor or service alert" icon="!" tone="red" />
      </div>
      <div className="section-heading ops-list-heading"><div><p className="section-kicker">YOUR NETWORK</p><h2>Infrastructure status</h2></div><span className="last-updated">Updated just now <span>↻</span></span></div>
      <section className="operations-list">
        <div className="ops-table-head"><span>INFRASTRUCTURE</span><span>TYPE</span><span>CONDITIONS</span><span>CHECKS</span><span>STATUS</span><span /></div>
        {infrastructures.map((item) => {
          const passed = Object.values(item.commissioning_checks).filter(Boolean).length;
          return (
            <article className="ops-row" key={item.id}>
              <button type="button" className="ops-infra-name" onClick={() => onSelect(item.id)}><span className="infra-row-icon">{item.facility_type === "cooling_shelter" ? "✳" : "⌖"}</span><span><strong>{item.name}</strong><small>{item.stop_id}</small></span></button>
              <span className="ops-type">{prettyFacility(item.facility_type)}</span>
              <span className="ops-condition">{item.telemetry ? <><b>{item.telemetry.temperature_c.toFixed(1)}°C</b><small>{item.telemetry.crowd_level} crowd</small></> : <span className="muted">No sensor data</span>}</span>
              <span className="ops-checks"><span className="mini-progress"><i style={{ width: `${(passed / UJI.length) * 100}%` }} /></span><small>{passed} / 12 UJI</small></span>
              <span className={`status-pill ${item.status}`}><i /> {item.status === "active" ? "ACTIVE" : "PENDING"}</span>
              <button type="button" className="row-action" onClick={() => onCommission(item.id)}>{item.status === "active" ? "Review" : "Continue UJI"} <span>→</span></button>
            </article>
          );
        })}
        {infrastructures.length === 0 && <p className="empty-note">No infrastructure yet. Add a stop to begin the deployment workflow.</p>}
      </section>
      <section className="workflow-banner">
        <div className="workflow-icon">⌁</div><div><span className="section-kicker">DEPLOYMENT WORKFLOW</span><h2>Check the ground. Install. Commission.</h2><p>Record site photos before work, document the installation, then complete UJI checks before opening the stop to users.</p></div><button type="button" className="button button-outline" onClick={onCreate}>Start a site <span>↗</span></button>
      </section>
    </>
  );
}

function CheckList({ checks, items, onChange, disabled = false }: {
  checks: Record<string, boolean>;
  items: ReadonlyArray<readonly [string, string]>;
  onChange: (id: string, passed: boolean) => void;
  disabled?: boolean;
}) {
  return <div className="check-list">{items.map(([id, label], index) => <label className="check-row" key={id}><input type="checkbox" checked={Boolean(checks[id])} disabled={disabled} onChange={(event) => onChange(id, event.target.checked)} /><span className="check-indicator">{checks[id] ? "✓" : String(index + 1).padStart(2, "0")}</span><span>{label}</span><small>{checks[id] ? "PASS" : "PENDING"}</small></label>)}</div>;
}

const DEPLOYMENT_STEPS = ["Stop details", "Ground check", "Installation", "Commissioning"] as const;

function InfrastructureForm({ onClose, onSave, onSaveCommissioning, onError, onSuccess }: {
  onClose: () => void;
  onSave: (item: Infrastructure) => Promise<Infrastructure>;
  onSaveCommissioning: (id: string, checks: Record<string, boolean>) => Promise<void>;
  onError: (message: string) => void;
  onSuccess: (commissioned: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [stopId, setStopId] = useState("");
  const [facility, setFacility] = useState<FacilityType>("cooling_shelter");
  const [latitude, setLatitude] = useState(ELMINA_CENTER.latitude.toFixed(6));
  const [longitude, setLongitude] = useState(ELMINA_CENTER.longitude.toFixed(6));
  const [groundChecks, setGroundChecks] = useState<Record<string, boolean>>({});
  const [groundPhotos, setGroundPhotos] = useState<string[]>([]);
  const [installationChecks, setInstallationChecks] = useState<Record<string, boolean>>({});
  const [installationPhotos, setInstallationPhotos] = useState<string[]>([]);
  const [installationDate, setInstallationDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });
  const [installationNotes, setInstallationNotes] = useState("");
  const [commissioningChecks, setCommissioningChecks] = useState<Record<string, boolean>>(
    Object.fromEntries(UJI.map(([id]) => [id, false])),
  );
  const [savedInfrastructure, setSavedInfrastructure] = useState<Infrastructure | null>(null);
  const [commissioningSaveError, setCommissioningSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  const detailsValid = Boolean(name.trim() && stopId.trim() && latitude.trim() && longitude.trim())
    && Number.isFinite(parsedLatitude) && parsedLatitude >= -90 && parsedLatitude <= 90
    && Number.isFinite(parsedLongitude) && parsedLongitude >= -180 && parsedLongitude <= 180;
  const groundPassed = SEMAK.every(([id]) => groundChecks[id]);
  const installationPassed = INSTALLATION.every(([id]) => installationChecks[id]);
  const commissioningPassed = UJI.filter(([id]) => commissioningChecks[id]).length;
  const mapLocation = {
    latitude: latitude.trim() && Number.isFinite(parsedLatitude) && parsedLatitude >= -90 && parsedLatitude <= 90
      ? parsedLatitude
      : ELMINA_CENTER.latitude,
    longitude: longitude.trim() && Number.isFinite(parsedLongitude) && parsedLongitude >= -180 && parsedLongitude <= 180
      ? parsedLongitude
      : ELMINA_CENTER.longitude,
  };
  const selectMapLocation = (location: Coords) => {
    setLatitude(location.latitude.toFixed(6));
    setLongitude(location.longitude.toFixed(6));
  };
  const canAdvance = step === 0
    ? detailsValid
    : step === 1
      ? groundPassed && groundPhotos.length > 0
      : step === 2
        ? installationPassed && installationDate !== "" && installationPhotos.length > 0
        : true;
  const createInfrastructure = (): Infrastructure => {
    const commissioned = UJI.every(([id]) => commissioningChecks[id]);
    return {
      id: crypto.randomUUID(),
      name: name.trim(),
      stop_id: stopId.trim(),
      facility_type: facility,
      latitude: Number(latitude),
      longitude: Number(longitude),
      status: commissioned ? "active" : "commissioning",
      site_assessment: groundChecks,
      commissioning_checks: commissioningChecks,
      deployment: {
        ground_photos: groundPhotos,
        installation_photos: installationPhotos,
        installation_checks: installationChecks,
        installation_date: installationDate,
        installation_notes: installationNotes.trim(),
      },
      telemetry: null,
      solar: null,
      energy_collected_kwh: null,
    };
  };
  const advance = async () => {
    if (!canAdvance || saving) return;
    if (step !== 2 || savedInfrastructure) {
      setStep((current) => current + 1);
      return;
    }
    setSaving(true);
    try {
      const saved = await onSave(createInfrastructure());
      setSavedInfrastructure(saved);
      onSuccess(false);
      setStep(3);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save this stop as pending.");
    } finally {
      setSaving(false);
    }
  };
  const changeCommissioningCheck = (id: string, passed: boolean) => {
    const updatedChecks = { ...commissioningChecks, [id]: passed };
    setCommissioningChecks(updatedChecks);
    if (!savedInfrastructure) return;
    const nextSave = saveQueue.current.then(async () => {
      await onSaveCommissioning(savedInfrastructure.id, updatedChecks);
      setCommissioningSaveError("");
    }).catch((error: unknown) => {
      setCommissioningSaveError(error instanceof Error ? error.message : "Commissioning progress could not be saved.");
    });
    saveQueue.current = nextSave;
  };
  const submit = async () => {
    if (!savedInfrastructure || saving) return;
    setSaving(true);
    const commissioned = UJI.every(([id]) => commissioningChecks[id]);
    try {
      await saveQueue.current;
      await onSaveCommissioning(savedInfrastructure.id, commissioningChecks);
      onSuccess(commissioned);
      onClose();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save commissioning progress.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title="Add a stop" subtitle="Follow each stage from site checks through installation and commissioning." onClose={onClose}>
      <form className="modal-form deployment-wizard" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <ol className="deployment-steps" aria-label="Stop deployment stages">
          {DEPLOYMENT_STEPS.map((label, index) => (
            <li key={label} className={index === step ? "current" : index < step ? "complete" : ""}>
              <button type="button" onClick={() => index < step && !savedInfrastructure && setStep(index)} disabled={index > step || Boolean(savedInfrastructure)} aria-current={index === step ? "step" : undefined}>
                <span>{index < step ? "✓" : `0${index + 1}`}</span>{label}
              </button>
            </li>
          ))}
        </ol>
        <div className="wizard-step-heading">
          <span className="wizard-step-number">0{step + 1}</span>
          <div>
            <p className="section-kicker">STAGE {step + 1} OF 4</p>
            <h3>{DEPLOYMENT_STEPS[step]}</h3>
            <p>{[
              "Register the stop and pin its location.",
              "Inspect the grounds and attach photos before any installation work.",
              "Record the completed installation and attach photo evidence.",
              "Run UJI checks. All 12 must pass before the stop is operational.",
            ][step]}</p>
          </div>
        </div>
        {step === 0 && (
          <>
            <div className="form-grid">
              <label className="form-field"><span>Infrastructure name</span><input maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. USJ 7 Cooling Shelter" /></label>
              <label className="form-field"><span>Device / stop ID</span><input maxLength={64} value={stopId} onChange={(event) => setStopId(event.target.value)} placeholder="e.g. USJ7" /></label>
              <label className="form-field"><span>Infrastructure type</span><select value={facility} onChange={(event) => setFacility(event.target.value as FacilityType)}><option value="cooling_shelter">Cooling shelter</option><option value="pickup_dropoff">Pick-up / drop-off stop</option></select></label>
              <div className="form-grid coordinates-fields">
                <label className="form-field"><span>Latitude</span><input type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="3.0547" /></label>
                <label className="form-field"><span>Longitude</span><input type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="101.5926" /></label>
              </div>
            </div>
            <OpenStreetMapPanel
              infrastructures={[]}
              location={mapLocation}
              onSelect={() => {}}
              selectionMode
              onLocationSelect={selectMapLocation}
            />
          </>
        )}
        {step === 1 && (
          <>
            <div className="checklist-block">
              <div className="checklist-title"><span className="check-step">02</span><div><strong>Ground inspection · SEMAK</strong><small>Record conditions before the installation starts.</small></div><span className="check-count">{SEMAK.filter(([id]) => groundChecks[id]).length} / 4</span></div>
              <CheckList items={SEMAK} checks={groundChecks} onChange={(id, passed) => setGroundChecks((current) => ({ ...current, [id]: passed }))} />
            </div>
            <EvidencePhotos label="Ground condition photos" photos={groundPhotos} onChange={setGroundPhotos} />
          </>
        )}
        {step === 2 && (
          <>
            <div className="form-grid installation-meta">
              <label className="form-field"><span>Installation date</span><input required type="date" value={installationDate} onChange={(event) => setInstallationDate(event.target.value)} /></label>
              <label className="form-field"><span>Installation notes <small>(optional)</small></span><input maxLength={500} value={installationNotes} onChange={(event) => setInstallationNotes(event.target.value)} placeholder="Parts replaced, access notes…" /></label>
            </div>
            <div className="checklist-block">
              <div className="checklist-title"><span className="check-step">03</span><div><strong>Installation checklist</strong><small>Confirm the stop is installed and the work area is safe.</small></div><span className="check-count">{INSTALLATION.filter(([id]) => installationChecks[id]).length} / {INSTALLATION.length}</span></div>
              <CheckList items={INSTALLATION} checks={installationChecks} onChange={(id, passed) => setInstallationChecks((current) => ({ ...current, [id]: passed }))} />
            </div>
            <EvidencePhotos label="Installation photos" photos={installationPhotos} onChange={setInstallationPhotos} />
          </>
        )}
        {step === 3 && (
          <>
            <div className="checklist-progress"><div><strong>{commissioningPassed} / 12</strong><span>UJI checks passed</span></div><span className="mini-progress"><i style={{ width: `${(commissioningPassed / UJI.length) * 100}%` }} /></span></div>
            <div className="checklist-block">
              <div className="checklist-title"><span className="check-step">04</span><div><strong>Testing & commissioning · UJI</strong><small>Only a fully passed checklist makes this stop operational.</small></div></div>
              <CheckList items={UJI} checks={commissioningChecks} onChange={changeCommissioningCheck} disabled={saving} />
            </div>
            {commissioningSaveError && <p className="evidence-error" role="alert">{commissioningSaveError} The stop remains pending until saved checks pass.</p>}
          </>
        )}
        <div className="modal-footer wizard-footer">
          <span className="modal-footnote">{step === 3 ? commissioningPassed === UJI.length ? "All checks passed — ready to open." : `Saved automatically · ${UJI.length - commissioningPassed} UJI checks remaining.` : step === 2 ? "Continuing saves the stop as Pending." : "The stop is saved as Pending after installation."}</span>
          {step === 0 ? <button type="button" className="button button-outline" onClick={onClose}>Cancel</button> : <button type="button" className="button button-outline" onClick={() => setStep((current) => current - 1)} disabled={Boolean(savedInfrastructure)}>Back</button>}
          {step < 3
            ? <button type="button" className="button button-primary" disabled={!canAdvance || saving} onClick={() => void advance()}>{saving ? "Saving…" : step === 2 ? "Save as Pending" : "Continue"} <span>→</span></button>
            : <button type="button" className="button button-primary" disabled={saving} onClick={() => void submit()}>{saving ? "Saving…" : commissioningPassed === UJI.length ? "Commission stop" : "Save & close (Pending)"}</button>}
        </div>
      </form>
    </Modal>
  );
}

function EvidencePhotos({ label, photos, onChange }: {
  label: string;
  photos: string[];
  onChange: (photos: string[]) => void;
}) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const addPhotos = async (files: FileList | null, input: HTMLInputElement) => {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (photos.length + selected.length > MAX_EVIDENCE_PHOTOS) {
      setError(`Add up to ${MAX_EVIDENCE_PHOTOS} photos for this stage.`);
      input.value = "";
      return;
    }
    setProcessing(true);
    setError("");
    try {
      const compressed = await Promise.all(selected.map(async (file) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Choose a JPG, PNG, or WebP image.");
        }
        if (file.size > 15 * 1024 * 1024) throw new Error("Each photo must be smaller than 15 MB.");
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          bitmap.close();
          throw new Error("Could not process this image in the browser.");
        }
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        return canvas.toDataURL("image/jpeg", 0.72);
      }));
      onChange([...photos, ...compressed]);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not process the selected photo.");
    } finally {
      setProcessing(false);
      input.value = "";
    }
  };
  return (
    <section className="evidence-photos">
      <div className="evidence-heading"><div><strong>{label}</strong><small>Required · JPG, PNG, or WebP · up to {MAX_EVIDENCE_PHOTOS}</small></div><span>{photos.length} / {MAX_EVIDENCE_PHOTOS}</span></div>
      <label className={`evidence-upload${processing ? " is-processing" : ""}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={processing || photos.length >= MAX_EVIDENCE_PHOTOS} onChange={(event) => void addPhotos(event.currentTarget.files, event.currentTarget)} />
        <span aria-hidden="true">{processing ? "◌" : "＋"}</span><strong>{processing ? "Preparing photos…" : "Add photo evidence"}</strong><small>Images are resized for browser storage.</small>
      </label>
      {photos.length > 0 && <div className="evidence-gallery">{photos.map((photo, index) => <figure key={`${index}-${photo.slice(0, 24)}`}><img src={photo} alt={`${label} ${index + 1}`} /><button type="button" onClick={() => onChange(photos.filter((_, photoIndex) => photoIndex !== index))} aria-label={`Remove photo ${index + 1}`}>×</button></figure>)}</div>}
      {error && <p className="evidence-error" role="alert">{error}</p>}
    </section>
  );
}

function CommissioningForm({ infrastructure, onClose, onSave, onError, onSuccess }: {
  infrastructure: Infrastructure;
  onClose: () => void;
  onSave: (id: string, checks: Record<string, boolean>) => Promise<void>;
  onError: (message: string) => void;
  onSuccess: () => void;
}) {
  const [checks, setChecks] = useState(infrastructure.commissioning_checks);
  const [saving, setSaving] = useState(false);
  const passed = UJI.filter(([id]) => checks[id]).length;
  const changeCheck = (id: string, value: boolean) => setChecks((current) => ({ ...current, [id]: value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(infrastructure.id, checks);
      onSuccess();
      onClose();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save commissioning checks.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title="Testing & commissioning · UJI" subtitle={`${infrastructure.name} · All 12 checks need a pass mark to activate this stop.`} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <div className="checklist-progress"><div><strong>{passed} / 12</strong><span>checks passed</span></div><span className="mini-progress"><i style={{ width: `${(passed / 12) * 100}%` }} /></span></div>
        <DeploymentEvidenceSummary evidence={infrastructure.deployment} siteChecks={infrastructure.site_assessment} />
        <CheckList items={UJI} checks={checks} onChange={changeCheck} />
        <div className="modal-footer"><span className="modal-footnote">{passed === 12 ? "Ready to open to users." : `${12 - passed} checks remaining`}</span><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : passed === 12 ? "Pass & activate" : "Save progress"}</button></div>
      </form>
    </Modal>
  );
}

function DeploymentEvidenceSummary({ evidence, siteChecks }: {
  evidence?: DeploymentEvidence;
  siteChecks: Record<string, boolean>;
}) {
  if (!evidence) return null;
  const groundPassed = SEMAK.filter(([id]) => siteChecks[id]).length;
  const installationPassed = INSTALLATION.filter(([id]) => evidence.installation_checks[id]).length;
  return (
    <details className="deployment-evidence-summary">
      <summary><strong>Site & installation evidence</strong><span>{evidence.installation_date} · {evidence.ground_photos.length + evidence.installation_photos.length} photos</span></summary>
      <div className="deployment-evidence-content">
        <section>
          <strong>Ground inspection · {groundPassed} / {SEMAK.length} passed</strong>
          <div className="evidence-gallery">{evidence.ground_photos.map((photo, index) => <figure key={index}><img src={photo} alt={`Ground condition evidence ${index + 1}`} /></figure>)}</div>
        </section>
        <section>
          <strong>Installation · {installationPassed} / {INSTALLATION.length} checks · {evidence.installation_date}</strong>
          {evidence.installation_notes && <p>{evidence.installation_notes}</p>}
          <div className="evidence-gallery">{evidence.installation_photos.map((photo, index) => <figure key={index}><img src={photo} alt={`Installation evidence ${index + 1}`} /></figure>)}</div>
        </section>
      </div>
    </details>
  );
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = ""; };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><div className="modal-heading"><div><p className="eyebrow">COOLSTOP OPERATIONS</p><h2 id="modal-heading">{title}</h2><p>{subtitle}</p></div><button type="button" className="modal-close" onClick={onClose} aria-label="Close dialog">×</button></div>{children}</section></div>;
}

export default App;
