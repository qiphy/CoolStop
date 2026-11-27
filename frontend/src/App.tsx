import { useEffect, useMemo, useState } from "react";
import OpenStreetMapPanel from "./OpenStreetMapPanel";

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

type Role = "user" | "infrastructure" | "operations";
type FacilityType = "cooling_shelter" | "pickup_dropoff";
type Coords = { latitude: number; longitude: number };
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

function readLocalInfrastructure(): Infrastructure[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem("coolstop-infrastructure") ?? "[]");
    return Array.isArray(stored) ? (stored as Infrastructure[]) : [];
  } catch {
    return [];
  }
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
  const [entryScreen, setEntryScreen] = useState<"splash" | "splash-exit" | "account-selection" | "dashboard">("splash");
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
    const timer = window.setTimeout(() => setEntryScreen("splash-exit"), 1250);
    return () => window.clearTimeout(timer);
  }, [entryScreen]);

  useEffect(() => {
    if (entryScreen !== "splash-exit") return;
    const timer = window.setTimeout(() => setEntryScreen("account-selection"), 800);
    return () => window.clearTimeout(timer);
  }, [entryScreen]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const result = await request<{ items: Infrastructure[] }>("/infrastructures");
        if (cancelled) return;
        const localItems = readLocalInfrastructure();
        const merged = [...result.items, ...localItems.filter((local) => !result.items.some((remote) => remote.id === local.id))];
        setInfrastructures(merged.length ? merged : demoInfrastructure);
        setUsingDemoData(merged.length === 0);
        setApiStatus("connected");
      } catch {
        if (cancelled) return;
        const localItems = readLocalInfrastructure();
        const merged = [...localItems, ...demoInfrastructure.filter((demo) => !localItems.some((local) => local.id === demo.id))];
        setInfrastructures(merged);
        setUsingDemoData(true);
        setApiStatus("offline");
      }
    };
    void load();
    return () => {
      cancelled = true;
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

  const saveInfrastructure = async (item: Infrastructure) => {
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
      setInfrastructures((current) => [saved, ...current.filter((entry) => !entry.demo)]);
      setUsingDemoData(false);
      setSelectedId(saved.id);
      return;
    }
    const saved = [item, ...readLocalInfrastructure()];
    localStorage.setItem("coolstop-infrastructure", JSON.stringify(saved));
    setInfrastructures((current) => [item, ...current.filter((entry) => entry.id !== item.id)]);
    setSelectedId(item.id);
  };

  const saveCommissioning = async (id: string, checks: Record<string, boolean>) => {
    const current = infrastructures.find((item) => item.id === id);
    if (!current) return;
    if (!current.demo && apiStatus === "connected") {
      const updated = await request<Infrastructure>(`/infrastructures/${id}/commissioning`, {
        method: "PUT",
        body: JSON.stringify({ checks }),
      });
      setInfrastructures((items) => items.map((item) => (item.id === id ? updated : item)));
      return;
    }
    const updated = { ...current, commissioning_checks: checks, status: UJI.every(([key]) => checks[key]) ? "active" as const : "commissioning" as const };
    setInfrastructures((items) => items.map((item) => (item.id === id ? updated : item)));
    if (!current.demo) {
      const local = readLocalInfrastructure().map((item) => (item.id === id ? updated : item));
      localStorage.setItem("coolstop-infrastructure", JSON.stringify(local));
    }
  };

  if (entryScreen === "splash" || entryScreen === "splash-exit") {
    return <SplashScreen isLeaving={entryScreen === "splash-exit"} />;
  }
  if (entryScreen === "account-selection") {
    return <AccountSelectionScreen theme={theme} onToggleTheme={toggleTheme} onSelect={chooseAccount} />;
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
          <ThemeToggleButton theme={theme} onToggle={toggleTheme} />
          <span className="avatar" aria-hidden="true">{role === "user" ? "U" : role === "infrastructure" ? "I" : "O"}</span>
        </div>
      </header>

      <main className="main-content">
        {(apiStatus === "offline" || usingDemoData) && (
          <div className="demo-banner">
            <span className="banner-icon">i</span>
            <span>{apiStatus === "offline" ? "Preview mode · showing sample stops. Start the CoolStop API to sync live infrastructure and sensor data." : "Preview mode · no infrastructure is registered yet, so sample stops are shown."}</span>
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
          onError={(message) => setNotice(message)}
          onSuccess={() => setNotice("Infrastructure created. Complete all 12 UJI checks before it appears as active for users.")}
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

function SplashScreen({ isLeaving }: { isLeaving: boolean }) {
  return (
    <main className={`entry-screen splash-screen${isLeaving ? " is-leaving" : ""}`} aria-label="CoolStop welcome screen">
      <div className="splash-content">
        <div className="splash-logo">
          <span className="brand-mark splash-brand-mark">c</span>
          <div>
            <h1 className="splash-wordmark">coolstop<span>.</span></h1>
            <p>Cooler waits. Clearer journeys.</p>
          </div>
        </div>
        <div className="splash-progress" aria-hidden="true"><span /></div>
        <p className="splash-status">A cooler journey starts here</p>
      </div>
      <footer className="entry-footer">Solar-powered · Rain-fed · Ad-funded</footer>
    </main>
  );
}

function AccountSelectionScreen({ theme, onToggleTheme, onSelect }: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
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
        <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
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
        {selected && <span className={`status-pill ${selected.status}`}><i /> {selected.status === "active" ? "OPERATIONAL" : "COMMISSIONING"}</span>}
      </div>
      {selected && (
        <>
          <div className="infra-summary">
            <div className="infra-summary-main"><p className="section-kicker">{prettyFacility(selected.facility_type).toUpperCase()} · {selected.stop_id}</p><h2>{selected.name}</h2><p>{selected.status === "active" ? "This stop is ready to welcome people." : "Commissioning checks are in progress. This stop is not visible to users yet."}</p><span className="coordinates">⌖ {selected.latitude.toFixed(4)}° N, {selected.longitude.toFixed(4)}° E</span></div>
            <div className="infra-summary-art"><span className="art-sun">☼</span><div className="art-shelter"><span /><i /><i /><i /></div><div className="art-ground" /></div>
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
  const commissioning = infrastructures.length - active;
  const faults = infrastructures.filter((item) => item.telemetry?.fault_code).length;
  return (
    <>
      <PageHeading eyebrow="OPERATIONS ACCOUNT" title="CoolStop network." description="Monitor each installation, manage site readiness, and commission new cooling stops.">
        <button type="button" className="button button-primary" onClick={onCreate}><span>＋</span> Add infrastructure</button>
      </PageHeading>
      <div className="stats-grid operations-stats">
        <StatCard label="Total infrastructure" value={String(infrastructures.length).padStart(2, "0")} detail="Across your network" icon="▦" />
        <StatCard label="Operational" value={String(active).padStart(2, "0")} detail="Available to the public" icon="✓" tone="green" />
        <StatCard label="Commissioning" value={String(commissioning).padStart(2, "0")} detail="Awaiting UJI checks" icon="◷" tone="yellow" />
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
              <span className={`status-pill ${item.status}`}><i /> {item.status === "active" ? "ACTIVE" : "COMMISSIONING"}</span>
              <button type="button" className="row-action" onClick={() => onCommission(item.id)}>{item.status === "active" ? "Review" : "Complete UJI"} <span>→</span></button>
            </article>
          );
        })}
        {infrastructures.length === 0 && <p className="empty-note">No infrastructure yet. Add a stop to begin site assessment.</p>}
      </section>
      <section className="workflow-banner">
        <div className="workflow-icon">⌁</div><div><span className="section-kicker">DEPLOYMENT WORKFLOW</span><h2>SEMAK first. UJI before opening.</h2><p>Every site passes 4 assessment checks before creation. Complete all 12 commissioning checks to make it visible to users.</p></div><button type="button" className="button button-outline" onClick={onCreate}>Start a site <span>↗</span></button>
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

function InfrastructureForm({ onClose, onSave, onError, onSuccess }: {
  onClose: () => void;
  onSave: (item: Infrastructure) => Promise<void>;
  onError: (message: string) => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [stopId, setStopId] = useState("");
  const [facility, setFacility] = useState<FacilityType>("cooling_shelter");
  const [latitude, setLatitude] = useState(ELMINA_CENTER.latitude.toFixed(6));
  const [longitude, setLongitude] = useState(ELMINA_CENTER.longitude.toFixed(6));
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const semakPassed = SEMAK.every(([id]) => checks[id]);
  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  const mapLocation = {
    latitude: latitude.trim() && Number.isFinite(parsedLatitude) && parsedLatitude >= -90 && parsedLatitude <= 90
      ? parsedLatitude
      : ELMINA_CENTER.latitude,
    longitude: longitude.trim() && Number.isFinite(parsedLongitude) && parsedLongitude >= -180 && parsedLongitude <= 180
      ? parsedLongitude
      : ELMINA_CENTER.longitude,
  };
  const changeCheck = (id: string, passed: boolean) => setChecks((current) => ({ ...current, [id]: passed }));
  const selectMapLocation = (location: Coords) => {
    setLatitude(location.latitude.toFixed(6));
    setLongitude(location.longitude.toFixed(6));
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!semakPassed) return;
    setSaving(true);
    const item: Infrastructure = {
      id: `local-${crypto.randomUUID()}`,
      name: name.trim(),
      stop_id: stopId.trim(),
      facility_type: facility,
      latitude: Number(latitude),
      longitude: Number(longitude),
      status: "commissioning",
      site_assessment: Object.fromEntries(SEMAK.map(([id]) => [id, true])),
      commissioning_checks: Object.fromEntries(UJI.map(([id]) => [id, false])),
      telemetry: null,
      solar: null,
      energy_collected_kwh: null,
    };
    try {
      await onSave(item);
      onSuccess();
      onClose();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not create infrastructure.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title="Add infrastructure" subtitle="Complete the site assessment before moving to installation." onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <div className="form-grid">
          <label className="form-field"><span>Infrastructure name</span><input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. USJ 7 Cooling Shelter" /></label>
          <label className="form-field"><span>Device / stop ID</span><input required maxLength={64} value={stopId} onChange={(event) => setStopId(event.target.value)} placeholder="e.g. USJ7" /></label>
          <label className="form-field"><span>Infrastructure type</span><select value={facility} onChange={(event) => setFacility(event.target.value as FacilityType)}><option value="cooling_shelter">Construction shelter</option><option value="pickup_dropoff">Pick-up / drop-off stop</option></select></label>
          <div className="form-grid coordinates-fields">
            <label className="form-field"><span>Latitude</span><input required type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="3.0547" /></label>
            <label className="form-field"><span>Longitude</span><input required type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="101.5926" /></label>
          </div>
        </div>
        <OpenStreetMapPanel
          infrastructures={[]}
          location={mapLocation}
          onSelect={() => {}}
          selectionMode
          onLocationSelect={selectMapLocation}
        />
        <div className="checklist-block"><div className="checklist-title"><span className="check-step">01</span><div><strong>Site Assessment · SEMAK</strong><small>All four must pass before an installation is created.</small></div><span className="check-count">{SEMAK.filter(([id]) => checks[id]).length} / 4</span></div><CheckList items={SEMAK} checks={checks} onChange={changeCheck} /></div>
        <div className="modal-footer"><span className="modal-footnote">UJI commissioning follows installation.</span><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={!semakPassed || saving}>{saving ? "Creating…" : "Create site"}</button></div>
      </form>
    </Modal>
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
        <CheckList items={UJI} checks={checks} onChange={changeCheck} />
        <div className="modal-footer"><span className="modal-footnote">{passed === 12 ? "Ready to open to users." : `${12 - passed} checks remaining`}</span><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : passed === 12 ? "Pass & activate" : "Save progress"}</button></div>
      </form>
    </Modal>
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
