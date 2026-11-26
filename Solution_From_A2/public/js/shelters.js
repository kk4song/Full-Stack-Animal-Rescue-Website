const addShelterForm = document.getElementById("addShelterForm");

addShelterForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = document.getElementById("shelterName").value.trim();
    const city = document.getElementById("shelterCity").value.trim();
    const processingFee = document.getElementById("processingFee").value.trim();

    //check that fields are not blank
    if (!name || !city || !processingFee) {
        alert("Shelter name, city, and processing fee must not be blank.");
        return;
    }

    // send the new shelter info to server
    fetch("/admin/shelters", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            name: name,
            city: city,
            processingFee: Number(processingFee)
        })
    })
    .then(res => {
        if (!res.ok) {
            throw new Error("Failed to add shelter");
        }

        alert("Shelter added successfully!");
        window.location.reload();
    })
    .catch(error => {
        alert("Error adding shelter: " + error.message);
    });
});


const removeButtons = document.querySelectorAll(".remove-shelter");

removeButtons.forEach(button => {
    button.addEventListener("click", () => {
        const shelterId = button.dataset.id;

        // Ask for confirmation before deleting
        if (!confirm("Are you sure you want to remove this shelter?")) {
            return;
        }

        fetch("/admin/shelters/" + shelterId, {
            method: "DELETE"
        })
        .then(res => {
            if (!res.ok) {
                throw new Error("Failed to delete shelter");
            }

            alert("Shelter deleted successfully!");

            // Remove the shelter from the page immediately
            button.closest("li").remove();
        })
        .catch(error => {
            alert("Error deleting shelter: " + error.message);
        });
    });
});
