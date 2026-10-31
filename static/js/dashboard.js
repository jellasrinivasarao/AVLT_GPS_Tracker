
/* =========================================================
   AVLT GPS TRACKER
   File: static/js/dashboard.js

   API:
   /api/gps/live
   /api/gps/vehicle/<vehicle_number>
   /api/gps/reverse-geocode?lat=...&lon=...

   Features:
   1. Live vehicle map focused on Odisha
   2. Vehicle status markers
   3. Total / continuous / delayed vehicle counts
   4. Vehicle search
   5. Reset search
   6. Vehicle details in plain text
   7. Reverse geocoding using Flask backend
   8. Complete vehicle information in marker popup
   9. Automatic refresh every 30 seconds
========================================================= */


/* =========================================================
   1. CONFIGURATION
========================================================= */

const API = {
    live: "/api/gps/live",
    vehicle: "/api/gps/vehicle/",
    reverseGeocode: "/api/gps/reverse-geocode"
};

const REPORT_API = {
    total: "/api/gps/report/total",
    continuous: "/api/gps/report/continuous",
    intermittent: "/api/gps/report/intermittent"
};



const CONFIG = {
    mapCenter: [20.50, 84.50],
    mapZoom: 7,
    vehicleMapZoom: 15,
    refreshInterval: 30000
};


/* =========================================================
   2. GLOBAL VARIABLES
========================================================= */
let currentReportRecords = [];
let currentReportTitle = "";

let liveMap = null;
let vehicleMap = null;

let liveMarkers = null;
let vehicleMarker = null;

let currentVehicleDetails = null;
let refreshTimer = null;

let liveVehicleData = [];


/* =========================================================
   3. COMMON HELPER FUNCTIONS
========================================================= */

function getElement(id) {
    return document.getElementById(id);
}


function setText(id, value) {

    const element = getElement(id);

    if (element) {
        element.textContent =
            value === null ||
            value === undefined ||
            value === ""
                ? "-"
                : String(value);
    }
}


function showMessage(message, color = "#647d98") {

    const element = getElement("searchMessage");

    if (!element) return;

    element.textContent = message;
    element.style.color = color;
}


function showMapMessage(message) {

    const element = getElement("mapMessage");

    if (element) {
        element.textContent = message;
    }
}


