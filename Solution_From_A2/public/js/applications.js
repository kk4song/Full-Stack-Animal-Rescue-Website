const statusSelects = document.querySelectorAll(".status-select");

statusSelects.forEach(select => {
    select.addEventListener("change", () => {
        const applicationId = select.dataset.id;
        const newStatus = select.value;
        const statusCell = select.parentElement;

        fetch("/admin/applications-update", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                applicationId: applicationId,
                status: newStatus
            })
        })
        .then(res => {
            if (!res.ok) {
                throw new Error("Failed to update application status");
            }

            statusCell.classList.remove(
                "status-Unprocessed",
                "status-Pending",
                "status-Approved",
                "status-Rejected"
            );

            statusCell.classList.add("status-" + newStatus);

            select.classList.remove(
                "status-Unprocessed",
                "status-Pending",
                "status-Approved",
                "status-Rejected"
            );

            select.classList.add("status-" + newStatus);

            // refresh if application details are currently being displayed
            if (window.location.search.includes("id=")) {
                window.location.reload();
            }
        })
        .catch(error => {
            alert("Error updating application status: " + error);
            window.location.reload();
        });
    });
});