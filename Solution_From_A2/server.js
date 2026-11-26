const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require("multer"); // working with multer


const app = express();

app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// middleware decs (add multer after??)
app.use(express.json());
app.use(express.urlencoded({ extended: true}));
app.use(express.static(path.join(__dirname, "public")));

// configure where uploaded pet images are saved
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "public", "images"));
    },

    filename: (req, file, cb) => {
        const uniqueName = Date.now() + "-" +
            Math.random().toString(36).slice(2) +
            path.extname(file.originalname);

        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
            return cb(new Error("Only JPG, PNG, WebP, and GIF images are allowed"));
        }
        cb(null, true);
    }
});


const aboutData = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'data', 'aboutData.json'), 'utf-8')
);

// Submitted applications
let applications = []; // None so far

// Load the shelter data upon startup
let shelters = [];

// Get all the files in the shelters directory (assumed to be JSON)
const files = fs.readdirSync(path.join(__dirname, 'data/shelters'));

// Read each .json file and extract/add the JSON data to the shelters array
for (let i=0; i<files.length; i++) {
    if (files[i].endsWith('.json')) {
        const data = fs.readFileSync(path.join(__dirname, 'data/shelters', files[i]), 'utf-8');
        const shelter = JSON.parse(data);
        shelter.fileName = files[i];
        shelters.push(shelter);
    }
}


const nextIDsPath = path.join(__dirname, "data", "nextIDs.json");

function getNextIDs() {
    return JSON.parse(fs.readFileSync(nextIDsPath, "utf-8"));
}

function saveNextIDs(nextIDs) {
    fs.writeFileSync(
        nextIDsPath,
        JSON.stringify(nextIDs, null, 4)
    );
}



// Find and return the pet with the given Id from the given shelter Id
function findPet(shelterId, petId) {
    const shelter = shelters.find(shelter => (shelter.id === shelterId));
    if (shelter)
        return shelter.pets.find(pet => (pet.id === petId));
    else
        return undefined;
}

// helper function for browse
function getPetTypes(pets) {
    const counts = { Cat: 0, Dog: 0, Bird: 0, Reptile: 0, Other: 0};

    pets.forEach(pet => {
        if (counts[pet.type] !== undefined) {
            counts[pet.type]++;
        }
    });

    return counts;
}


app.get("/", (req, res) => {
    res.render("index", {
        pageCSS:"/css/landing.css",
        activePage: "home"
    });
});

app.get("/browse", (req, res) => {
    const selectedShelterId = req.query.shelterId || "";
    const selectedShelter = shelters.find(s => s.id === selectedShelterId);

    const petTypes = ["All", "Cat", "Dog", "Bird", "Reptile", "Other"];
    const petCounts = selectedShelter  
        ? getPetTypes(selectedShelter.pets)
        : {};

    const requestedType = req.query.type || "All";
    const activeType = petTypes.includes(requestedType) &&
        (requestedType === "All" || petCounts[requestedType] > 0)
        ? requestedType
        : "All";
    
    const filteredPets = selectedShelter
        ? selectedShelter.pets.filter(
            p => activeType === "All" || p.type === activeType
        )
        : [];

    res.render("browse", {
        pageCSS: "/css/browse.css",
        activePage: "browse",
        shelters: shelters,
        selectedShelterId: selectedShelter ? selectedShelterId : "",
        selectedShelter: selectedShelter,
        petTypes: petTypes,
        petCounts: petCounts,
        activeType: activeType,
        filteredPets: filteredPets
    });
});

app.get("/about", (req, res) => {
    res.render("about", {
        pageCSS: "/css/about.css",
        activePage: "about",
        aboutData: aboutData
    });
});