function escapeHTML(value) {

    return String(value ?? "-").replace(
        /[&<>"']/g,
        function (character) {

            const characters = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return characters[character];
        }
    );
}


function formatNumber(value) {

    const number = Number(value);

    return Number.isFinite(number)
        ? number.toLocaleString("en-IN")
        : "0";
}


/* =========================================================
   4. FETCH JSON

   Handles both successful and unsuccessful API responses.
========================================================= */

async function fetchJSON(url) {

    const response = await fetch(url, {
        method: "GET",
        headers: {
            "Accept": "application/json"
        },
        cache: "no-store"
    });

    let result;

    try {
        result = await response.json();
    }
    catch (error) {
        throw new Error(
            "Invalid JSON response received from server."
        );
    }

    if (!response.ok) {

        throw new Error(
            result.message ||
            result.error ||
            `Server error: ${response.status}`
        );
    }

    return result;
}


/* =========================================================
   5. VEHICLE FIELD HELPERS
========================================================= */

function getVehicleNumber(vehicle) {

    return (
        vehicle?.Vehicle ??
        vehicle?.vehicle ??
        vehicle?.vehicle_number ??
        vehicle?.VehicleNumber ??
        vehicle?.vehicleno ??
        vehicle?.Vehidno ??
        "-"
    );
}


function getLatitude(vehicle) {

    const value =
        vehicle?.Latitude ??
        vehicle?.latitude ??
        vehicle?.lat;

    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {
        return null;
    }

    const latitude = Number(value);

    return Number.isFinite(latitude)
        ? latitude
        : null;
}


function getLongitude(vehicle) {

    const value =
        vehicle?.Longitude ??
        vehicle?.longitude ??
        vehicle?.lon ??
        vehicle?.lng;

    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {
        return null;
    }

    const longitude = Number(value);

    return Number.isFinite(longitude)
        ? longitude
        : null;
}


function getVehicleType(vehicle) {

    return (
        vehicle?.["Vehicle Type"] ??
        vehicle?.vehicle_type ??
        vehicle?.VehicleType ??
        vehicle?.vehicletype ??
        "-"
    );
}


function getLastUpdated(vehicle) {

    return (
        vehicle?.["Last Updated"] ??
        vehicle?.last_updated ??
        vehicle?.LastUpdated ??
        vehicle?.lastUpdated ??
        "-"
    );
}


function getTimeValue(vehicle) {

    return (
        vehicle?.["Time In Minutes"] ??
        vehicle?.time_in_minutes ??
        vehicle?.TimeInMinutes ??
        vehicle?.timeMinutes ??
        "-"
    );
}


/* =========================================================
   6. TIME CONVERSION

   Supports:
   00:00:10
   00:03:25
   0:00:29
   00:03
   Numeric minute values
========================================================= */

function parseTimeInMinutes(value) {

    if (value === null || value === undefined) {
        return 999999;
    }

    if (typeof value === "number") {
        return value;
    }

    const text = String(value).trim();

    if (!text) {
        return 999999;
    }

    if (text.includes(":")) {

        const parts = text.split(":").map(Number);

        if (
            parts.some(function (part) {
                return !Number.isFinite(part);
            })
        ) {
            return 999999;
        }

        if (parts.length === 3) {

            return (
                parts[0] * 60 +
                parts[1] +
                parts[2] / 60
            );
        }

        if (parts.length === 2) {

            return (
                parts[0] +
                parts[1] / 60
            );
        }

        return 999999;
    }

    const number = Number(text);

    return Number.isFinite(number)
        ? number
        : 999999;
}


function getMarkerColor(vehicle) {

    const minutes = parseTimeInMinutes(
        getTimeValue(vehicle)
    );

    return minutes <= 3
        ? "#00b982"
        : "#ef5350";
}


/* =========================================================
   7. NORMALIZE API RESPONSE

   IMPORTANT:
   Your vehicle API returns:

   {
       "success": true,
       "vehicle": {
           "Vehicle": "od02dl4945",
           "Latitude": "21.9141",
           "Longitude": "86.77216"
       }
   }

   Therefore, response.vehicle must be handled first.
========================================================= */

function getResponseData(response) {

    if (response?.data !== undefined) {
        return response.data;
    }

    if (response?.result !== undefined) {
        return response.result;
    }

    return response;
}


function getVehicleArray(response) {

    // Your Flask vehicle API response:
    // { success: true, vehicle: {...} }

    if (response?.vehicle !== undefined) {

        if (Array.isArray(response.vehicle)) {
            return response.vehicle;
        }

        if (
            response.vehicle &&
            typeof response.vehicle === "object"
        ) {
            return [response.vehicle];
        }
    }

    const data = getResponseData(response);

    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data?.vehicles)) {
        return data.vehicles;
    }

    if (Array.isArray(data?.vehicle_details)) {
        return data.vehicle_details;
    }

    if (Array.isArray(data?.vehicleDetails)) {
        return data.vehicleDetails;
    }

    if (Array.isArray(data?.rows)) {
        return data.rows;
    }

    if (Array.isArray(response?.vehicles)) {
        return response.vehicles;
    }

    // Single vehicle object
    if (
        data &&
        typeof data === "object" &&
        (
            data.Vehicle !== undefined ||
            data.vehicle_number !== undefined ||
            data.Latitude !== undefined ||
            data.latitude !== undefined
        )
    ) {
        return [data];
    }

    return [];
}


/* =========================================================
   8. INITIALIZE MAIN LIVE MAP
========================================================= */

function initializeLiveMap() {

    if (liveMap) return;

    const mapElement = getElement("liveMap");

    if (!mapElement) return;

    if (typeof L === "undefined") {

        showMapMessage(
            "Leaflet map library is not loaded."
        );

        return;
    }

    liveMap = L.map("liveMap", {
        zoomControl: true
    }).setView(
        CONFIG.mapCenter,
        CONFIG.mapZoom
    );

    L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    ).addTo(liveMap);

    liveMarkers = L.layerGroup().addTo(liveMap);

    setTimeout(function () {

        if (liveMap) {
            liveMap.invalidateSize();
        }

    }, 300);
}


/* =========================================================
   9. INITIALIZE INDIVIDUAL VEHICLE MAP
========================================================= */

function initializeVehicleMap() {

    if (vehicleMap) return;

    const mapElement = getElement("vehicleMap");

    if (!mapElement) return;

    if (typeof L === "undefined") return;

    vehicleMap = L.map("vehicleMap", {
        zoomControl: true
    }).setView(
        CONFIG.mapCenter,
        CONFIG.mapZoom
    );

    L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    ).addTo(vehicleMap);

    setTimeout(function () {

        if (vehicleMap) {
            vehicleMap.invalidateSize();
        }

    }, 300);
}


/* =========================================================
   10. VEHICLE POPUP CONTENT
========================================================= */

