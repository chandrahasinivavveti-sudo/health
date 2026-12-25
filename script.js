
/* =========================================
   PHARMA RX - APPLICATION
   Firebase Authentication + Drug Search
   Quiz + History + Settings
========================================= */

import { initializeApp } from
"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    FacebookAuthProvider,
    signOut,
    onAuthStateChanged
} from
"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* =========================================
   1. FIREBASE CONFIGURATION

   Replace these values with your Firebase
   project configuration.
========================================= */

const firebaseConfig = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    appId: "YOUR_FIREBASE_APP_ID"
};

let auth = null;
let facebookProvider = null;
let firebaseReady = false;

try {
    if (
        firebaseConfig.apiKey !== "YOUR_FIREBASE_API_KEY" &&
        firebaseConfig.projectId !== "YOUR_PROJECT_ID"
    ) {
        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        facebookProvider = new FacebookAuthProvider();
        firebaseReady = true;
    }
} catch (error) {
    console.error("Firebase initialization:", error);
}


/* =========================================
   2. APPLICATION STATE
========================================= */

const $ = id => document.getElementById(id);

let currentUser = null;
let authMode = "login";
let currentDrug = null;
let controller = null;

let historyEnabled = true;
let quizCount = 10;
let quizQuestions = [];
let questionIndex = 0;
let score = 0;
let answered = false;
let userAnswers = [];

const FDA = "https://api.fda.gov/drug/label.json";
const RX = "https://rxnav.nlm.nih.gov/REST";

function currentStorageKey() {
    return currentUser
        ? `pharmarx_${currentUser.uid}`
        : "pharmarx_guest";
}

function readData() {
    try {
        return JSON.parse(
            localStorage.getItem(currentStorageKey())
        ) || {
            history: [],
            settings: {
                theme: "dark",
                history: true,
                quizCount: 10
            }
        };
    } catch {
        return {
            history: [],
            settings: {
                theme: "dark",
                history: true,
                quizCount: 10
            }
        };
    }
}

function saveData(data) {
    localStorage.setItem(
        currentStorageKey(),
        JSON.stringify(data)
    );
}


/* =========================================
   3. AUTHENTICATION
========================================= */

function openModal(id) {
    $(id).classList.remove("hidden");
    $("dropdown").classList.add("hidden");
}

function closeModal(id) {
    $(id).classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
        closeModal(button.dataset.close);
    });
});

function showAuthMessage(message, error = false) {
    $("authMessage").textContent = message;
    $("authMessage").style.color =
        error ? "#f08080" : "var(--cyan)";
}

function openLogin() {
    authMode = "login";
    $("authTitle").textContent = "Welcome to PHARMA RX";
    $("authSubmit").textContent = "LOGIN";
    $("toggleAuth").textContent =
        "New user? Create an account";
    $("authPassword").value = "";
    showAuthMessage("");
    openModal("authModal");
}

$("toggleAuth").addEventListener("click", () => {

    authMode = authMode === "login" ? "signup" : "login";

    $("authTitle").textContent =
        authMode === "signup"
            ? "Create Your Account"
            : "Welcome to PHARMA RX";

    $("authSubmit").textContent =
        authMode === "signup" ? "CREATE ACCOUNT" : "LOGIN";

    $("toggleAuth").textContent =
        authMode === "signup"
            ? "Already have an account? Login"
            : "New user? Create an account";

    showAuthMessage("");
});

$("authForm").addEventListener("submit", async event => {

    event.preventDefault();

    if (!firebaseReady) {
        showAuthMessage(
            "Configure Firebase first in script.js to enable real login.",
            true
        );
        return;
    }

    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;

    $("authSubmit").disabled = true;
    showAuthMessage("Connecting securely...");

    try {

        if (authMode === "signup") {
            await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );
        } else {
            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );
        }

        closeModal("authModal");
        $("authForm").reset();

    } catch (error) {

        const messages = {
            "auth/email-already-in-use":
                "This email already has an account.",
            "auth/invalid-email":
                "Please enter a valid email.",
            "auth/weak-password":
                "Password should contain at least 6 characters.",
            "auth/invalid-credential":
                "Incorrect email or password.",
            "auth/user-not-found":
                "No account found with this email."
        };

        showAuthMessage(
            messages[error.code] || error.message,
            true
        );

    } finally {
        $("authSubmit").disabled = false;
    }
});


/* FACEBOOK LOGIN */

$("facebookLogin").addEventListener("click", async () => {

    if (!firebaseReady) {
        showAuthMessage(
            "Configure Firebase and Facebook OAuth first.",
            true
        );
        return;
    }

    try {

        await signInWithPopup(auth, facebookProvider);
        closeModal("authModal");

    } catch (error) {

        showAuthMessage(
            error.message || "Facebook login failed.",
            true
        );
    }
});