app.get("/details", (req, res) => {
    const shelterId = req.query.shelterId;
    const petId = req.query.petId;

    const shelter = shelters.find(s => s.id === shelterId);
    const pet = shelter ? findPet(shelterId, petId) : undefined;

    if (!shelterId || !petId) {
        return res.status(400).send("Missing shelter ID and/or pet ID");
    }

    if (!pet) {
        return res.status(404).send("Pet not found");
    }

    // increment the pet's view count
    const newViews = (Number(pet.views) || 0) + 1;

    // save the updated view count to the shelter's JSON file
    const filePath = path.join(
        __dirname, "data", "shelters", shelter.fileName
    );

    try {
        const updatedShelter = {
            ...shelter,
            pets: shelter.pets.map(p =>
                p.id === petId
                    ? { ...p, views: newViews }
                    : p
            )
        };

        fs.writeFileSync(
            filePath,
            JSON.stringify(updatedShelter, (key, value) => {
                return key === "fileName" ? undefined : value;
            }, 4)
        );

        // update the pet in memory after saving
        pet.views = newViews;
    } catch (error) {
        console.error(error);
        return res.status(500).send("Failed to update pet views");
    }

    const processingFee = shelter
        ? Number(shelter.processingFee || 30)
        : 30;
    
    const totalFee = pet
        ? Number(pet.adoptionFee) + processingFee
        : 0;

    let applyUrl = "";

    if (pet) {
        const params = new URLSearchParams({
            petId: pet.id,
            petName: pet.name,
            petType: pet.type,
            petBreed: pet.breed,
            adoptionFee: pet.adoptionFee,
            processingFee: processingFee,
            shelterId: shelterId
        });

        applyUrl = "/apply?" + params.toString();
    }

    res.render("pet", {
        pageCSS: "/css/pet.css",
        activePage: "browse",
        pet: pet,
        shelterId: shelterId || "",
        processingFee: processingFee,
        totalFee: totalFee,
        applyUrl: applyUrl
    });
});

app.get("/apply", (req, res) => {
    const shelterId = req.query.shelterId;
    const petId = req.query.petId;

    const shelter = shelters.find(s => s.id === shelterId);
    const pet = shelter ? findPet(shelterId, petId) : undefined;

    const processingFee = shelter
        ? Number(shelter.processingFee || 30)
        : 30;

    const totalFee = pet
        ? Number(pet.adoptionFee) + processingFee
        : 0;

    res.render("apply", {
        pageCSS: "/css/apply.css",
        activePage: "browse",
        pet: pet,
        processingFee: processingFee,
        totalFee: totalFee
    });
});

app.post("/submit-application", (req, res) => {
    try {
        // express automatically parses json req body!
        const application = req.body;

        // add current date/time (unique id and status)
        application.date = new Date().toLocaleString("en-CA", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
        });

        application.applicationId = "a" + (applications.length + 1);
        application.status = "Unprocessed";

        // store application
        applications.push(application);

        res.status(200).send("Application received");
    } catch (e) {
        console.error(e);
        res.status(400).send("Invalid application data");
    }
});

app.get("/admin/applications", (req, res) => {
    const applicationRows = applications.map(app => {
        const pet = findPet(app.shelterId, app.petId);

        return {
            ...app,
            petType: pet ? pet.type: "N/A"
        };
    });

    const selectedId = req.query.id;

    const selectedApp = applications.find(
        app => app.applicationId === selectedId
    );

    const selectedPet = selectedApp
        ? findPet(selectedApp.shelterId, selectedApp.petId)
        : undefined;

    const statuses = [
        "Unprocessed",
        "Pending",
        "Approved",
        "Rejected"
    ];

    res.render("applications", {
        pageCSS: "/css/applications.css",
        activePage: "applications",
        applicationRows: applicationRows,
        selectedApp: selectedApp,
        selectedPet: selectedPet,
        statuses: statuses
    });
});

app.put("/admin/applications-update", (req, res) => {
    const {applicationId, status} = req.body;

    const validStatuses = [
        "Unprocessed",
        "Pending",
        "Approved",
        "Rejected"
    ];

    const application = applications.find(
        app => app.applicationId === applicationId
    );

    if (!application) {
        return res.status(404).send("Application not found");
    }

    if (!validStatuses.includes(status)) {
        return res.status(400).send("Invalid application status");
    }

    application.status = status;

    res.status(200).send("Application " + applicationId + " updated");
});