function createVehiclePopup(
    vehicle,
    address = "Loading address..."
) {

    const vehicleNumber = getVehicleNumber(vehicle);
    const lastUpdated = getLastUpdated(vehicle);
    const vehicleType = getVehicleType(vehicle);
    const time = getTimeValue(vehicle);

    const latitude = getLatitude(vehicle);
    const longitude = getLongitude(vehicle);

    return `
        <div class="vehicle-popup">

            <div class="vehicle-popup-title">
                Vehicle Information
            </div>

            <div class="vehicle-popup-row">
                <strong>Vehicle Number:</strong>
                ${escapeHTML(vehicleNumber)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Last Updated:</strong>
                ${escapeHTML(lastUpdated)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Vehicle Type:</strong>
                ${escapeHTML(vehicleType)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Time In Minutes:</strong>
                ${escapeHTML(time)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Latitude:</strong>
                ${escapeHTML(latitude)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Longitude:</strong>
                ${escapeHTML(longitude)}
            </div>

            <div class="vehicle-popup-row">
                <strong>Current Address:</strong>
                ${escapeHTML(address)}
            </div>

        </div>
    `;
}


/* =========================================================
   11. REVERSE GEOCODING

   LocationIQ key is stored in Flask config.py.
   It is not exposed in JavaScript.
========================================================= */

async function getVehicleAddress(latitude, longitude) {

    const url = new URL(
        API.reverseGeocode,
        window.location.origin
    );

    url.searchParams.set("lat", latitude);
    url.searchParams.set("lon", longitude);

    const response = await fetchJSON(url.toString());

    if (
        response.success === false ||
        response.error
    ) {

        throw new Error(
            response.message ||
            response.error ||
            "Address lookup failed"
        );
    }

    const data = response.data ?? response;

    return (
        data.display_name ??
        data.address ??
        data.displayName ??
        data.data?.display_name ??
        "Address not available"
    );
}


/* =========================================================
   12. MAIN MAP MARKERS

   Marker popup appears only after clicking a marker.
   Reverse geocoding is called only after clicking.
========================================================= */

function updateVehicleMarkers(vehicles) {

    initializeLiveMap();

    if (!liveMap || !liveMarkers) return;

    liveMarkers.clearLayers();

    let validMarkers = 0;

    vehicles.forEach(function (vehicle) {

        const latitude = getLatitude(vehicle);
        const longitude = getLongitude(vehicle);

        if (
            latitude === null ||
            longitude === null ||
            latitude === 0 ||
            longitude === 0 ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return;
        }

        validMarkers++;

        const marker = L.circleMarker(
            [latitude, longitude],
            {
                radius: 5,
                color: "#ffffff",
                weight: 1.5,
                fillColor: getMarkerColor(vehicle),
                fillOpacity: 1
            }
        );

        marker.bindPopup(
            createVehiclePopup(
                vehicle,
                "Click marker to load address."
            )
        );

        marker.on("click", async function () {

            marker.setPopupContent(
                createVehiclePopup(
                    vehicle,
                    "Loading address..."
                )
            );

            marker.openPopup();

            try {

                const address = await getVehicleAddress(
                    latitude,
                    longitude
                );

                marker.setPopupContent(
                    createVehiclePopup(vehicle, address)
                );

                // Keep popup open only for the clicked marker.
                if (liveMap && liveMap.hasLayer(marker)) {
                    marker.openPopup();
                }

            } catch (error) {

                console.error(
                    "Marker address error:",
                    error
                );

                marker.setPopupContent(
                    createVehiclePopup(
                        vehicle,
                        "Unable to retrieve address."
                    )
                );

                if (liveMap && liveMap.hasLayer(marker)) {
                    marker.openPopup();
                }
            }
        });

        marker.addTo(liveMarkers);
    });

    showMapMessage(
        `Last refreshed: ${new Date().toLocaleTimeString()} | ${validMarkers} vehicle locations`
    );

    // Keep the map focused on Odisha.

    liveMap.setView(
        CONFIG.mapCenter,
        CONFIG.mapZoom
    );
}


/* =========================================================
   13. UPDATE DASHBOARD COUNTS
========================================================= */

// function updateSummaryCounts(response, vehicles) {

//     const data = getResponseData(response);

//     const counts =
//         data?.counts ??
//         response?.counts ??
//         data?.summary ??
//         response?.summary ??
//         {};

//     let total =
//         counts.Total ??
//         counts.total ??
//         counts.total_vehicles ??
//         data?.total_vehicles ??
//         response?.total_vehicles;