/* LOGOUT */

async function logoutUser() {

    if (firebaseReady && auth?.currentUser) {
        try {
            await signOut(auth);
        } catch (error) {
            alert("Logout failed: " + error.message);
        }
    }

    currentUser = null;
    applyUserInterface();
    closeModal("profileModal");
}

$("profileLogout").addEventListener("click", logoutUser);


/* USER STATUS */

if (firebaseReady) {

    onAuthStateChanged(auth, user => {

        currentUser = user || null;

        applyUserInterface();

    });

} else {

    applyUserInterface();
}

function applyUserInterface() {

    const name = currentUser
        ? currentUser.email.split("@")[0]
        : "Account";

    $("profileButton").textContent =
        "👤 " + name;

    $("profileEmail").textContent =
        currentUser
            ? currentUser.email
            : "Guest account";

    $("profileLogin").classList.toggle(
        "hidden",
        !!currentUser
    );

    $("profileLogout").classList.toggle(
        "hidden",
        !currentUser
    );

    loadSettings();
    renderLibrary("history");
}


/* =========================================
   4. MENU AND NAVIGATION
========================================= */

$("menuButton").addEventListener("click", () => {
    $("dropdown").classList.toggle("hidden");
});

$("profileButton").addEventListener("click", () => {
    $("dropdown").classList.toggle("hidden");
});

document.addEventListener("click", event => {

    if (
        !event.target.closest("#dropdown") &&
        !event.target.closest("#menuButton") &&
        !event.target.closest("#profileButton")
    ) {
        $("dropdown").classList.add("hidden");
    }
});

document.querySelectorAll(".dropdown button").forEach(button => {

    button.addEventListener("click", () => {

        const action = button.dataset.action;

        $("dropdown").classList.add("hidden");

        if (action === "login") openLogin();

        if (action === "profile") openModal("profileModal");

        if (action === "settings") openModal("settingsModal");

        if (action === "history") navigate("history");

        if (action === "marked") navigate("marked");

        if (action === "archived") navigate("archived");

        if (action === "logout") logoutUser();
    });
});

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {
        navigate(button.dataset.page);
    });
});

function navigate(page) {

    document.querySelectorAll(".page").forEach(section => {
        section.classList.add("hidden");
    });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.remove("active");
    });

    if (page === "home") {
        $("homePage").classList.remove("hidden");
    }

    if (page === "quiz") {
        $("quizPage").classList.remove("hidden");
    }

    if (["history", "marked", "archived"].includes(page)) {
        $("libraryPage").classList.remove("hidden");
        renderLibrary(page);
    }

    const selected = document.querySelector(
        `.nav-item[data-page="${page}"]`
    );

    if (selected) selected.classList.add("active");

    window.scrollTo({ top: 0, behavior: "smooth" });
}


/* =========================================
   5. SETTINGS AND THEMES
========================================= */

function loadSettings() {

    const data = readData();
    const settings = data.settings;

    historyEnabled = settings.history !== false;
    quizCount = Number(settings.quizCount) || 10;

    $("themeSelect").value = settings.theme || "dark";
    $("historyToggle").checked = historyEnabled;
    $("quizCount").value = String(quizCount);

    document.body.classList.toggle(
        "light",
        settings.theme === "light"
    );
}

$("saveSettings").addEventListener("click", () => {

    const data = readData();

    data.settings = {
        theme: $("themeSelect").value,
        history: $("historyToggle").checked,
        quizCount: Number($("quizCount").value)
    };

    saveData(data);

    loadSettings();

    closeModal("settingsModal");
});

$("themeSelect").addEventListener("change", event => {

    document.body.classList.toggle(
        "light",
        event.target.value === "light"
    );
});


/* =========================================
   6. DRUG SEARCH AND INFORMATION
========================================= */

const fields = {
    overview: ["description", "clinical_pharmacology"],
    drugClass: [
        "pharmacologic_class",
        "openfda.pharm_class_epc",
        "openfda.pharm_class_cs",
        "openfda.pharm_class_moa"
    ],
    uses: ["indications_and_usage", "purpose"],
    dosage: ["dosage_and_administration"],
    routes: ["dosage_and_administration", "administration"],
    adrs: ["adverse_reactions", "postmarketing_experience"],
    contra: ["contraindications"],
    precautions: ["warnings_and_precautions", "warnings"],
    interactions: ["drug_interactions"],
    pregnancy: [
        "pregnancy",
        "lactation",
        "nursing_mothers",
        "use_in_specific_populations"
    ],
    overdose: ["overdosage"],
    storage: ["storage_and_handling"],
    counselling: [
        "patient_counseling_information",
        "information_for_patients",
        "instructions_for_use"
    ],
    monitoring: ["laboratory_tests", "monitoring"],
    moa: ["mechanism_of_action"]
};

