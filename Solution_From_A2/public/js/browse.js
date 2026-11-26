// Check if there is a shelterID (from a page's back button press)
const params = new URLSearchParams(window.location.search);
const savedShelterId = params.get("shelterId");

const shelterDropdown = document.getElementById("shelterDropdown");
const petContainer = document.getElementById("petContainer");
const petTypeBar = document.getElementById("petTypeBar");


// Assume no pets to start and "All" as the active type
let currentPets = [];
let activeType = "All";

if (initialShelter) {
    currentPets = initialShelter.pets;
    activeType = "All";

    renderPets(currentPets);
    updatePetTypeButtons(initialShelter);
}

// Reset the page to a fresh start or to the selected shelter incoming as a parameter
function resetPage() {
    shelterDropdown.value = "";
    currentPets = [];
    activeType = "All";

    petContainer.innerHTML = "";
    petTypeBar.classList.add("hidden");

    petTypeBar.querySelectorAll("button").forEach(btn => {
        btn.classList.remove("active");
        btn.classList.remove("disabled");
    });
}


// Return a histogram array of [pet types with their counts]
function getPetTypes(pets) {
    const types = { Cat:0, Dog:0, Bird:0, Reptile:0, Other:0 };
    pets.forEach(p => {
        types[p.type]++;
    });
    return types;
}

// Render the pets on page, grouped as little cards
function renderPets(pets) {
    petContainer.innerHTML = "";
    pets.forEach(p => {
        const card = document.createElement("div");
        card.className = "pet-card";
        card.innerHTML = `
            <img src="${p.image}" alt="${p.name}">
            <h3>${p.name}</h3>
            <button>View Details</button>`;
    
        // Add click listener to open pet.html with ID
        const btn = card.querySelector("button");
        btn.addEventListener("click", () => {
            window.location.href = `/details?petId=${p.id}&shelterId=${shelterDropdown.value}`;
        });

        // Add the card to the page
        petContainer.appendChild(card);
    });
}

// Update the set of pet type buttons
function updatePetTypeButtons(shelter) {
    const counts = getPetTypes(shelter.pets);
    const buttons = petTypeBar.querySelectorAll("button");

    buttons.forEach(btn => {
        const type = btn.dataset.type;
        btn.classList.remove("active"); // make not active by default

        // Make sure that 'All' is selected/active by default and enabled
        if (type === "All") {
            btn.classList.add("active");    
            btn.classList.remove("disabled");
        } else {
            // Disable types with no pets, otherwise enable
            if (counts[type] === 0) 
                btn.classList.add("disabled"); 
            else 
                btn.classList.remove("disabled");
        }
    });
    // SHow the buttons now, they were hidden on start up
    petTypeBar.classList.remove("hidden");
}




// Handle shelter selection
shelterDropdown.addEventListener("change", () => {  
    const shelterId = shelterDropdown.value;

    // If there is no shelter selected, default to a rest page
    if (!shelterId) {
        resetPage();
        window.history.replaceState(null, "", "/browse");
        return;
    }
    // Get the specific data from the server for the shelter with the selected ID
    fetch("/shelters?id=" + shelterId)
        .then(res => res.json())
        .then(data => {
            const shelter  = data;
            currentPets = shelter.pets;
            activeType = "All";
            // Re-render the pet cards and the type buttons
            renderPets(currentPets);
            updatePetTypeButtons(shelter);

            window.history.replaceState(
                null,
                "",
                "/browse?shelterId=" + encodeURIComponent(shelterId)
            );
        })
        .catch(err => {
            console.error("Error accessing shelter information:", err);
            resetPage();
        });
});


// Handle Pet type button selection
petTypeBar.addEventListener("click", e => {
    // Don't allow selection of disabled buttons
    if (e.target.tagName !== "BUTTON" || e.target.classList.contains("disabled")) 
        return;

    // Set the type to whatever was clicked on
    activeType = e.target.dataset.type;

    // Highlight the active button, and unhighlight the others
    petTypeBar.querySelectorAll("button").forEach(btn => btn.classList.remove("active"));
    e.target.classList.add("active");

    // Adjust the pet array to be filtered based on the active type button
    const filtered = currentPets.filter(p => {
        return ((activeType === "All") || (activeType === p.type)) ;
    });

    // Re-render the pet cards 
    renderPets(filtered);
});