//     let lessThan3 =
//         counts.vehiclelessthan3 ??
//         counts.lessThan3 ??
//         counts.less_than_3 ??
//         counts.continuous ??
//         data?.vehiclelessthan3;

//     let greaterThan3 =
//         counts.vehiclegreaterthan3 ??
//         counts.greaterThan3 ??
//         counts.greater_than_3 ??
//         counts.delayed ??
//         data?.vehiclegreaterthan3;

//     // Fallback: calculate counts from vehicle records.

//     if (total === undefined || total === null) {
//         total = vehicles.length;
//     }

//     if (
//         lessThan3 === undefined ||
//         lessThan3 === null
//     ) {

//         lessThan3 = vehicles.filter(function (vehicle) {

//             return parseTimeInMinutes(
//                 getTimeValue(vehicle)
//             ) <= 3;

//         }).length;
//     }

//     if (
//         greaterThan3 === undefined ||
//         greaterThan3 === null
//     ) {

//         greaterThan3 = vehicles.filter(function (vehicle) {

//             return parseTimeInMinutes(
//                 getTimeValue(vehicle)
//             ) > 3;

//         }).length;
//     }

//     setText(
//         "totalVehicles",
//         formatNumber(total)
//     );

//     setText(
//         "lessThan3",
//         formatNumber(lessThan3)
//     );

//     setText(
//         "greaterThan3",
//         formatNumber(greaterThan3)
//     );
// }

function updateSummaryCounts(response, vehicles) {

    const data = getResponseData(response);

    const counts =
        data?.counts ??
        response?.counts ??
        data?.summary ??
        response?.summary ??
        {};

    let total =
        counts.Total ??
        counts.total ??
        counts.total_vehicles ??
        data?.total_vehicles ??
        response?.total_vehicles;

    let lessThan3 =
        counts.vehiclelessthan3 ??
        counts.lessThan3 ??
        counts.less_than_3 ??
        counts.continuous ??
        data?.vehiclelessthan3;

    let greaterThan3 =
        counts.vehiclegreaterthan3 ??
        counts.greaterThan3 ??
        counts.greater_than_3 ??
        counts.delayed ??
        data?.vehiclegreaterthan3;

    // Calculate fallback values from vehicle records.

    if (total === undefined || total === null) {
        total = vehicles.length;
    }

    if (lessThan3 === undefined || lessThan3 === null) {

        lessThan3 = vehicles.filter(function (vehicle) {
            return parseTimeInMinutes(
                getTimeValue(vehicle)
            ) <= 3;
        }).length;
    }

    if (greaterThan3 === undefined || greaterThan3 === null) {

        greaterThan3 = vehicles.filter(function (vehicle) {
            return parseTimeInMinutes(
                getTimeValue(vehicle)
            ) > 3;
        }).length;
    }

    total = Number(total) || 0;
    lessThan3 = Number(lessThan3) || 0;
    greaterThan3 = Number(greaterThan3) || 0;

    // Existing dashboard summary cards.

    setText("totalVehicles", formatNumber(total));
    setText("lessThan3", formatNumber(lessThan3));
    setText("greaterThan3", formatNumber(greaterThan3));

    // GPS Status Overview.

    setText("chartTotal", formatNumber(total));
    setText("chartContinuous", formatNumber(lessThan3));
    setText("chartIntermittent", formatNumber(greaterThan3));

    // No Data calculation.

    const noData = Math.max(
        0,
        total - lessThan3 - greaterThan3
    );

    const noDataElement = document.querySelector(
        "#gpsOverview .chart-legend p:nth-child(3)"
    );

    if (noDataElement) {
        noDataElement.innerHTML =
            '<i class="legend-dot grey"></i> No Data: ' +
            formatNumber(noData);
    }

    // Last refreshed time.

    setText(
        "lastRefreshed",
        new Date().toLocaleString()
    );
}


/* =========================================================
   14. LOAD LIVE VEHICLE DATA
========================================================= */

async function loadLiveVehicles() {

    initializeLiveMap();

    try {

        showMapMessage(
            "Loading live vehicle locations..."
        );

        const response = await fetchJSON(API.live);

        if (response.success === false) {

            throw new Error(
                response.message ||
                "Unable to load live data"
            );
        }

        const vehicles = getVehicleArray(response);

        liveVehicleData = vehicles;

        updateSummaryCounts(
            response,
            vehicles
        );

        updateVehicleMarkers(vehicles);

    } catch (error) {

        console.error(
            "Live GPS error:",
            error
        );

        showMapMessage(
            "Unable to load live vehicle locations. Please check the server."
        );
    }
}


