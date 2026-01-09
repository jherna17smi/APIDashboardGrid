// ===============
// Helpers
// ===============
const $ = (sel) => document.querySelector(sel);

function setStatus(key, { type = "idle", message = "" } = {}) {
  const el = document.querySelector(`[data-status="${key}"]`);
  if (!el) return;
  el.classList.remove("loading", "error");
  if (type === "loading") el.classList.add("loading");
  if (type === "error") el.classList.add("error");
  el.textContent = message;
}

async function fetchJSON(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
  }
  return res.json();
}

function yearFooter() {
  $("#year").textContent = new Date().getFullYear();
}

// ===============
// 1) Dog
// ===============
async function loadDog() {
  try {
    setStatus("dog", { type: "loading", message: "Loading dog..." });
    const data = await fetchJSON("https://dog.ceo/api/breeds/image/random");
    console.log("DOG API:", data);
    $("#dogImg").src = data.message;
    setStatus("dog", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("dog", { type: "error", message: "Failed to load dog 🥲" });
  }
}

// ===============
// 2) Cat
// ===============
async function loadCat() {
  try {
    setStatus("cat", { type: "loading", message: "Loading cat..." });
    const data = await fetchJSON("https://api.thecatapi.com/v1/images/search");
    console.log("CAT API:", data);
    $("#catImg").src = data?.[0]?.url || "";
    setStatus("cat", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("cat", { type: "error", message: "Failed to load cat 🥲" });
  }
}

// ===============
// 3) Weather (Open-Meteo)
// Uses geocoding -> lat/lon -> forecast
// ===============
function weatherCodeToText(code) {
  // Simple labels (enough for UI)
  const map = new Map([
    [0, "Clear sky"],
    [1, "Mainly clear"],
    [2, "Partly cloudy"],
    [3, "Overcast"],
    [45, "Fog"],
    [48, "Depositing rime fog"],
    [51, "Light drizzle"],
    [53, "Moderate drizzle"],
    [55, "Dense drizzle"],
    [61, "Slight rain"],
    [63, "Moderate rain"],
    [65, "Heavy rain"],
    [71, "Slight snow"],
    [73, "Moderate snow"],
    [75, "Heavy snow"],
    [80, "Rain showers"],
    [81, "Moderate showers"],
    [82, "Violent showers"],
    [95, "Thunderstorm"],
  ]);
  return map.get(code) ?? `Code ${code}`;
}

async function loadWeather(city) {
  try {
    setStatus("weather", { type: "loading", message: "Finding city..." });

    // 1) Geocode city name -> lat/lon
    const geo = await fetchJSON(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );
    console.log("WEATHER GEO:", geo);

    const place = geo?.results?.[0];
    if (!place) throw new Error("City not found");

    const { latitude, longitude, name, country } = place;

    // 2) Forecast current weather
    setStatus("weather", { type: "loading", message: "Loading weather..." });

    const forecast = await fetchJSON(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m,weather_code&temperature_unit=fahrenheit&wind_speed_unit=mph`
    );
    console.log("WEATHER FORECAST:", forecast);

    const current = forecast.current;
    $("#weatherTemp").textContent = `${current.temperature_2m}°F`;
    $("#weatherWind").textContent = `${current.wind_speed_10m} mph`;
    $("#weatherCode").textContent = `${weatherCodeToText(current.weather_code)} • ${name}, ${country}`;

    setStatus("weather", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    $("#weatherTemp").textContent = `--`;
    $("#weatherWind").textContent = `--`;
    $("#weatherCode").textContent = `--`;
    setStatus("weather", { type: "error", message: "Weather failed (check city spelling) 🥲" });
  }
}

// ===============
// 4) Currency (open.er-api.com)
// ===============
async function loadFX(from, to) {
  try {
    setStatus("fx", { type: "loading", message: "Loading exchange rate..." });

    const data = await fetchJSON(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`);
    console.log("FX API:", data);

    const rate = data?.rates?.[to];
    if (!rate) throw new Error("Rate not found");

    $("#fxRate").textContent = `1 ${from} = ${rate.toFixed(4)} ${to}`;
    $("#fxStamp").textContent = `Last updated: ${data.time_last_update_utc || "Unknown"}`;

    setStatus("fx", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    $("#fxRate").textContent = `--`;
    $("#fxStamp").textContent = `Last updated: --`;
    setStatus("fx", { type: "error", message: "Currency failed 🥲" });
  }
}

// ===============
// 5) TMDB (key required)
// We'll store key in localStorage.
// ===============
const TMDB_KEY_STORAGE = "tmdb_api_key";

function getTMDBKey() {
  return localStorage.getItem(TMDB_KEY_STORAGE) || "";
}

function saveTMDBKey(key) {
  localStorage.setItem(TMDB_KEY_STORAGE, key.trim());
}

async function loadTMDBTrending() {
  const key = getTMDBKey();
  const list = $("#tmdbList");
  list.innerHTML = "";

  if (!key) {
    setStatus("tmdb", { type: "error", message: "TMDB needs an API key. Paste it above and click Save." });
    return;
  }

  try {
    setStatus("tmdb", { type: "loading", message: "Loading trending movies..." });

    const data = await fetchJSON(
      `https://api.themoviedb.org/3/trending/movie/week?api_key=${encodeURIComponent(key)}`
    );
    console.log("TMDB:", data);

    const results = (data.results || []).slice(0, 5);

    if (!results.length) {
      list.innerHTML = `<li>No trending movies found.</li>`;
    } else {
      for (const m of results) {
        const li = document.createElement("li");
        li.innerHTML = `
          <div class="title">${m.title || "Untitled"} <span class="desc">(${(m.release_date || "----").slice(0,4)})</span></div>
          <div class="desc">⭐ ${Number(m.vote_average || 0).toFixed(1)} • ${m.overview ? m.overview.slice(0, 120) + (m.overview.length > 120 ? "…" : "") : "No overview."}</div>
        `;
        list.appendChild(li);
      }
    }

    setStatus("tmdb", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("tmdb", { type: "error", message: "TMDB failed (is your key valid?) 🥲" });
  }
}

// ===============
// 6) GitHub user
// ===============
async function loadGitHubUser(username) {
  try {
    setStatus("gh", { type: "loading", message: "Loading GitHub profile..." });

    const data = await fetchJSON(`https://api.github.com/users/${encodeURIComponent(username)}`);
    console.log("GITHUB:", data);

    $("#ghAvatar").src = data.avatar_url;
    $("#ghName").textContent = data.name || data.login;
    $("#ghBio").textContent = data.bio || "No bio.";
    $("#ghRepos").textContent = `Repos: ${data.public_repos ?? "--"}`;
    $("#ghFollowers").textContent = `Followers: ${data.followers ?? "--"}`;
    $("#ghLink").href = data.html_url;

    setStatus("gh", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("gh", { type: "error", message: "GitHub user not found 🥲" });
  }
}

// ===============
// 7) JokeAPI
// ===============
async function loadJoke() {
  try {
    setStatus("joke", { type: "loading", message: "Loading joke..." });

    const data = await fetchJSON("https://v2.jokeapi.dev/joke/Any?safe-mode");
    console.log("JOKE:", data);

    let text = "";
    if (data.type === "single") text = data.joke;
    if (data.type === "twopart") text = `${data.setup}\n\n${data.delivery}`;

    $("#jokeText").textContent = text || "No joke received.";
    $("#jokeMeta").textContent = `Category: ${data.category || "Unknown"}`;

    setStatus("joke", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("joke", { type: "error", message: "Joke failed 🥲" });
  }
}

// ===============
// 8) RandomUser.me
// ===============
async function loadRandomUser() {
  try {
    setStatus("ru", { type: "loading", message: "Loading random user..." });

    const data = await fetchJSON("https://randomuser.me/api/");
    console.log("RANDOM USER:", data);

    const u = data?.results?.[0];
    if (!u) throw new Error("No user");

    $("#ruAvatar").src = u.picture?.large || "";
    $("#ruName").textContent = `${u.name?.first || ""} ${u.name?.last || ""}`.trim() || "Unknown";
    $("#ruEmail").textContent = u.email || "--";
    $("#ruLocation").textContent = `${u.location?.city || ""}, ${u.location?.country || ""}`.replace(/^,\s*/, "") || "--";

    setStatus("ru", { type: "idle", message: "Done ✅" });
  } catch (err) {
    console.error(err);
    setStatus("ru", { type: "error", message: "Random user failed 🥲" });
  }
}

// ===============
// Wire up UI events
// ===============
document.addEventListener("click", (e) => {
  const action = e.target?.dataset?.action;
  if (!action) return;

  if (action === "dog-refresh") loadDog();
  if (action === "cat-refresh") loadCat();

  if (action === "weather-refresh") loadWeather($("#weatherCity").value.trim() || "New York");
  if (action === "weather-search") loadWeather($("#weatherCity").value.trim() || "New York");

  if (action === "fx-refresh") loadFX($("#fxFrom").value, $("#fxTo").value);
  if (action === "fx-convert") loadFX($("#fxFrom").value, $("#fxTo").value);

  if (action === "tmdb-savekey") {
    const key = $("#tmdbKey").value.trim();
    saveTMDBKey(key);
    setStatus("tmdb", { type: "idle", message: "Key saved ✅ (stored in localStorage)" });
    loadTMDBTrending();
  }
  if (action === "tmdb-refresh") loadTMDBTrending();

  if (action === "gh-refresh") loadGitHubUser($("#ghUser").value.trim() || "octocat");
  if (action === "gh-search") loadGitHubUser($("#ghUser").value.trim() || "octocat");

  if (action === "joke-refresh") loadJoke();
  if (action === "ru-refresh") loadRandomUser();
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;

  // Allow Enter to trigger searches in inputs
  const active = document.activeElement;
  if (active?.id === "weatherCity") loadWeather(active.value.trim() || "New York");
  if (active?.id === "ghUser") loadGitHubUser(active.value.trim() || "octocat");
});

// ===============
// Init
// ===============
function init() {
  yearFooter();

  // Pre-fill TMDB key input from localStorage
  $("#tmdbKey").value = getTMDBKey();

  loadDog();
  loadCat();
  loadWeather($("#weatherCity").value);
  loadFX($("#fxFrom").value, $("#fxTo").value);
  loadTMDBTrending(); // will show "needs key" until provided
  loadGitHubUser($("#ghUser").value);
  loadJoke();
  loadRandomUser();
}

init();