app.get("/shelters/pets", (req, res) => {
    const shelterId = req.query.shelterId;
    const petId = req.query.petId;

    if (!shelterId || !petId) {
        return res.status(404).send("Missing pet ID and/or shelter ID");
    }

    const pet = findPet(shelterId, petId);

    if (!pet) {
        return res.status(404).send("Pet not found");
    }

    res.json(pet);
});

app.get("/admin/applications-details", (req, res) => {
    const applicationId = req.query.id;

    if (!applicationId) {
        return res.status(404).send("Missing application ID");
    }

    const application = applications.find(
        app => app.applicationId === applicationId
    );

    if (!application) {
        return res.status(404).send("Application not found");
    }

    res.json(application);
});


app.get("/shelters", (req, res) => {
    if (req.query.id) {
        const shelter = shelters.find(
            s => s.id === req.query.id
        );

        if (!shelter) {
            return res.status(404).send("Shelter not found");
        }

        return res.json(shelter);
    }

    const shelterData = shelters.map(shelter => ({
        id: shelter.id,
        name: shelter.name,
        city: shelter.city,
        processingFee: shelter.processingFee
    }));

    res.json(shelterData);
});

app.get("/admin/shelters", (req, res) => {
    const shelterData = shelters.map(shelter => ({
        id: shelter.id,
        name: shelter.name,
        city: shelter.city,
        processingFee: shelter.processingFee,
        petCount: shelter.pets.length
    }));

    if (req.accepts(["html", "json"]) === "json") {
        return res.json({
            count: shelterData.length,
            shelters: shelterData
        });
    }

    res.render("shelters", {
        pageCSS: "/css/shelters.css",
        activePage: "shelters",
        shelters: shelterData
    });
});

app.post("/admin/shelters", (req, res) => {
    const { name, city, processingFee } = req.body;

    // checking that all fields have valid values
    if (
        typeof name !== "string" || !name.trim() ||
        typeof city !== "string" || !city.trim() ||
        processingFee === "" || processingFee === null ||
        processingFee === undefined ||
        !Number.isFinite(Number(processingFee)) ||
        Number(processingFee) < 0
    ) {
        return res.status(400).send("Invalid shelter information");
    }

    try {
        const nextIDs = getNextIDs();
        const shelterId = "s" + nextIDs.nextShelterId;

        const newShelter = {
            id: shelterId,
            name:  name.trim(),
            city: city.trim(),
            processingFee: Number(processingFee),
            pets: []
        };

        // save shelter as json file
        const fileName = shelterId + ".json";
        const filePath = path.join(
            __dirname, "data", "shelters", fileName
        );

        fs.writeFileSync(filePath, JSON.stringify(newShelter, null, 4), {
            flag: "wx" // NOTE TO SELF: creates a new file but fail if it already exts (so we don't overwrite existing shelter!!)
        });

        // update next available shelter ID
        nextIDs.nextShelterId++;
        saveNextIDs(nextIDs);

        newShelter.fileName = fileName;
        shelters.push(newShelter);

        res.status(201).json(newShelter);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to add shelter");
    }
});


app.delete("/admin/shelters/:sID", (req, res) => {
    const shelterId = req.params.sID;

    // Find the shelter in the array
    const shelterIndex = shelters.findIndex(shelter => shelter.id === shelterId);

    if (shelterIndex === -1) {
        return res.status(404).send("Shelter not found");
    }

    // Find the shelter's JSON file
    const filePath = path.join(
        __dirname, "data", "shelters", shelters[shelterIndex].fileName
    );

    try {
        // Delete the shelter's JSON file
        fs.unlinkSync(filePath);

        // Remove the shelter from the server's array
        shelters.splice(shelterIndex, 1);

        res.status(200).send("Shelter deleted successfully");
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to delete shelter");
    }
});