/* =========================================================
   15. DISPLAY VEHICLE INFORMATION AS PLAIN TEXT
========================================================= */

function displayVehicleDetails(vehicle) {

    currentVehicleDetails = {
        vehicle: vehicle,
        address: "Loading address..."
    };

    setText(
        "vehicleNumber",
        getVehicleNumber(vehicle)
    );

    setText(
        "lastUpdated",
        getLastUpdated(vehicle)
    );

    setText(
        "vehicleType",
        getVehicleType(vehicle)
    );

    setText(
        "timeMinutes",
        getTimeValue(vehicle)
    );

    setText(
        "latitude",
        getLatitude(vehicle)
    );

    setText(
        "longitude",
        getLongitude(vehicle)
    );

    setText(
        "vehicleAddress",
        "Loading address..."
    );

    const details = getElement(
        "vehicleDetailsContent"
    );

    if (details) {
        details.classList.remove("hidden");
    }
}


/* =========================================================
   16. DISPLAY SEARCHED VEHICLE ON INDIVIDUAL MAP

   Popup does not open automatically.
   User must click the vehicle marker.
========================================================= */

function displayVehicleOnMap(
    vehicle,
    latitude,
    longitude
) {

    initializeVehicleMap();

    if (!vehicleMap) return;

    if (vehicleMarker) {

        vehicleMap.removeLayer(vehicleMarker);

        vehicleMarker = null;
    }

    vehicleMarker = L.circleMarker(
        [latitude, longitude],
        {
            radius: 9,
            color: "#ffffff",
            weight: 2,
            fillColor: getMarkerColor(vehicle),
            fillOpacity: 1
        }
    );

    vehicleMarker.addTo(vehicleMap);

    vehicleMarker.bindPopup(
        createVehiclePopup(
            vehicle,
            currentVehicleDetails?.address ??
            "Loading address..."
        )
    );

    vehicleMarker.on("click", function () {

        vehicleMarker.openPopup();

    });

    vehicleMap.setView(
        [latitude, longitude],
        CONFIG.vehicleMapZoom
    );

    setTimeout(function () {

        if (vehicleMap) {
            vehicleMap.invalidateSize();
        }

    }, 250);
}


/* =========================================================
   17. LOAD SEARCHED VEHICLE ADDRESS
========================================================= */

async function loadVehicleAddress(
    latitude,
    longitude
) {

    setText(
        "vehicleAddress",
        "Loading address..."
    );

    try {

        const address = await getVehicleAddress(
            latitude,
            longitude
        );

        setText(
            "vehicleAddress",
            address
        );

        if (currentVehicleDetails) {

            currentVehicleDetails.address = address;
        }

        // Update individual vehicle map popup.

        if (
            vehicleMarker &&
            currentVehicleDetails
        ) {

            vehicleMarker.setPopupContent(
                createVehiclePopup(
                    currentVehicleDetails.vehicle,
                    address
                )
            );
        }

        return address;

    } catch (error) {

        console.error(
            "Vehicle address error:",
            error
        );

        const address =
            "Unable to retrieve address.";

        setText(
            "vehicleAddress",
            address
        );

        if (currentVehicleDetails) {

            currentVehicleDetails.address = address;
        }

        if (
            vehicleMarker &&
            currentVehicleDetails
        ) {

            vehicleMarker.setPopupContent(
                createVehiclePopup(
                    currentVehicleDetails.vehicle,
                    address
                )
            );
        }

        return address;
    }
}


/* =========================================================
   18. SEARCH VEHICLE
========================================================= */

