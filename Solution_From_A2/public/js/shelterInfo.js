
const shelterInfoForm = document.getElementById("shelterInfoForm");

shelterInfoForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const id = document.getElementById("shelterId").value.trim();
    const name = document.getElementById("shelterName").value.trim();
    const city = document.getElementById("shelterCity").value.trim();
    const processingFee = document.getElementById("processingFee").value.trim();

    if (!id || !name || !city || !processingFee) {
        alert("All shelter fields must be filled in.");
        return;
    }

    // get the shelter ID from the current URL
    const shelterId = window.location.pathname.split("/").pop();

    fetch("/admin/shelters/" + shelterId, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            id: id,
            name: name,
            city: city,
            processingFee: Number(processingFee)
        })
    })
    .then(res => {
        if (!res.ok) {
            throw new Error("Failed to update shelter");
        }

        alert("Shelter updated successfully!");
    })
    .catch(error => {
        alert("Error updating shelter: " + error.message);
    });
});


const pets = JSON.parse(
    document.getElementById("shelterPetsData").textContent
);

const petDetails = document.getElementById("petDetails");
const petRows = document.querySelectorAll("#petsTable tbody tr");

// when a pet row is clicked, display that pet's details
petRows.forEach(row => {
    row.addEventListener("click", () => {
        const petId = row.dataset.id;

        // find the selected pet
        const pet = pets.find(p => p.id === petId);

        if (!pet) {
            return;
        }

        // fill in the Pet Details form
        document.getElementById("petId").value = pet.id;
        document.getElementById("petType").value = pet.type;
        document.getElementById("petName").value = pet.name;
        document.getElementById("petBreed").value = pet.breed;
        document.getElementById("petAge").value = pet.age;
        document.getElementById("petAdoptionFee").value = pet.adoptionFee;
        document.getElementById("petHealth").value = pet.health;
        document.getElementById("petTraits").value =
            Array.isArray(pet.traits) ? pet.traits.join(", ") : pet.traits || "";

        document.getElementById("petImageName").value = pet.image || "";
        document.getElementById("petImagePreview").src =
            pet.image ? "/" + pet.image.replace(/^\/+/, "") : "/images/unknownPet.jpg";

        document.getElementById("petImageFile").value = "";

        // NEWLY ADDED LINE to save pet!!!
        savePetButton.textContent = "Save Changes";
        // show the previously hidden section
        petDetails.hidden = false;
    });
});


const cancelPetButton = document.getElementById("cancelPetButton");

cancelPetButton.addEventListener("click", () => {
    petDetails.hidden = true;
});


//new pet button impelemtn
const newPetButton = document.getElementById("newPetButton");
const savePetButton = document.getElementById("savePetButton");

newPetButton.addEventListener("click", () => {
    // clear all fields from the previous pet
    document.getElementById("petDetailsForm").reset();

    document.getElementById("petId").value = "";
    document.getElementById("petImageName").value = "";

    // show the default image
    document.getElementById("petImagePreview").src =
        "/images/unknownPet.jpg";

    // change button text for adding a new pet
    savePetButton.textContent = "Add Pet";

    // display the Pet Details section
    petDetails.hidden = false;
});


const petDetailsForm = document.getElementById("petDetailsForm");


petDetailsForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const isNewPet = savePetButton.textContent === "Add Pet";

    const petId = document.getElementById("petId").value;
    const type = document.getElementById("petType").value;
    const name = document.getElementById("petName").value.trim();
    const breed = document.getElementById("petBreed").value.trim();
    const age = document.getElementById("petAge").value;
    const adoptionFee = document.getElementById("petAdoptionFee").value;
    const health = document.getElementById("petHealth").value.trim();
    const traitsText = document.getElementById("petTraits").value.trim();

    // validate all required fields
    if (
        !type || !name || !breed ||
        age === "" || adoptionFee === "" ||
        !health || !traitsText
    ) {
        alert("Please fill in all pet fields.");
        return;
    }

    if (
        !Number.isFinite(Number(age)) || Number(age) < 0 ||
        !Number.isFinite(Number(adoptionFee)) || Number(adoptionFee) < 0
    ) {
        alert("Age and adoption fee must be valid non-negative numbers.");
        return;
    }

    const traits = traitsText.split(",").map(t => t.trim());

    if (traits.some(t => !t)) {
        alert("Please enter valid traits separated by commas.");
        return;
    }

    const shelterId = window.location.pathname.split("/").pop();

    const petData = new FormData();

    petData.append("type", type);
    petData.append("name", name);
    petData.append("breed", breed);
    petData.append("age", age);
    petData.append("adoptionFee", adoptionFee);
    petData.append("health", health);

    traits.forEach(trait => {
        petData.append("traits", trait);
    });

    // attach the selected image, if there is one
    const imageFile = document.getElementById("petImageFile").files[0];

    if (imageFile) {
        petData.append("petImage", imageFile);
    }

    // choose POST for a new pet, PUT for an existing pet
    const url = isNewPet
        ? "/admin/shelters/" + shelterId + "/pets"
        : "/admin/shelters/" + shelterId + "/pets/" + petId;

    const method = isNewPet ? "POST" : "PUT";

    fetch(url, {
        method: method,
        body: petData
    })
    .then(res => {
        if (!res.ok) {
            throw new Error(
                isNewPet ? "Failed to add pet" : "Failed to update pet"
            );
        }

        alert(
            isNewPet
                ? "Pet added successfully!"
                : "Pet updated successfully!"
        );

        window.location.reload();
    })
    .catch(error => {
        alert("Error: " + error.message);
    });
});


const removePetButtons = document.querySelectorAll(".remove-pet");

removePetButtons.forEach(button => {
    button.addEventListener("click", (e) => {
        // prevent the row click event from opening Pet Details
        e.stopPropagation();

        const petId = button.dataset.id;
        const shelterId = window.location.pathname.split("/").pop();

        // ask for confirmation
        if (!confirm("Are you sure you want to delete this pet?")) {
            return;
        }

        fetch("/admin/shelters/" + shelterId + "/pets/" + petId, {
            method: "DELETE"
        })
        .then(res => {
            if (!res.ok) {
                throw new Error("Failed to delete pet");
            }

            alert("Pet deleted successfully!");

            // reload to update the pet table
            window.location.reload();
        })
        .catch(error => {
            alert("Error deleting pet: " + error.message);
        });
    });
});

// preview the image selected by the user
const petImageFile = document.getElementById("petImageFile");
const petImagePreview = document.getElementById("petImagePreview");
const petImageName = document.getElementById("petImageName");

petImageFile.addEventListener("change", () => {
    const file = petImageFile.files[0];

    if (!file) {
        return;
    }

    // make sure the selected file is an image
    if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        petImageFile.value = "";
        return;
    }

    // display the selected image
    petImagePreview.src = URL.createObjectURL(file);

    // display the image's filename
    petImageName.value = file.name;
});