app.get("/admin/shelters/:sID", (req, res) => {
    const shelterId = req.params.sID;

    // Find the requested shelter
    const shelter = shelters.find(s => s.id === shelterId);

    if (!shelter) {
        return res.status(404).send("Shelter not found");
    }

    // Return JSON if the client requests JSON
    if (req.accepts(["html", "json"]) === "json") {
        return res.json(shelter);
    }

    // Otherwise render the shelter management page
    res.render("shelterInfo", {
        pageCSS: "/css/shelterInfo.css",
        activePage: "shelters",
        shelter: shelter
    });
});



app.put("/admin/shelters/:sID", (req, res) => {
    const shelterId = req.params.sID;
    const { id, name, city, processingFee } = req.body;

    // find the shelter
    const shelter = shelters.find(s => s.id === shelterId);

    if (!shelter) {
        return res.status(404).send("Shelter not found");
    }

    // validate the information
    if (
        id !== shelterId ||
        typeof name !== "string" || !name.trim() ||
        typeof city !== "string" || !city.trim() ||
        processingFee === "" || processingFee === null ||
        processingFee === undefined ||
        !Number.isFinite(Number(processingFee)) ||
        Number(processingFee) < 0
    ) {
        return res.status(400).send("Invalid shelter information");
    }

    const updatedShelter = {
        ...shelter,
        name: name.trim(),
        city: city.trim(),
        processingFee: Number(processingFee)
    };

    const filePath = path.join(
        __dirname, "data", "shelters", shelter.fileName
    );

    try {
        // save updated shelter information to disk
        fs.writeFileSync(
            filePath,
            JSON.stringify(updatedShelter, (key, value) => {
                return key === "fileName" ? undefined : value;
        }, 4));

        // update the shelter in memory
        Object.assign(shelter, updatedShelter);

        res.status(200).send("Shelter updated successfully");
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to update shelter");
    }
});


app.post("/admin/shelters/:sID/pets", upload.single("petImage"), (req, res) => {
    const shelterId = req.params.sID;

    // find the shelter
    const shelter = shelters.find(s => s.id === shelterId);

    if (!shelter) {
        return res.status(404).send("Shelter not found");
    }

    const {
        type, name, breed, age,
        adoptionFee, health, traits
    } = req.body;

    const petTraits = Array.isArray(traits)
        ? traits
        : traits ? [traits] : [];

    // validate required fields
    if (
        !["Cat", "Dog", "Bird", "Reptile", "Other"].includes(type) ||
        typeof name !== "string" || !name.trim() ||
        typeof breed !== "string" || !breed.trim() ||
        age === "" || age === null || age === undefined ||
        !Number.isFinite(Number(age)) || Number(age) < 0 ||
        adoptionFee === "" || adoptionFee === null ||
        adoptionFee === undefined ||
        !Number.isFinite(Number(adoptionFee)) || Number(adoptionFee) < 0 ||
        typeof health !== "string" || !health.trim() ||
        petTraits.length === 0 ||
        petTraits.some(t => typeof t !== "string" || !t.trim())
    ) {
        return res.status(400).send("Invalid pet information");
    }

    try {
        const nextIDs = getNextIDs();
        const petId = "p" + nextIDs.nextPetId;

        const newPet = {
            id: petId,
            type: type,
            name: name.trim(),
            breed: breed.trim(),
            age: Number(age),
            adoptionFee: Number(adoptionFee),
            health: health.trim(),
            traits: petTraits.map(t => t.trim()),
            image: req.file
                ? "images/" + req.file.filename
                : "images/unknownPet.jpg",
            daysAtShelter: 1
        };

        // sve the updated shelter to disk
        const filePath = path.join(
            __dirname, "data", "shelters", shelter.fileName
        );

        const updatedShelter = {
            ...shelter,
            pets: [...shelter.pets, newPet]
        };

        fs.writeFileSync(
            filePath,
            JSON.stringify(updatedShelter, (key, value) => {
                return key === "fileName" ? undefined : value;
        }, 4));

        // update the next available pet ID
        nextIDs.nextPetId++;
        saveNextIDs(nextIDs);

        // update the shelter in memory
        shelter.pets.push(newPet);

        res.status(201).json(newPet);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to add pet");
    }
});