async function searchVehicle() {

    const input = getElement("vehicleSearch");

    if (!input) return;

    const vehicleNumber = input.value.trim();

    if (!vehicleNumber) {

        showMessage(
            "Please enter a vehicle number.",
            "#e34f4f"
        );

        input.focus();

        return;
    }

    const searchButton = getElement("searchButton");

    if (searchButton) {

        searchButton.disabled = true;
        searchButton.textContent = "Searching...";
    }

    showMessage(
        "Searching vehicle information...",
        "#647d98"
    );

    try {

        const url =
            API.vehicle +
            encodeURIComponent(vehicleNumber);

        const response = await fetchJSON(url);

        console.log(
            "Vehicle API response:",
            response
        );

        if (
            response.success === false ||
            response.error
        ) {

            throw new Error(
                response.message ||
                response.error ||
                "Vehicle not found"
            );
        }

        // IMPORTANT:
        // Extract the vehicle from response.vehicle.

        const vehicles = getVehicleArray(response);

        if (!vehicles.length) {

            throw new Error(
                "Vehicle information not found. Check the API response."
            );
        }

        const vehicle = vehicles[0];

        console.log(
            "Extracted vehicle:",
            vehicle
        );

        const latitude = getLatitude(vehicle);
        const longitude = getLongitude(vehicle);

        console.log("Latitude:", latitude);
        console.log("Longitude:", longitude);

        // Validate GPS coordinates.

        if (
            latitude === null ||
            longitude === null ||
            latitude === 0 ||
            longitude === 0 ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {

            throw new Error(
                "Valid GPS coordinates are not available for this vehicle."
            );
        }

        // Display plain text vehicle information.

        displayVehicleDetails(vehicle);

        // Display vehicle location on individual map.

        displayVehicleOnMap(
            vehicle,
            latitude,
            longitude
        );

        showMessage(
            "Vehicle found successfully.",
            "#00a76f"
        );

        // Load address from Flask reverse-geocoding API.

        await loadVehicleAddress(
            latitude,
            longitude
        );

    } catch (error) {

        console.error(
            "Vehicle search error:",
            error
        );

        showMessage(
            error.message ||
            "Unable to search vehicle.",
            "#e34f4f"
        );

        const details = getElement(
            "vehicleDetailsContent"
        );

        if (details) {
            details.classList.add("hidden");
        }

        if (vehicleMarker && vehicleMap) {

            vehicleMap.removeLayer(vehicleMarker);

            vehicleMarker = null;
        }

        currentVehicleDetails = null;

    } finally {

        if (searchButton) {

            searchButton.disabled = false;
            searchButton.textContent = "Search";
        }
    }
}


/* =========================================================
   19. RESET VEHICLE SEARCH
========================================================= */

function resetVehicleSearch() {

    const input = getElement("vehicleSearch");

    if (input) {
        input.value = "";
    }

    const details = getElement(
        "vehicleDetailsContent"
    );

    if (details) {
        details.classList.add("hidden");
    }

    currentVehicleDetails = null;

    if (vehicleMarker && vehicleMap) {

        vehicleMap.removeLayer(vehicleMarker);

        vehicleMarker = null;
    }

    if (vehicleMap) {

        vehicleMap.setView(
            CONFIG.mapCenter,
            CONFIG.mapZoom
        );
    }

    setText("vehicleNumber", "-");
    setText("lastUpdated", "-");
    setText("vehicleType", "-");
    setText("timeMinutes", "-");
    setText("latitude", "-");
    setText("longitude", "-");
    setText("vehicleAddress", "-");

    showMessage(
        "Search a vehicle to view its GPS information.",
        "#647d98"
    );

    if (input) {
        input.focus();
    }

    setTimeout(function () {

        if (vehicleMap) {
            vehicleMap.invalidateSize();
        }

    }, 200);
}


/* =========================================================
   20. REFRESH BUTTON
========================================================= */

function refreshDashboard() {

    loadLiveVehicles();
}


/* =========================================================
   21. EVENT LISTENERS
========================================================= */

function setupEventListeners() {

    const searchButton = getElement("searchButton");

    if (searchButton) {

        searchButton.addEventListener(
            "click",
            searchVehicle
        );
    }

    const resetButton = getElement("resetButton");

    if (resetButton) {

        resetButton.addEventListener(
            "click",
            resetVehicleSearch
        );
    }

    const searchInput = getElement("vehicleSearch");

    if (searchInput) {

        searchInput.addEventListener(
            "keydown",
            function (event) {

                if (event.key === "Enter") {

                    event.preventDefault();

                    searchVehicle();
                }
            }
        );
    }



    const quickRefresh = getElement("quickRefresh");

    if (quickRefresh) {
        quickRefresh.addEventListener(
            "click",
            refreshDashboard
        );
    }
    const refreshButton = getElement("refreshButton");

    if (refreshButton) {

        refreshButton.addEventListener(
            "click",
            refreshDashboard
        );
    }

    setupReportCardListeners();

}


/* =========================================================
   22. AUTOMATIC REFRESH
========================================================= */

function startAutoRefresh() {

    if (refreshTimer) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(
        function () {

            loadLiveVehicles();

        },
        CONFIG.refreshInterval
    );
}


/* =========================================================
   23. APPLICATION INITIALIZATION
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        console.log(
            "AVLT GPS Tracker initialized."
        );

        setupEventListeners();

        initializeLiveMap();

        initializeVehicleMap();

        loadLiveVehicles();

        startAutoRefresh();

    }
);
// ==========================================================
// REPORT CARD CLICK EVENTS
// ==========================================================

function setupReportCardListeners() {

    document.querySelectorAll(".report-card[data-report]")
        .forEach(function (card) {

            card.addEventListener("click", function () {

                const reportType = card.dataset.report;

                // Only the clicked report API is requested.
                loadGPSReport(reportType);

            });

            card.addEventListener("keydown", function (event) {

                if (event.key === "Enter" || event.key === " ") {

                    event.preventDefault();

                    const reportType = card.dataset.report;

                    loadGPSReport(reportType);

                }

            });

        });
}

// ==========================================================
// LOAD ONLY THE CLICKED REPORT
// ==========================================================

// async function loadGPSReport(reportType) {

//     const reportTitles = {
//         total: "Total GPS Records",
//         continuous: "Continuous Data",
//         intermittent: "Intermittent Data"
//     };

//     const apiUrl = REPORT_API[reportType];

//     if (!apiUrl) {
//         console.error("Invalid report type:", reportType);
//         return;
//     }

//     // Open your existing report popup.
//     openReportModal();

//     currentReportTitle = reportTitles[reportType];
//     currentReportRecords = [];

//     document.getElementById("reportTitle").textContent =
//         currentReportTitle;

//     document.getElementById("reportRecordCount").textContent =
//         "Total Records: 0";

//     document.getElementById("reportLoading").classList.remove("hidden");

//     document.getElementById("reportEmpty").classList.add("hidden");

//     document.getElementById("reportTableContainer").classList.add("hidden");

//     try {

//         // IMPORTANT:
//         // Only the clicked report API is called here.
//         const response = await fetchJSON(apiUrl);

//         if (!response || !response.success) {
//             throw new Error(response?.message || "Report loading failed");
//         }

//         currentReportRecords = Array.isArray(response.records)
//             ? response.records
//             : [];

//         renderReportTable(currentReportRecords);

//     } catch (error) {

//         console.error("GPS report error:", error);

//         document.getElementById("reportEmpty").textContent =
//             "Unable to load records. Please check the server.";

//         document.getElementById("reportEmpty").classList.remove("hidden");

//     } finally {

//         document.getElementById("reportLoading").classList.add("hidden");

//     }
// }

async function loadGPSReport(reportType) {

    const reportAPI = {
        total: "/api/gps/report/total",
        continuous: "/api/gps/report/continuous",
        intermittent: "/api/gps/report/intermittent"
    };

    const reportNames = {
        total: "Total GPS Records",
        continuous: "Continuous Data",
        intermittent: "Intermittent Data"
    };

    if (!reportAPI[reportType]) {
        console.error("Invalid report type:", reportType);
        return;
    }

    // Create and open popup immediately
    createReportModal();
    openReportModal();

    const modal = document.getElementById("reportModal");
    const loading = document.getElementById("reportLoading");
    const empty = document.getElementById("reportEmpty");
    const tableContainer =
        document.getElementById("reportTableContainer");

    const title = document.getElementById("reportTitle");

    title.textContent = reportNames[reportType];

    loading.classList.remove("hidden");
    empty.classList.add("hidden");
    tableContainer.classList.add("hidden");

    try {

        const response = await fetch(reportAPI[reportType]);

        if (!response.ok) {
            throw new Error("HTTP Error: " + response.status);
        }

        const data = await response.json();

        console.log("GPS Report Response:", data);

        if (!data.success) {
            throw new Error(data.message || "Report loading failed.");
        }

        currentReportRecords = data.records || [];
        currentReportTitle = data.title || reportNames[reportType];

        title.textContent = currentReportTitle;

        loading.classList.add("hidden");

        document.getElementById("reportRecordCount").textContent =
            "Total Records: " +
            (data.total_records ?? currentReportRecords.length);

        if (currentReportRecords.length > 0) {

            renderReportTable(currentReportRecords);

        } else {

            empty.classList.remove("hidden");
            tableContainer.classList.add("hidden");

        }

    } catch (error) {

        console.error("GPS Report Error:", error);

        loading.classList.add("hidden");
        empty.classList.remove("hidden");

        empty.textContent = "Unable to load report: " + error.message;

    }
}


// ======================================================
// GPS REPORT MODAL FUNCTIONS
// ======================================================

function createReportModal() {

    if (document.getElementById("reportModal")) {
        return;
    }

    const modalHTML = `
        <div id="reportModal" class="report-modal hidden">

            <div class="report-modal-content">

                <div class="report-modal-header">

                    <div>
                        <h2 id="reportTitle">GPS Report</h2>
                        <span id="reportRecordCount">Total Records: 0</span>
                    </div>

                    <button type="button"
                            id="closeReportModal"
                            class="report-close-btn">
                        &times;
                    </button>

                </div>

                <div class="report-toolbar">

                    <button type="button" id="exportExcelBtn">
                        Export Excel
                    </button>

                    <button type="button" id="exportPdfBtn">
                        Export PDF
                    </button>

                </div>

                <div id="reportLoading" class="report-loading hidden">
                    Loading records...
                </div>

                <div id="reportEmpty" class="report-empty hidden">
                    No records found.
                </div>

                <div id="reportTableContainer"
                     class="report-table-container hidden">

                    <table id="reportTable" class="report-table">

                        <thead id="reportTableHead"></thead>

                        <tbody id="reportTableBody"></tbody>

                    </table>

                </div>

            </div>

        </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    document.getElementById("closeReportModal")
        .addEventListener("click", closeReportModal);

    document.getElementById("exportExcelBtn")
        .addEventListener("click", exportReportExcel);

    document.getElementById("exportPdfBtn")
        .addEventListener("click", exportReportPDF);

    document.getElementById("reportModal")
        .addEventListener("click", function (event) {

            if (event.target.id === "reportModal") {
                closeReportModal();
            }

        });
}


// OPEN REPORT POPUP

function openReportModal() {

    createReportModal();

    const modal = document.getElementById("reportModal");

    if (!modal) {
        console.error("Report modal element not found.");
        return;
    }

    modal.classList.remove("hidden");

    modal.style.display = "flex";

    document.body.style.overflow = "hidden";
}



// CLOSE REPORT POPUP

function closeReportModal() {

    const modal = document.getElementById("reportModal");

    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "none";
    }

    document.body.style.overflow = "";
}


// RENDER REPORT TABLE
function renderReportTable(records) {

    const tableHead = document.getElementById("reportTableHead");
    const tableBody = document.getElementById("reportTableBody");

    const tableContainer =
        document.getElementById("reportTableContainer");

    const emptyMessage =
        document.getElementById("reportEmpty");

    const recordCount =
        document.getElementById("reportRecordCount");

    tableHead.innerHTML = "";
    tableBody.innerHTML = "";

    recordCount.textContent =
        "Total Records: " + records.length;

    if (!records || records.length === 0) {

        tableContainer.classList.add("hidden");
        emptyMessage.classList.remove("hidden");

        return;
    }

    emptyMessage.classList.add("hidden");
    tableContainer.classList.remove("hidden");

    const columns = Object.keys(records[0]);

    // TABLE HEADER
    const headerRow = document.createElement("tr");

    columns.forEach(function (column) {

        const th = document.createElement("th");

        th.textContent = column;

        headerRow.appendChild(th);

    });

    tableHead.appendChild(headerRow);


    // TABLE BODY
    records.forEach(function (record) {

        const row = document.createElement("tr");

        columns.forEach(function (column) {

            const td = document.createElement("td");

            const value = record[column];

            td.textContent =
                value === null || value === undefined
                    ? ""
                    : String(value);

            row.appendChild(td);

        });

        tableBody.appendChild(row);

    });

}


// EXPORT TO EXCEL
function exportReportExcel() {

    if (!currentReportRecords ||
        currentReportRecords.length === 0) {

        alert("No records available to export.");
        return;
    }

    if (typeof XLSX === "undefined") {

        alert("Excel library is not loaded.");
        return;
    }

    const worksheet =
        XLSX.utils.json_to_sheet(currentReportRecords);

    const workbook =
        XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "GPS Report"
    );

    XLSX.writeFile(
        workbook,
        currentReportTitle.replace(/\s+/g, "_") + ".xlsx"
    );

}


// EXPORT TO PDF
function exportReportPDF() {

    if (!currentReportRecords ||
        currentReportRecords.length === 0) {

        alert("No records available to export.");
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {

        alert("PDF library is not loaded.");
        return;
    }

    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF("l", "mm", "a4");

    const columns = Object.keys(currentReportRecords[0]);

    const rows = currentReportRecords.map(function (record) {

        return columns.map(function (column) {

            const value = record[column];

            return value === null || value === undefined
                ? ""
                : String(value);

        });

    });

    pdf.text(currentReportTitle, 14, 15);

    pdf.autoTable({

        head: [columns],

        body: rows,

        startY: 22,

        styles: {
            fontSize: 8,
            cellPadding: 2
        },

        headStyles: {
            fillColor: [30, 64, 120]
        }

    });

    pdf.save(
        currentReportTitle.replace(/\s+/g, "_") + ".pdf"
    );

}