function getNested(object, path) {
    return path.split(".").reduce(
        (value, key) => value?.[key],
        object
    );
}

function extract(value) {

    if (!value) return [];

    const values = Array.isArray(value) ? value : [value];

    return values.flatMap(item =>
        String(item)
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .split(/(?<=[.!?])\s+|[\r\n]+/)
            .map(x => x.trim())
            .filter(x => x.length > 15)
    );
}

function collect(label, keys, limit = 6) {

    const output = [];

    keys.forEach(key => {
        output.push(...extract(getNested(label, key)));
    });

    return [...new Set(output)].slice(0, limit);
}

function renderList(id, items, limit = 7) {

    const element = $(id);
    element.replaceChildren();

    items = [...new Set(items)].slice(0, limit);

    if (!items.length) {
        const p = document.createElement("p");
        p.className = "empty-info";
        p.textContent =
            "Not available in the retrieved label. Verify with the official product information.";
        element.appendChild(p);
        return;
    }

    const ul = document.createElement("ul");

    items.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
    });

    element.appendChild(ul);
}

function renderParagraph(id, items) {

    const element = $(id);
    element.replaceChildren();

    const p = document.createElement("p");

    p.textContent = items.length
        ? items.slice(0, 3).join(" ")
        : "Information not available in the retrieved label.";

    element.appendChild(p);
}

async function fetchFDA(query, signal) {

    const terms = [
        `openfda.generic_name:"${query}"`,
        `openfda.brand_name:"${query}"`,
        `openfda.substance_name:"${query}"`
    ];

    for (const term of terms) {

        const url =
            `${FDA}?search=${encodeURIComponent(term)}&limit=15`;

        const response = await fetch(url, { signal });

        if (!response.ok) continue;

        const data = await response.json();

        if (data.results?.length) return data.results;
    }

    return [];
}

async function fetchRxNorm(query, signal) {

    const url =
        `${RX}/drugs.json?name=${encodeURIComponent(query)}`;

    try {
        const response = await fetch(url, { signal });
        if (!response.ok) return [];

        const data = await response.json();

        return data.drugGroup?.conceptGroup || [];

    } catch (error) {
        if (error.name === "AbortError") throw error;
        return [];
    }
}

async function fetchBrands(groups, signal) {

    const brands = new Set();

    const ids = [];

    groups.forEach(group => {

        (group.conceptProperties || []).forEach(item => {

            if (item.name) brands.add(item.name);
            if (item.rxcui) ids.push(item.rxcui);

        });
    });

    const results = await Promise.allSettled(
        [...new Set(ids)].slice(0, 3).map(async id => {

            const response = await fetch(
                `${RX}/rxcui/${encodeURIComponent(id)}/related.json?tty=BN`,
                { signal }
            );

            if (!response.ok) return [];

            const data = await response.json();

            return (data.relatedGroup?.conceptGroup || [])
                .flatMap(group => group.conceptProperties || [])
                .map(item => item.name);
        })
    );

    results.forEach(result => {
        if (result.status === "fulfilled") {
            result.value.forEach(name => brands.add(name));
        }
    });

    return [...brands];
}

function displayBrands(items) {

    const element = $("brands");
    element.replaceChildren();

    const brands = [...new Set(items)].slice(0, 15);

    if (!brands.length) {
        element.textContent = "No verified brand names found.";
        return;
    }

    brands.forEach(name => {
        const span = document.createElement("span");
        span.className = "brand-chip";
        span.textContent = name;
        element.appendChild(span);
    });
}

function createMOA(description) {

    $("moaDescription").textContent = description ||
        "A specific mechanism was not found in the retrieved label. The following is an illustrative general drug-action sequence, not a verified drug-specific mechanism.";

    const container = $("moaFlow");
    container.replaceChildren();

    const steps = [
        "Drug administration",
        "Drug reaches its site of action",
        "Interaction with biological target",
        "Pharmacological response",
        "Therapeutic effect"
    ];

    steps.forEach((step, index) => {

        const node = document.createElement("div");
        node.className = "flow-step";
        node.textContent = step;
        node.style.animationDelay = `${index * .15}s`;

        container.appendChild(node);

        if (index < steps.length - 1) {
            const arrow = document.createElement("div");
            arrow.className = "flow-arrow";
            arrow.textContent = "↓";
            container.appendChild(arrow);
        }
    });
}