app.put("/admin/shelters/:sID/pets/:pID", upload.single("petImage"), (req, res) => {
    const shelterId = req.params.sID;
    const petId = req.params.pID;

    // find the shelter
    const shelter = shelters.find(s => s.id === shelterId);

    if (!shelter) {
        return res.status(404).send("Shelter not found");
    }

    // find the pet within that shelter
    const pet = shelter.pets.find(p => p.id === petId);

    if (!pet) {
        return res.status(404).send("Pet not found");
    }

    const {
        type, name, breed, age,
        adoptionFee, health, traits
    } = req.body;

    const petTraits = Array.isArray(traits)
        ? traits
        : traits ? [traits] : [];

    // validate the updated information
    if (
        !["Cat", "Dog", "Bird", "Reptile", "Other"].includes(type) ||
        typeof name !== "string" || !name.trim() ||
        typeof breed !== "string" || !breed.trim() ||
        age === "" || age === null || age === undefined ||
        !Number.isFinite(Number(age)) || Number(age) < 0 ||
        adoptionFee === "" || adoptionFee === null ||
        adoptionFee === undefined ||
        !Number.isFinite(Number(adoptionFee)) || Number(adoptionFee) < 0 ||
        typeof health !== "string" || !health.trim() ||
        petTraits.length === 0 ||
        petTraits.some(t => typeof t !== "string" || !t.trim())
    ) {
        return res.status(400).send("Invalid pet information");
    }

    // create an updated version of the pet
    const updatedPet = {
        ...pet,
        type: type,
        name: name.trim(),
        breed: breed.trim(),
        age: Number(age),
        adoptionFee: Number(adoptionFee),
        health: health.trim(),
        traits: petTraits.map(t => t.trim()),
        image: req.file
            ? "images/" + req.file.filename
            : pet.image
    };

    const filePath = path.join(
        __dirname, "data", "shelters", shelter.fileName
    );

    try {
        // replace the pet in the shelter data
        const updatedShelter = {
            ...shelter,
            pets: shelter.pets.map(p =>
                p.id === petId ? updatedPet : p
            )
        };

        // save the updated shelter to disk
        fs.writeFileSync(
            filePath,
            JSON.stringify(updatedShelter, (key, value) => {
                return key === "fileName" ? undefined : value;
        }, 4));

        // update the pet in memory
        Object.assign(pet, updatedPet);

        res.status(200).json(updatedPet);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to update pet");
    }
});


app.delete("/admin/shelters/:sID/pets/:pID", (req, res) => {
    const shelterId = req.params.sID;
    const petId = req.params.pID;

    // find the shelter
    const shelter = shelters.find(s => s.id === shelterId);

    if (!shelter) {
        return res.status(404).send("Shelter not found");
    }

    // find the pet
    const pet = shelter.pets.find(p => p.id === petId);

    if (!pet) {
        return res.status(404).send("Pet not found");
    }

    try {
        // create an updated shelter without this pet
        const updatedShelter = {
            ...shelter,
            pets: shelter.pets.filter(p => p.id !== petId)
        };

        const filePath = path.join(
            __dirname, "data", "shelters", shelter.fileName
        );

        // sve the updated shelter to disk
        fs.writeFileSync(
            filePath,
            JSON.stringify(updatedShelter, (key, value) => {
                return key === "fileName" ? undefined : value;
        }, 4));

        // update the shelter in memory
        shelter.pets = updatedShelter.pets;

        res.status(200).json({
            message: "Pet deleted successfully"
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to delete pet");
    }
});


app.listen(3000, () => {
    console.log("Adoption Company Server running on http://localhost:3000");
})
