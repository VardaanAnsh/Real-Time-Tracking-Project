const socket = io("http:// 192.168.38.16:8000"); // Replace with the LocalTunnel URL//"http:// 192.168.38.16:8000"

// Initialize map
const map = L.map("map").setView([31.326, 75.582], 15); 
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 25,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

// Initialize routingControl
let routingControl = L.Routing.control({
    waypoints: [],
    routeWhileDragging: true
}).addTo(map);

// Initialize fullscreen control
L.control.fullscreen({
    position: 'topright'
}).addTo(map);

// Handle geolocation
if (navigator.geolocation) {
    navigator.geolocation.watchPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            socket.emit("send-location", { latitude, longitude });
        }, 
        (error) => {
            console.error(error);
        },
        {
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 0
        }
    );

    navigator.geolocation.getCurrentPosition((position) => {
        const { latitude, longitude } = position.coords;
        routingControl.spliceWaypoints(0, 1, L.latLng(latitude, longitude)); // Origin
        routingControl.spliceWaypoints(1, 1, L.latLng(latitude, longitude)); // Destination
    }, (error) => {
        console.error("Error getting current location:", error);
    }, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    });
}

// Handle search bar input
const searchBox = document.getElementById("search-bar");
const loadingMessage = document.getElementById("loading-message");

searchBox.addEventListener("input", async (e) => {
    const searchText = e.target.value;

    if (searchText.length > 2) {
        loadingMessage.style.display = 'block'; // Show loading message
        
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${searchText}`);
            const data = await response.json();
            loadingMessage.style.display = 'none'; // Hide loading message

            if (data.length > 0) {
                const place = data[0];
                const { lat, lon, display_name } = place;

                // Add marker and set route waypoints
                const searchMarker = L.marker([lat, lon]).addTo(map);
                searchMarker.bindPopup(display_name).openPopup();
                routingControl.setWaypoints([L.latLng(lat, lon)]); // Set destination
            }
        } catch (error) {
            loadingMessage.style.display = 'none'; // Hide loading message
            console.error("Error during place search:", error);
        }
    }
});





const timeElement = document.getElementById("time");
const distanceElement = document.getElementById("distance");

// Update time and distance when route is found
routingControl.on("routesfound", function(e) {
    const route = e.routes[0];
    const time = route.summary.totalTime; // Total time in seconds
    const distance = route.summary.totalDistance; // Total distance in meters
    
    // Convert time to minutes and seconds
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    // Update the UI with time and distance
    timeElement.textContent = `${minutes}m ${seconds}s`;
    distanceElement.textContent = `${(distance / 1000).toFixed(2)} km`;
});

// Handle socket location updates
const markers = {};

socket.on("receive-location", (data) => {
    const { id, latitude, longitude } = data;

    if (markers[id]) {
        markers[id].setLatLng([latitude, longitude]);
    } else {
        const marker = L.marker([latitude, longitude]).addTo(map);
        markers[id] = marker;
    }

    map.setView([latitude, longitude], 16);
});

socket.on("user-disconnected", (id) => {
    if (markers[id]) {
        map.removeLayer(markers[id]);
        delete markers[id];
    }
});

// Handle reset button
document.getElementById("resetbtn").addEventListener("click", () => {
    routingControl.setWaypoints([]);  // Clear any waypoints
    map.setView([31.3122, 75.5771], 15); // Reset map to NIT Jalandhar
    L.marker([31.3122, 75.5771]).addTo(map).bindPopup("NIT Jalandhar").openPopup();  // Add marker
});