function createReferences(query) {

    const sources = [
        {
            name: "OpenFDA Drug Labels",
            url: "https://open.fda.gov/apis/drug/label/",
            detail: "Official drug-label data"
        },
        {
            name: "DailyMed",
            url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(query)}`,
            detail: "Official medicine labeling"
        },
        {
            name: "PubChem",
            url: `https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(query)}`,
            detail: "Chemical structure information"
        },
        {
            name: "RxNorm",
            url: "https://rxnav.nlm.nih.gov/",
            detail: "Standard drug names and brand concepts"
        },
        {
            name: "MedlinePlus",
            url: "https://medlineplus.gov/druginformation.html",
            detail: "Patient medicine information"
        }
    ];

    const container = $("references");
    container.replaceChildren();

    sources.forEach(source => {

        const box = document.createElement("div");
        box.className = "reference-item";

        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.name + " ↗";

        const detail = document.createElement("p");
        detail.textContent = source.detail;

        box.append(link, detail);
        container.appendChild(box);
    });
}

function loadChemicalImage(query) {

    const image = $("chemicalImage");
    const fallback = $("imageFallback");

    image.style.display = "block";
    fallback.style.display = "none";

    image.onload = () => {
        image.style.display = "block";
        fallback.style.display = "none";
    };

    image.onerror = () => {
        image.style.display = "none";
        fallback.style.display = "block";
    };

    image.src =
        `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(query)}/PNG`;
}

function displayDrug(label, query) {

    const fda = label.openfda || {};

    const name =
        fda.generic_name?.[0] ||
        fda.brand_name?.[0] ||
        query;

    $("drugName").textContent = name;
    $("visualName").textContent = name;

    $("drugSubtitle").textContent =
        fda.pharm_class_epc?.join(" · ") ||
        "Official drug-label information";

    renderParagraph("overview", collect(label, fields.overview, 3));
    renderList("drugClass", collect(label, fields.drugClass));
    renderList("uses", collect(label, fields.uses, 8));
    renderList("dosage", collect(label, fields.dosage, 7));
    renderList("routes", collect(label, fields.routes, 6));
    renderList("adrs", collect(label, fields.adrs, 8));
    renderList("contra", collect(label, fields.contra, 7));
    renderList("precautions", collect(label, fields.precautions, 8));
    renderList("interactions", collect(label, fields.interactions, 8));
    renderList("pregnancy", collect(label, fields.pregnancy, 7));
    renderList("overdose", collect(label, fields.overdose, 7));
    renderList("storage", collect(label, fields.storage, 6));
    renderList("counselling", collect(label, fields.counselling, 7));
    renderList("monitoring", collect(label, fields.monitoring, 6));

    createMOA(collect(label, fields.moa, 4).join(" "));

    displayBrands(fda.brand_name || []);

    loadChemicalImage(name);
    createReferences(name);

    currentDrug = {
        name,
        generic: fda.generic_name?.[0] || name,
        brandNames: fda.brand_name || []
    };

    saveDrugToHistory(currentDrug);
    updateDrugButtons();
}

async function searchDrug() {

    const query = $("drugInput").value.trim();

    if (!query) {
        showDrugError("Please enter a drug name.");
        return;
    }

    if (controller) controller.abort();

    controller = new AbortController();
    const signal = controller.signal;

    $("results").classList.add("hidden");
    $("error").classList.add("hidden");
    $("loading").classList.remove("hidden");
    $("searchBtn").disabled = true;

    try {

        const [labels, rxGroups] = await Promise.all([
            fetchFDA(query, signal),
            fetchRxNorm(query, signal)
        ]);

        if (!labels.length) {
            throw new Error(
                "No matching FDA label found. Try a generic name or check spelling."
            );
        }

        const priority = [
            "description",
            "indications_and_usage",
            "dosage_and_administration",
            "mechanism_of_action",
            "adverse_reactions",
            "contraindications",
            "warnings_and_precautions",
            "drug_interactions",
            "pregnancy",
            "overdosage",
            "storage_and_handling"
        ];

        const best = [...labels].sort((a, b) => {

            const score = label =>
                priority.filter(key => label[key]?.length).length;

            return score(b) - score(a);

        })[0];

        if (signal.aborted) return;

        displayDrug(best, query);

        $("results").classList.remove("hidden");

        $("results").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        // Retrieve additional brand concepts.
        fetchBrands(rxGroups, signal).then(brands => {

            if (!signal.aborted && brands.length) {
                displayBrands([
                    ...(best.openfda?.brand_name || []),
                    ...brands
                ]);
            }

        }).catch(() => {});

    } catch (error) {

        if (error.name !== "AbortError") {
            showDrugError(error.message);
        }

    } finally {

        if (controller?.signal === signal) {
            $("loading").classList.add("hidden");
            $("searchBtn").disabled = false;
        }
    }
}

function showDrugError(message) {
    $("error").textContent = message;
    $("error").classList.remove("hidden");
}

$("searchBtn").addEventListener("click", searchDrug);

$("drugInput").addEventListener("keydown", event => {
    if (event.key === "Enter") searchDrug();
});


/* =========================================
   7. HISTORY, MARKED AND ARCHIVED
========================================= */

function saveDrugToHistory(drug) {

    if (!historyEnabled) return;

    const data = readData();

    const existing = data.history.find(
        item => item.name.toLowerCase() === drug.name.toLowerCase()
    );

    if (existing) {
        existing.searchedAt = new Date().toISOString();
        existing.generic = drug.generic;
    } else {
        data.history.unshift({
            id: crypto.randomUUID(),
            name: drug.name,
            generic: drug.generic,
            searchedAt: new Date().toISOString(),
            marked: false,
            archived: false
        });
    }

    // Retain the latest 100 searches.
    data.history = data.history.slice(0, 100);

    saveData(data);
}

function updateDrugButtons() {

    if (!currentDrug) return;

    const data = readData();

    const item = data.history.find(
        x => x.name.toLowerCase() ===
             currentDrug.name.toLowerCase()
    );

    $("markDrug").textContent =
        item?.marked ? "★ Marked" : "☆ Mark";

    $("archiveDrug").textContent =
        item?.archived ? "↩ Restore" : "▣ Archive";
}

$("markDrug").addEventListener("click", () => {

    if (!currentDrug) return;

    const data = readData();

    const item = data.history.find(
        x => x.name.toLowerCase() ===
             currentDrug.name.toLowerCase()
    );

    if (!item) return;

    item.marked = !item.marked;

    saveData(data);
    updateDrugButtons();
});

$("archiveDrug").addEventListener("click", () => {

    if (!currentDrug) return;

    const data = readData();

    const item = data.history.find(
        x => x.name.toLowerCase() ===
             currentDrug.name.toLowerCase()
    );

    if (!item) return;

    item.archived = !item.archived;

    saveData(data);
    updateDrugButtons();
});

function renderLibrary(type) {

    const data = readData();

    const container = $("libraryItems");
    container.replaceChildren();

    const titles = {
        history: "Search History",
        marked: "Marked Medicines",
        archived: "Archived Medicines"
    };

    const descriptions = {
        history: "All medicines you have searched.",
        marked: "Your saved and marked medicines.",
        archived: "Your archived drug records."
    };

    $("libraryTitle").textContent = titles[type];
    $("libraryDescription").textContent = descriptions[type];

    let items = data.history;

    if (type === "marked") {
        items = items.filter(x => x.marked);
    }

    if (type === "archived") {
        items = items.filter(x => x.archived);
    }

    if (type === "history") {
        items = items.filter(x => !x.archived);
    }

    if (!items.length) {
        const empty = document.createElement("div");
        empty.className = "empty-library";
        empty.textContent = "No medicines found in this section yet.";
        container.appendChild(empty);
        return;
    }

    items.forEach(item => {

        const row = document.createElement("div");
        row.className = "library-item";

        const info = document.createElement("div");

        const heading = document.createElement("h3");
        heading.textContent = item.name;

        const date = document.createElement("p");
        date.textContent =
            "Last searched: " +
            new Date(item.searchedAt).toLocaleString();

        info.append(heading, date);

        const actions = document.createElement("div");
        actions.className = "library-actions";

        const open = document.createElement("button");
        open.textContent = "↗ Open";
        open.addEventListener("click", () => {
            $("drugInput").value = item.name;
            navigate("home");
            searchDrug();
        });

        const mark = document.createElement("button");
        mark.textContent = item.marked ? "★ Unmark" : "☆ Mark";

        mark.addEventListener("click", () => {
            changeLibraryItem(item.id, "marked");
            renderLibrary(type);
        });

        const archive = document.createElement("button");
        archive.textContent =
            item.archived ? "↩ Restore" : "▣ Archive";

        archive.addEventListener("click", () => {
            changeLibraryItem(item.id, "archived");
            renderLibrary(type);
        });

        const remove = document.createElement("button");
        remove.textContent = "✕ Delete";

        remove.addEventListener("click", () => {

            if (!confirm(`Delete ${item.name} from history?`)) return;

            const latest = readData();
            latest.history = latest.history.filter(
                x => x.id !== item.id
            );

            saveData(latest);
            renderLibrary(type);
        });

        actions.append(open, mark, archive, remove);
        row.append(info, actions);
        container.appendChild(row);
    });
}

function changeLibraryItem(id, property) {

    const data = readData();

    const item = data.history.find(x => x.id === id);

    if (!item) return;

    item[property] = !item[property];

    saveData(data);
}


/* =========================================
   8. RANDOM PHARMACOLOGY QUIZ
========================================= */

const questionBank = [

{
category:"PHARMACOLOGY",
question:"Which drug class does omeprazole belong to?",
options:["H2 receptor blockers","Proton pump inhibitors","Antacids","Antibiotics"],
answer:1,
explanation:"Omeprazole inhibits the gastric H+/K+ ATPase proton pump."
},

{
category:"DRUG CLASS",
question:"Metformin belongs to which drug class?",
options:["Sulfonylureas","Biguanides","Thiazolidinediones","DPP-4 inhibitors"],
answer:1,
explanation:"Metformin is a biguanide used in type 2 diabetes."
},

{
category:"MECHANISM OF ACTION",
question:"How does aspirin produce its antiplatelet effect?",
options:["Activates thrombin","Irreversibly inhibits COX-1","Blocks vitamin K","Activates plasmin"],
answer:1,
explanation:"Aspirin irreversibly inhibits platelet COX-1, reducing thromboxane A2."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which is a common adverse effect of ACE inhibitors?",
options:["Dry cough","Hypoglycemia","Hearing loss","Constipation"],
answer:0,
explanation:"ACE inhibitors can increase bradykinin and cause a dry cough."
},

{
category:"THERAPEUTICS",
question:"Which medicine is commonly used as an antidote for paracetamol poisoning?",
options:["Atropine","Naloxone","N-acetylcysteine","Vitamin K"],
answer:2,
explanation:"N-acetylcysteine replenishes glutathione and helps prevent liver injury."
},

{
category:"DRUG CLASS",
question:"Amoxicillin belongs to which antibiotic group?",
options:["Macrolides","Penicillins","Tetracyclines","Fluoroquinolones"],
answer:1,
explanation:"Amoxicillin is an aminopenicillin beta-lactam antibiotic."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which serious adverse effect is associated with gentamicin?",
options:["Nephrotoxicity","Hypoglycemia","Hyperthyroidism","Constipation"],
answer:0,
explanation:"Gentamicin can cause nephrotoxicity and ototoxicity."
},

{
category:"MECHANISM OF ACTION",
question:"What is the primary action of salbutamol?",
options:["Beta-1 blockade","Beta-2 receptor stimulation","Muscarinic stimulation","Alpha-1 blockade"],
answer:1,
explanation:"Salbutamol stimulates beta-2 receptors and relaxes bronchial smooth muscle."
},

{
category:"GENERAL PHARMACOLOGY",
question:"What does bioavailability describe?",
options:["Drug toxicity","Fraction of administered dose reaching systemic circulation unchanged","Drug protein binding","Drug elimination rate"],
answer:1,
explanation:"Bioavailability is the fraction of an administered dose reaching systemic circulation unchanged."
},

{
category:"DRUG CLASS",
question:"Furosemide belongs to which class?",
options:["Thiazide diuretic","Loop diuretic","Potassium-sparing diuretic","Osmotic diuretic"],
answer:1,
explanation:"Furosemide is a loop diuretic acting on the Na-K-2Cl cotransporter."
},

{
category:"THERAPEUTICS",
question:"Which medicine is commonly used for rapid relief of an acute asthma attack?",
options:["Montelukast","Salbutamol","Loratadine","Omeprazole"],
answer:1,
explanation:"Inhaled salbutamol is a short-acting bronchodilator used for rapid symptom relief."
},

{
category:"DRUG CLASS",
question:"Cetirizine belongs to which class?",
options:["Antihistamine","Antibiotic","Antifungal","Antacid"],
answer:0,
explanation:"Cetirizine is a second-generation H1 antihistamine."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which adverse effect is associated with warfarin?",
options:["Bleeding","Hyperglycemia","Dry cough","Bronchodilation"],
answer:0,
explanation:"Warfarin increases bleeding risk through inhibition of vitamin K-dependent clotting factor synthesis."
},

{
category:"MECHANISM OF ACTION",
question:"How does atorvastatin lower cholesterol?",
options:["Inhibits HMG-CoA reductase","Blocks calcium channels","Activates insulin receptors","Inhibits COX"],
answer:0,
explanation:"Atorvastatin inhibits HMG-CoA reductase, reducing cholesterol synthesis."
},

{
category:"DRUG CLASS",
question:"Which class does losartan belong to?",
options:["ACE inhibitor","ARB","Beta blocker","Calcium channel blocker"],
answer:1,
explanation:"Losartan is an angiotensin II receptor blocker."
},

{
category:"THERAPEUTICS",
question:"Which vitamin is used to reverse warfarin's anticoagulant effect?",
options:["Vitamin C","Vitamin D","Vitamin K","Vitamin B12"],
answer:2,
explanation:"Vitamin K1 (phytonadione) helps reverse warfarin effects; urgent bleeding management may require additional treatment."
},

{
category:"GENERAL PHARMACOLOGY",
question:"What is the usual meaning of ADR?",
options:["Active Drug Reaction","Adverse Drug Reaction","Additional Dose Requirement","Antibiotic Drug Resistance"],
answer:1,
explanation:"ADR stands for adverse drug reaction."
},

{
category:"DRUG CLASS",
question:"Azithromycin belongs to which antibiotic class?",
options:["Macrolides","Penicillins","Aminoglycosides","Sulfonamides"],
answer:0,
explanation:"Azithromycin is a macrolide antibiotic."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which adverse effect can occur with prolonged corticosteroid use?",
options:["Osteoporosis","Hypotension in all patients","Permanent bronchodilation","Improved immunity"],
answer:0,
explanation:"Long-term systemic corticosteroid therapy can cause osteoporosis and other metabolic effects."
},

{
category:"MECHANISM OF ACTION",
question:"How does naloxone work?",
options:["Opioid receptor agonist","Opioid receptor antagonist","GABA agonist","Dopamine agonist"],
answer:1,
explanation:"Naloxone competitively antagonizes opioid receptors and reverses opioid toxicity."
},

{
category:"THERAPEUTICS",
question:"Which medicine is a commonly used first-line treatment for hypothyroidism?",
options:["Methimazole","Levothyroxine","Propranolol","Insulin"],
answer:1,
explanation:"Levothyroxine replaces deficient thyroid hormone."
},

{
category:"DRUG CLASS",
question:"Amlodipine belongs to which drug class?",
options:["ACE inhibitor","Calcium channel blocker","ARB","Diuretic"],
answer:1,
explanation:"Amlodipine is a dihydropyridine calcium channel blocker."
},

{
category:"GENERAL PHARMACOLOGY",
question:"What does half-life mean?",
options:["Time for half the dose to be absorbed","Time for plasma concentration to decrease by 50%","Time for a drug to reach its peak","Time for a drug to dissolve"],
answer:1,
explanation:"Elimination half-life is the time required for plasma drug concentration to decrease by 50% during the elimination phase."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which serious reaction is associated with penicillin allergy?",
options:["Anaphylaxis","Hyperglycemia","Hypothyroidism","Bradycardia in all patients"],
answer:0,
explanation:"Penicillins can cause immediate hypersensitivity reactions, including anaphylaxis."
},

{
category:"MECHANISM OF ACTION",
question:"How does insulin lower blood glucose?",
options:["Increases glucose uptake into tissues","Blocks glucose absorption completely","Increases glucagon release","Inhibits all carbohydrate digestion"],
answer:0,
explanation:"Insulin promotes glucose uptake in muscle and adipose tissue and suppresses hepatic glucose production."
},

{
category:"THERAPEUTICS",
question:"Which medicine is commonly used to treat bacterial infections?",
options:["Amoxicillin","Cetirizine","Metformin","Atorvastatin"],
answer:0,
explanation:"Amoxicillin is an antibiotic used for susceptible bacterial infections."
},

{
category:"DRUG CLASS",
question:"Clopidogrel belongs to which class?",
options:["Antiplatelet P2Y12 inhibitor","Anticoagulant vitamin K antagonist","Thrombolytic","Beta blocker"],
answer:0,
explanation:"Clopidogrel blocks the platelet P2Y12 ADP receptor."
},

{
category:"GENERAL PHARMACOLOGY",
question:"What is a contraindication?",
options:["A reason to increase the dose","A condition where a medicine should not be used","A brand name","A drug's absorption rate"],
answer:1,
explanation:"A contraindication is a condition or factor that makes a particular treatment inadvisable or unsafe."
},

{
category:"ADVERSE DRUG REACTIONS",
question:"Which electrolyte disturbance can occur with loop diuretics?",
options:["Hypokalemia","Hypercalcemia in all patients","Hypernatremia in all patients","Hypermagnesemia"],
answer:0,
explanation:"Loop diuretics can increase potassium loss and cause hypokalemia."
},

{
category:"THERAPEUTICS",
question:"Which medication is commonly used to treat type 1 diabetes?",
options:["Insulin","Atorvastatin","Omeprazole","Cetirizine"],
answer:0,
explanation:"People with type 1 diabetes require insulin replacement."
}

];


/* =========================================
   9. QUIZ ENGINE
========================================= */

function shuffle(array) {

    const copy = [...array];

    for (let i = copy.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy;
}

$("startQuiz").addEventListener("click", startQuiz);
$("restartQuiz").addEventListener("click", startQuiz);

function startQuiz() {

    quizQuestions = shuffle(questionBank).slice(
        0,
        Math.min(quizCount, questionBank.length)
    );

    questionIndex = 0;
    score = 0;
    userAnswers = [];

    $("quizStart").classList.add("hidden");
    $("quizResult").classList.add("hidden");
    $("quizArea").classList.remove("hidden");

    showQuestion();
}

function showQuestion() {

    answered = false;

    const question = quizQuestions[questionIndex];

    $("questionNumber").textContent =
        `QUESTION ${questionIndex + 1} / ${quizQuestions.length}`;

    $("quizScore").textContent = `Score: ${score}`;

    $("quizProgress").style.width =
        `${((questionIndex + 1) / quizQuestions.length) * 100}%`;

    $("questionCategory").textContent = question.category;

    $("questionText").textContent = question.question;

    $("options").replaceChildren();

    $("answerFeedback").classList.add("hidden");
    $("nextQuestion").classList.add("hidden");

    question.options.forEach((option, index) => {

        const button = document.createElement("button");
        button.className = "option";
        button.textContent =
            `${String.fromCharCode(65 + index)}. ${option}`;

        button.addEventListener("click", () => {
            selectAnswer(index, button);
        });

        $("options").appendChild(button);
    });
}

function selectAnswer(selectedIndex, selectedButton) {

    if (answered) return;

    answered = true;

    const question = quizQuestions[questionIndex];
    const correct = selectedIndex === question.answer;

    if (correct) score++;

    userAnswers.push({
        question: question.question,
        selected: selectedIndex,
        correct: question.answer,
        explanation: question.explanation,
        options: question.options
    });

    [...$("options").children].forEach((button, index) => {

        button.disabled = true;

        if (index === question.answer) {
            button.classList.add("correct");
        }

        if (index === selectedIndex && !correct) {
            button.classList.add("wrong");
        }
    });

    const feedback = $("answerFeedback");
    feedback.classList.remove("hidden");

    feedback.textContent =
        (correct ? "✓ Correct! " : "✕ Incorrect. ") +
        question.explanation;

    $("nextQuestion").textContent =
        questionIndex === quizQuestions.length - 1
            ? "VIEW FINAL RESULTS"
            : "NEXT QUESTION →";

    $("nextQuestion").classList.remove("hidden");
    $("quizScore").textContent = `Score: ${score}`;
}

$("nextQuestion").addEventListener("click", () => {

    questionIndex++;

    if (questionIndex < quizQuestions.length) {
        showQuestion();
    } else {
        showQuizResults();
    }
});

function showQuizResults() {

    $("quizArea").classList.add("hidden");
    $("quizResult").classList.remove("hidden");

    const total = quizQuestions.length;
    const percentage = Math.round((score / total) * 100);

    $("finalScore").textContent = `${score}/${total}`;
    $("scorePercent").textContent = `${percentage}%`;

    let message;

    if (percentage >= 90) {
        message = "Excellent! Pharmacology expert!";
    } else if (percentage >= 70) {
        message = "Great job! Keep improving!";
    } else if (percentage >= 50) {
        message = "Good effort! More practice will help.";
    } else {
        message = "Keep learning! Try another quiz.";
    }

    $("resultMessage").textContent = message;

    $("resultSummary").textContent =
        `You answered ${score} out of ${total} questions correctly.`;

    const review = $("answerReview");
    review.replaceChildren();

    userAnswers.forEach((item, index) => {

        const div = document.createElement("div");
        div.className = "review-item";

        const heading = document.createElement("strong");

        heading.textContent =
            `${index + 1}. ${item.question}`;

        const selected = document.createElement("div");

        selected.textContent =
            "Your answer: " +
            (item.options[item.selected] || "Not answered");

        const correct = document.createElement("div");

        correct.textContent =
            "Correct answer: " +
            item.options[item.correct];

        correct.className =
            item.selected === item.correct
                ? "review-correct"
                : "review-wrong";

        const explanation = document.createElement("div");
        explanation.textContent = item.explanation;

        div.append(heading, selected, correct, explanation);

        review.appendChild(div);
    });

    // Save quiz performance locally.
    const data = readData();

    data.lastQuiz = {
        score,
        total,
        percentage,
        date: new Date().toISOString()
    };

    saveData(data);
}


/* =========================================
   10. INITIALIZATION
========================================= */

loadSettings();

navigate("home");
