import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Bike, Check, CheckCircle2,
  ChevronDown, Compass, Heart, House, MapPin, Menu,
  MessageCircle, Search, Send, SlidersHorizontal, Sparkles, TrainFront, Users, X
} from "lucide-react";
import { listings as sampleListings } from "./data";
const ApartmentTour = lazy(() => import("./ApartmentTour.jsx"));

const formatDH = (amount) => `${Number(amount).toLocaleString("fr-MA")} DH`;

function App() {
  const [listings, setListings] = useState(sampleListings);
  const [apiStatus, setApiStatus] = useState("connecting");
  const [activeTab, setActiveTab] = useState("Explorer");
  const [search, setSearch] = useState("");
  const [maxRent, setMaxRent] = useState(6000);
  const [selectedType, setSelectedType] = useState("Tous");
  const [favorites, setFavorites] = useState([]);
  const [selectedListing, setSelectedListing] = useState(null);
  const [modal, setModal] = useState("");
  const [toast, setToast] = useState("");
  const [alertEmail, setAlertEmail] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [chatListing, setChatListing] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [adminSetupError, setAdminSetupError] = useState("");
  const [ownedListings, setOwnedListings] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [adminListings, setAdminListings] = useState([]);
  const [adminReports, setAdminReports] = useState([]);
  const [reportListing, setReportListing] = useState(null);
  const [reportReason, setReportReason] = useState("Annonce trompeuse");
  const [reportDetails, setReportDetails] = useState("");
  const [chatPartnerId, setChatPartnerId] = useState("");
  const [chatPartnerName, setChatPartnerName] = useState("");
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Impossible de vérifier la session.");
        if (active && result.user) setUser(result.user);
      })
      .catch((error) => console.warn("Vérification de session impossible :", error.message));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/listings")
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json();
          throw new Error(result.message || "Les annonces enregistrées sont indisponibles.");
        }
        return response.json();
      })
      .then((result) => {
        if (!active) return;
        if (Array.isArray(result) && result.length > 0) {
          setListings(result.map((listing) => ({ ...listing, id: listing._id || listing.id })));
          setApiStatus("connected");
        } else {
          setApiStatus("demo");
        }
      })
      .catch((error) => {
        if (!active) return;
        console.warn("Chargement des annonces SQLite impossible :", error.message);
        setApiStatus("demo");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user || !["Mes annonces", "Messages", "Administration"].includes(activeTab)) return undefined;
    let active = true;
    const loadSection = async () => {
      try {
        if (activeTab === "Mes annonces" && user.role === "owner") {
          const response = await fetch("/api/listings?mine=true");
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "Impossible de charger vos annonces.");
          if (active) setOwnedListings(result);
        }
        if (activeTab === "Messages") {
          const requests = [fetch("/api/chats/inbox")];
          if (user.role === "owner") requests.push(fetch("/api/listings?mine=true"));
          const responses = await Promise.all(requests);
          const results = await Promise.all(responses.map((response) => response.json()));
          if (responses.some((response) => !response.ok)) {
            const failedIndex = responses.findIndex((response) => !response.ok);
            throw new Error(results[failedIndex].message || "Impossible de charger vos conversations.");
          }
          if (active) {
            setInbox(results[0]);
            if (user.role === "owner") setOwnedListings(results[1]);
          }
        }
        if (activeTab === "Administration" && user.role === "admin") {
          const [listingResponse, reportResponse] = await Promise.all([
            fetch("/api/admin/listings?status=all"),
            fetch("/api/admin/reports?status=open")
          ]);
          const [listingResult, reportResult] = await Promise.all([listingResponse.json(), reportResponse.json()]);
          if (!listingResponse.ok) throw new Error(listingResult.message || "Impossible de charger les annonces à modérer.");
          if (!reportResponse.ok) throw new Error(reportResult.message || "Impossible de charger les signalements.");
          if (active) {
            setAdminListings(listingResult);
            setAdminReports(reportResult);
          }
        }
      } catch (error) {
        if (active) showToast(error.message);
      }
    };
    loadSection();
    return () => { active = false; };
  }, [activeTab, user]);

  useEffect(() => {
    if (!chatOpen || !chatListing) return undefined;
    let active = true;
    const loadMessages = async () => {
      try {
        const partnerQuery = chatPartnerId ? `?partnerId=${encodeURIComponent(chatPartnerId)}` : "";
        const response = await fetch(`/api/chats/${encodeURIComponent(chatListing.id)}/messages${partnerQuery}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Impossible de charger la conversation.");
        if (active) setChatMessages(result);
      } catch (error) {
        if (active) console.error("Chargement du chat impossible :", error.message);
      }
    };
    loadMessages();
    const interval = window.setInterval(loadMessages, 2500);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [chatOpen, chatListing, chatPartnerId]);

  const filtered = useMemo(() => listings.filter((listing) => {
    const matchesSearch = `${listing.neighborhood} ${listing.city} ${listing.title}`.toLowerCase().includes(search.toLowerCase().trim());
    const matchesBudget = listing.rent <= maxRent;
    const matchesType = selectedType === "Tous" || listing.type === selectedType;
    return matchesSearch && matchesBudget && matchesType;
  }), [listings, search, maxRent, selectedType]);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }

  function toggleFavorite(id) {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  async function createAlert(event) {
    event.preventDefault();
    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: alertEmail, city: search.trim() || "Casablanca", maxRent, type: selectedType })
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Impossible de créer l’alerte.");
      }
      showToast("Alerte enregistrée. Les notifications e-mail nécessitent la configuration du service de messagerie.");
      setModal("");
      setAlertEmail("");
    } catch (error) {
      if (error instanceof TypeError) {
        showToast("L’API locale est indisponible. Démarrez le serveur pour enregistrer l’alerte.");
        setModal("");
        return;
      }
      showToast(error.message);
    }
  }

  async function createListing(event) {
    event.preventDefault();
    if (user?.role !== "owner") {
      setAuthMode("login");
      setModal("auth");
      return;
    }
    const formData = new FormData(event.currentTarget);
    const imageFile = formData.get("image");
    if (!(imageFile instanceof File) || imageFile.size === 0) {
      showToast("Importez une photo avant de publier votre annonce.");
      return;
    }
    const uploadData = new FormData();
    uploadData.append("image", imageFile);
    let image;
    try {
      const uploadResponse = await fetch("/api/uploads", { method: "POST", body: uploadData });
      const uploadResult = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadResult.message || "Impossible d’importer cette image.");
      image = uploadResult.url;
    } catch (error) {
      showToast(error instanceof TypeError ? "Impossible de joindre l’API locale pour importer l’image." : error.message);
      return;
    }
    const listing = {
      title: String(formData.get("title")).trim(),
      neighborhood: String(formData.get("neighborhood")).trim(),
      city: String(formData.get("city")).trim(),
      rent: Number(formData.get("rent")),
      charges: Number(formData.get("charges") || 0),
      surface: Number(formData.get("surface")),
      capacity: Number(formData.get("capacity")),
      type: String(formData.get("type")),
      latitude: formData.get("latitude") ? Number(formData.get("latitude")) : null,
      longitude: formData.get("longitude") ? Number(formData.get("longitude")) : null,
      image,
      images: [image],
      availableFrom: String(formData.get("availableFrom")).trim(),
      furnished: true,
      amenities: String(formData.get("amenities")).split(",").map((item) => item.trim()).filter(Boolean),
      description: String(formData.get("description")).trim(),
      transit: String(formData.get("transit")).split(",").map((item) => item.trim()).filter(Boolean),
      nearby: String(formData.get("nearby")).split(",").map((item) => item.trim()).filter(Boolean),
      owner: { name: user.name, initials: user.name.slice(0, 1).toUpperCase() },
      rating: 5,
      verified: false
    };

    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(listing)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible de publier cette annonce.");
      setOwnedListings((current) => [result, ...current.filter((item) => item.id !== result.id)]);
      setApiStatus("connected");
      setActiveTab("Mes annonces");
      setModal("");
      setImagePreview("");
      showToast("Annonce envoyée à l’administrateur pour vérification.");
    } catch (error) {
      showToast(error instanceof TypeError ? "Impossible de joindre l’API. Vérifiez que le serveur est démarré." : error.message);
    }
  }

  function openListing(listing) {
    setSelectedListing(listing);
    setModal("listing");
  }

  function openReport(listing) {
    setReportListing(listing);
    setReportReason("Annonce trompeuse");
    setReportDetails("");
    if (!user) {
      setAuthMode("login");
      setModal("auth");
      return;
    }
    setModal("report");
  }

  async function sendChatMessage(event) {
    event.preventDefault();
    const text = chatDraft.trim();
    if (!text || !chatListing) return;
    try {
      const response = await fetch(`/api/chats/${encodeURIComponent(chatListing.id)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, partnerId: chatPartnerId || undefined })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible d’envoyer le message.");
      setChatMessages((current) => [...current, result]);
      setChatDraft("");
    } catch (error) {
      showToast(error instanceof TypeError ? "L’API locale est indisponible. Le message n’a pas été envoyé." : error.message);
    }
  }

  function openChat(listing) {
    if (!user) {
      setChatListing(listing);
      setChatPartnerName(listing.owner.name);
      setAuthMode("login");
      setModal("auth");
      return;
    }
    if (!["student", "owner"].includes(user.role)) {
      showToast("La messagerie est réservée aux étudiants et aux propriétaires.");
      return;
    }
    if (user.role === "owner") {
      fetch("/api/chats/inbox")
        .then(async (response) => {
          const conversations = await response.json();
          if (!response.ok) throw new Error(conversations.message || "Impossible de charger la boîte de réception.");
          const conversation = conversations.find((item) => item.listingId === listing.id);
          if (!conversation) {
            showToast("Aucun étudiant n’a encore contacté cette annonce.");
            return;
          }
          setChatListing(listing);
          setChatMessages([]);
          setChatPartnerId(conversation.partnerId || "");
          setChatPartnerName(conversation.partnerName || listing.owner.name);
          setChatOpen(true);
          setModal("");
        })
        .catch((error) => showToast(error.message));
      return;
    }
    setChatListing(listing);
    setChatMessages([]);
    setChatPartnerId("");
    setChatPartnerName(listing.owner.name);
    setChatOpen(true);
    setModal("");
  }

  async function submitAuth(event) {
    event.preventDefault();
    setAuthError("");
    const formData = new FormData(event.currentTarget);
    const payload = {
      email: String(formData.get("email")),
      password: String(formData.get("password"))
    };
    if (authMode === "register") {
      payload.name = String(formData.get("name"));
      payload.role = String(formData.get("role"));
    }
    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible d’ouvrir votre session.");
      setUser(result.user);
      setModal("");
      showToast(authMode === "register" ? "Votre compte sécurisé est créé." : "Connexion réussie.");
      if (result.user.role === "admin") setActiveTab("Administration");
      if (result.user.role === "owner") setActiveTab("Mes annonces");
      if (reportListing) setModal("report");
      else if (chatListing && result.user.role === "student") setChatOpen(true);
      else if (authMode === "register" && result.user.role === "owner") setModal("owner");
    } catch (error) {
      setAuthError(error instanceof TypeError ? "L’API est indisponible. Lancez l’application avec npm run dev." : error.message);
    }
  }

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Impossible de fermer la session.");
      setUser(null);
      setChatOpen(false);
      setChatListing(null);
      setChatPartnerId("");
      setChatPartnerName("");
      setActiveTab("Explorer");
      setModal("");
      showToast("Vous êtes déconnecté(e).");
    } catch (error) {
      showToast(error.message);
    }
  }

  async function setupAdmin(event) {
    event.preventDefault();
    setAdminSetupError("");
    const setupKey = String(new FormData(event.currentTarget).get("setupKey"));
    try {
      const response = await fetch("/api/auth/admin-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setupKey })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible d’activer l’administration.");
      setUser(result.user);
      setModal("");
      setActiveTab("Administration");
      showToast("Compte administrateur activé.");
    } catch (error) {
      setAdminSetupError(error instanceof TypeError ? "L’API est indisponible." : error.message);
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    if (!reportListing) return;
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: reportListing.id, reason: reportReason, details: reportDetails })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible d’envoyer le signalement.");
      setModal("");
      setReportDetails("");
      showToast("Signalement transmis à l’équipe de modération.");
    } catch (error) {
      showToast(error instanceof TypeError ? "L’API locale est indisponible." : error.message);
    }
  }

  async function moderateListing(id, status) {
    try {
      const response = await fetch(`/api/admin/listings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible de modérer cette annonce.");
      setAdminListings((current) => current.filter((listing) => listing.id !== id));
      showToast(status === "approved" ? "Annonce approuvée et publiée." : "Annonce refusée.");
    } catch (error) {
      showToast(error instanceof TypeError ? "L’API locale est indisponible." : error.message);
    }
  }

  async function deleteAdminListing(id) {
    if (!window.confirm("Supprimer définitivement cette annonce et ses photos importées ?")) return;
    try {
      const response = await fetch(`/api/admin/listings/${encodeURIComponent(id)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible de supprimer cette annonce.");
      setAdminListings((current) => current.filter((listing) => listing.id !== id));
      showToast("Annonce supprimée.");
    } catch (error) {
      showToast(error instanceof TypeError ? "L’API locale est indisponible." : error.message);
    }
  }

  async function moderateReport(id, status) {
    try {
      const response = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Impossible de traiter ce signalement.");
      setAdminReports((current) => current.filter((report) => report.id !== id));
      showToast("Signalement traité.");
    } catch (error) {
      showToast(error instanceof TypeError ? "L’API locale est indisponible." : error.message);
    }
  }

  async function openConversation(conversation) {
    const listing = [...listings, ...ownedListings].find((item) => item.id === conversation.listingId)
      || {
        id: conversation.listingId,
        title: conversation.listingTitle,
        city: conversation.city,
        neighborhood: conversation.city,
        rent: 0,
        owner: { name: conversation.partnerName || "Votre conversation", initials: (conversation.partnerName || "?").slice(0, 1).toUpperCase() }
      };
    if (!listing) {
      showToast("Cette annonce n’est plus disponible.");
      return;
    }
    setChatListing(listing);
    setChatPartnerId(conversation.partnerId || "");
    setChatPartnerName(conversation.partnerName || listing.owner.name);
    setChatMessages([]);
    setChatOpen(true);
    setActiveTab("Explorer");
  }

  const favoriteListings = listings.filter((listing) => favorites.includes(listing.id));
  const navItems = [
    "Explorer",
    "Mes favoris",
    "Colocation",
    ...(user?.role === "owner" ? ["Mes annonces"] : []),
    ...(user && ["student", "owner"].includes(user.role) ? ["Messages"] : []),
    ...(user?.role === "admin" ? ["Administration"] : [])
  ];
  const visibleListings = activeTab === "Mes favoris"
    ? favoriteListings
    : activeTab === "Mes annonces"
      ? ownedListings
      : filtered;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Dar & Talib, accueil" onClick={() => setActiveTab("Explorer")}>
          <span className="brand-mark"><House size={17} strokeWidth={2.5} /></span>
          <span>dar<span className="brand-amp">&</span>talib</span>
        </a>
        <button className="mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Ouvrir le menu">
          {mobileMenu ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={`main-nav ${mobileMenu ? "nav-open" : ""}`}>
          {navItems.map((item) => (
            <button key={item} className={`nav-link ${activeTab === item ? "active" : ""}`} onClick={() => { setActiveTab(item); setMobileMenu(false); }}>
              {item === "Mes favoris" && <Heart size={15} />}
              {["Colocation", "Messages"].includes(item) && <Users size={15} />}
              {item === "Administration" && <SlidersHorizontal size={15} />}
              {item}
              {item === "Mes favoris" && favorites.length > 0 && <span className="nav-count">{favorites.length}</span>}
            </button>
          ))}
        </nav>
        <div className="topbar-actions">
          <button className="owner-link" onClick={() => {
            if (user?.role === "owner") setModal("owner");
            else if (!user) { setAuthMode("register"); setModal("auth"); }
            else showToast("Un compte propriétaire est nécessaire pour publier une annonce.");
          }}>Créer une annonce ? <ArrowUpRight size={14} /></button>
          <button className="avatar-button" onClick={() => setModal(user ? "account" : "auth")} aria-label={user ? `Compte de ${user.name}` : "Se connecter"}>
            {user ? user.name.slice(0, 1).toUpperCase() : "A"}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> BIENVENUE CHEZ VOUS, AU MAROC</div>
            <h1>Votre toit,<br /><span>votre avenir.</span></h1>
            <p>Le logement étudiant au Maroc, sans mauvaise surprise.<br className="desktop-break" /> Trouvez votre place, de Casa à Marrakech.</p>
            <div className="hero-proof"><span className="proof-avatars"><i>C</i><i>J</i><i>M</i></span><span><b>+2 400 étudiants</b> ont trouvé leur chez-eux</span></div>
          </div>
          <div className="hero-visual">
            <div className="hero-photo">
              <img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85" alt="Intérieur chaleureux et lumineux d'un appartement" />
              <div className="photo-caption"><span className="caption-ping" /><span><b>Un vrai chez-vous</b><small>Maârif · Casablanca</small></span><span className="caption-rating">★ 4,9</span></div>
            </div>
            <div className="floating-note"><span className="note-icon"><Check size={15} /></span><span><b>Base locale sécurisée</b><small>Visite 3D disponible</small></span></div>
            <span className="hero-sparkle sparkle-one">✳</span><span className="hero-sparkle sparkle-two">✳</span>
          </div>
        </section>

        <section className="search-panel" aria-label="Recherche de logement">
          <label className="search-field location-field">
            <MapPin size={19} />
            <span><small>OÙ ?</small><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ville, quartier..." /></span>
          </label>
          <div className="search-divider" />
          <label className="search-field budget-field">
            <span className="field-icon">DH</span>
            <span><small>BUDGET MAX / MOIS</small><select value={maxRent} onChange={(event) => setMaxRent(Number(event.target.value))}><option value={2000}>{formatDH(2000)}</option><option value={3000}>{formatDH(3000)}</option><option value={4500}>{formatDH(4500)}</option><option value={6000}>{formatDH(6000)}</option><option value={8000}>{formatDH(8000)}</option><option value={12000}>{formatDH(12000)}</option></select></span>
            <ChevronDown size={16} className="select-chevron" />
          </label>
          <div className="search-divider" />
          <label className="search-field type-field">
            <House size={18} />
            <span><small>TYPE DE LOGEMENT</small><select value={selectedType} onChange={(event) => setSelectedType(event.target.value)}><option>Tous</option><option>Chambre</option><option>Studio</option><option>Colocation</option></select></span>
            <ChevronDown size={16} className="select-chevron" />
          </label>
          <button className="search-button" onClick={() => { setActiveTab("Explorer"); document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }); }}><Search size={17} /> <span>Rechercher</span></button>
        </section>

        <section className="results-section" id="results">
          <div className="section-heading">
            <div><div className="section-kicker">{activeTab === "Administration" ? "ESPACE SÉCURISÉ" : activeTab === "Messages" ? "ÉCHANGES PRIVÉS" : "VOTRE PROCHAIN CHAPITRE"}</div><h2>{activeTab === "Mes favoris" ? "Vos logements préférés" : activeTab === "Colocation" ? "La coloc, en mieux." : activeTab === "Mes annonces" ? "Vos annonces" : activeTab === "Messages" ? "Vos conversations" : activeTab === "Administration" ? "Modération des annonces" : "Des logements qui vous ressemblent."}</h2><p>{activeTab === "Colocation" ? "Trouvez votre chambre ou votre futur colocataire." : activeTab === "Mes annonces" ? "Suivez leur statut de validation avant publication." : activeTab === "Messages" ? "Les conversations sont privées et réservées aux comptes connectés." : activeTab === "Administration" ? "Validez les annonces et traitez les signalements." : "Des annonces vérifiées, des quartiers à découvrir."}</p></div>
            <div className="results-tools">
              <button className="outline-button" onClick={() => setModal("filters")}><SlidersHorizontal size={16} /> Filtres <span className="filter-dot" /></button>
              <button className="sort-button" onClick={() => showToast("Triés par pertinence")}><ArrowDownUp size={15} /> Trier <ChevronDown size={14} /></button>
            </div>
          </div>
          {!["Administration", "Messages"].includes(activeTab) && <div className="category-row">
            {["Tous", "Chambre", "Studio", "Colocation"].map((type) => <button key={type} className={`category-chip ${selectedType === type ? "selected" : ""}`} onClick={() => setSelectedType(type)}>{type === "Tous" ? "Tous les logements" : type === "Chambre" ? "Chambres" : type === "Studio" ? "Studios" : "Colocations"}</button>)}
            <span className="category-hint">{apiStatus === "connected" ? <><CheckCircle2 size={14} /> Base de données locale · SQLite</> : apiStatus === "demo" ? <><Sparkles size={14} /> Mode démo · exemples marocains</> : <><Sparkles size={14} /> Chargement de la base locale</>}</span>
          </div>}

          {activeTab === "Colocation" ? (
            <div className="roommate-banner">
              <div className="roommate-icon"><Users size={25} /></div><div><span className="section-kicker">RENCONTREZ VOTRE FUTUR(E) COLOC</span><h3>La bonne coloc, c'est aussi la bonne personne.</h3><p>Partagez votre profil étudiant et trouvez des personnes qui ont le même rythme de vie que vous.</p></div><button className="dark-button" onClick={() => setModal("roommates")}>Trouver mon colocataire <ArrowRight size={16} /></button>
            </div>
          ) : null}

          {activeTab === "Administration" && user?.role === "admin" ? (
            <AdminPanel listings={adminListings} reports={adminReports} onModerateListing={moderateListing} onDeleteListing={deleteAdminListing} onModerateReport={moderateReport} />
          ) : activeTab === "Messages" ? (
            <InboxPanel conversations={inbox} onOpen={openConversation} />
          ) : (
            <>
              {activeTab === "Mes annonces" && <div className="owner-status-summary">Vos annonces sont visibles par les étudiants après validation par un administrateur.</div>}
              <div className="listing-grid">
                {visibleListings.map((listing) => <ListingCard key={listing.id} listing={listing} favorite={favorites.includes(listing.id)} status={activeTab === "Mes annonces" ? listing.status : ""} onFavorite={toggleFavorite} onOpen={openListing} />)}
              </div>
            </>
          )}
          {visibleListings.length === 0 && activeTab === "Mes favoris" && <div className="empty-state"><span className="empty-icon"><Heart size={24} /></span><h3>Votre prochaine pépite est ici.</h3><p>Enregistrez les annonces qui vous plaisent en appuyant sur le cœur.</p><button className="search-button" onClick={() => setActiveTab("Explorer")}>Explorer les logements</button></div>}
          {visibleListings.length === 0 && activeTab === "Mes annonces" && <div className="empty-state"><span className="empty-icon"><House size={24} /></span><h3>Vous n’avez pas encore publié d’annonce.</h3><p>Ajoutez un logement pour le soumettre à la modération.</p><button className="search-button" onClick={() => setModal("owner")}>Publier un logement</button></div>}
          {filtered.length === 0 && activeTab === "Explorer" && <div className="empty-filter"><Search size={21} /><b>Aucun logement ne correspond à ces critères.</b><span>Essayez d’élargir votre recherche.</span><button onClick={() => { setSearch(""); setMaxRent(6000); setSelectedType("Tous"); }}>Effacer les filtres</button></div>}
          {["Explorer", "Colocation"].includes(activeTab) && (
            <div className="more-listings"><span>Des logements dans les villes étudiantes du Maroc.</span><button onClick={() => showToast("De nouvelles annonces seront ajoutées à la base locale.")}>Voir les {filtered.length} logements <ArrowRight size={15} /></button></div>
          )}
        </section>

        <section className="alert-banner">
          <div className="alert-art"><span className="alert-circle"><Bell size={25} /></span><span className="alert-star">✳</span></div>
          <div className="alert-copy"><span className="section-kicker">VOTRE VILLE, VOTRE BUDGET</span><h3>La bonne annonce n’attend pas.</h3><p>Créez une alerte pour votre recherche au Maroc.</p></div>
          <button className="alert-button" onClick={() => setModal("alert")}>Créer mon alerte <ArrowRight size={16} /></button>
        </section>
      </main>

      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><House size={15} strokeWidth={2.5} /></span><span>dar<span className="brand-amp">&</span>talib</span></a><span>Le logement étudiant au Maroc, en toute simplicité.</span><button onClick={() => {
        if (user?.role === "owner") setModal("owner");
        else if (!user) { setAuthMode("register"); setModal("auth"); }
        else showToast("Un compte propriétaire est nécessaire pour publier une annonce.");
      }}>Publier une annonce <ArrowUpRight size={13} /></button><span>© 2026 Dar & Talib</span></footer>

      {modal === "listing" && selectedListing && <ListingModal listing={selectedListing} onClose={() => setModal("")} onContact={() => openChat(selectedListing)} onReport={() => openReport(selectedListing)} />}
      {modal === "alert" && <ModalShell title="Une bonne annonce ? Vous serez au courant." subtitle={`On vous prévient dès qu’un logement correspond à ${search.trim() || "Casablanca"} · ${formatDH(maxRent)}/mois.`} onClose={() => setModal("")}><form className="modal-form" onSubmit={createAlert}><label>Votre adresse e-mail<input type="email" placeholder="vous@exemple.ma" value={alertEmail} onChange={(event) => setAlertEmail(event.target.value)} required /></label><button className="dark-button" type="submit">Activer mon alerte <Bell size={15} /></button><small>L’alerte est enregistrée dans la base SQLite locale.</small></form></ModalShell>}
      {modal === "owner" && <ModalShell title="Votre logement mérite les bons locataires." subtitle="Publiez votre annonce gratuitement. Elle sera vérifiée avant sa mise en ligne." onClose={() => { setModal(""); setImagePreview(""); }}><form className="modal-form owner-form" onSubmit={createListing}><label>Titre de l’annonce<input name="title" placeholder="Ex. Chambre lumineuse proche du campus" required /></label><div className="form-pair"><label>Ville<input name="city" placeholder="Casablanca, Rabat…" required /></label><label>Quartier<input name="neighborhood" placeholder="Ex. Maârif" required /></label></div><div className="form-pair"><label>Loyer / mois (DH)<input name="rent" type="number" min="0" required /></label><label>Charges / mois (DH)<input name="charges" type="number" min="0" defaultValue="0" /></label></div><div className="form-pair"><label>Type<select name="type"><option>Chambre</option><option>Studio</option><option>Colocation</option></select></label><label>Surface (m²)<input name="surface" type="number" min="1" required /></label></div><div className="form-pair"><label>Capacité<input name="capacity" type="number" min="1" defaultValue="1" required /></label><label>Disponible à partir du<input name="availableFrom" placeholder="Ex. 1er septembre" required /></label></div><label>Photo du logement<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => setImagePreview(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : "")} /><small>Importez une photo JPG, PNG ou WebP (5 Mo maximum).</small></label>{imagePreview && <img className="upload-preview" src={imagePreview} alt="Aperçu de la photo importée" />}<label>Commodités, séparées par des virgules<input name="amenities" placeholder="Meublé, Wi-Fi, Balcon" /></label><div className="form-pair"><label>Latitude (facultatif)<input name="latitude" type="number" step="any" min="-90" max="90" placeholder="33.5899" /></label><label>Longitude (facultatif)<input name="longitude" type="number" step="any" min="-180" max="180" placeholder="-7.6114" /></label></div><label>Transport proche, séparé par des virgules<input name="transit" placeholder="Tramway · 5 min, Bus · 3 min" /></label><label>Commerces et services proches<input name="nearby" placeholder="Marché · 6 min, Épicerie · 2 min" /></label><label>Description<textarea name="description" rows="3" placeholder="Présentez le logement et son ambiance…" /></label><button className="dark-button" type="submit">Soumettre à la modération <ArrowRight size={16} /></button></form></ModalShell>}
      {modal === "auth" && <ModalShell title={authMode === "register" ? "Créer votre compte" : "Connectez-vous à Dar & Talib"} subtitle={authMode === "register" ? "Choisissez votre profil pour accéder aux services adaptés." : "Accédez à vos annonces et conversations privées."} onClose={() => { setModal(""); setAuthError(""); }}><form className="modal-form" onSubmit={submitAuth}>{authMode === "register" && <><label>Nom complet<input name="name" autoComplete="name" minLength="2" maxLength="80" required placeholder="Ex. Salma El Amrani" /></label><label>Votre profil<select name="role" defaultValue="student"><option value="student">Étudiant(e)</option><option value="owner">Propriétaire</option></select></label></>}<label>Adresse e-mail<input name="email" type="email" autoComplete="email" maxLength="254" required placeholder="vous@exemple.ma" /></label><label>Mot de passe<input name="password" type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} minLength={authMode === "register" ? 6 : undefined} maxLength="128" required placeholder={authMode === "register" ? "6 caractères minimum" : "Votre mot de passe"} /></label>{authError && <p className="form-error" role="alert">{authError}</p>}<button className="dark-button" type="submit">{authMode === "register" ? "Créer mon compte" : "Se connecter"} <ArrowRight size={15} /></button></form><button className="text-button" onClick={() => { setAuthError(""); setAuthMode(authMode === "register" ? "login" : "register"); }}>{authMode === "register" ? "Déjà un compte ? Se connecter" : "Pas encore de compte ? S’inscrire"}</button></ModalShell>}
      {modal === "account" && user && <ModalShell title={`Bonjour ${user.name}`} subtitle={`${user.email} · ${user.role === "owner" ? "Propriétaire" : user.role === "admin" ? "Administrateur" : "Étudiant(e)"}`} onClose={() => setModal("")}><div className="modal-form"><button className="dark-button" onClick={logout}>Se déconnecter <ArrowRight size={15} /></button>{user.role !== "admin" && <form className="modal-form admin-setup-form" onSubmit={setupAdmin}><label>Initialiser le compte administrateur<input name="setupKey" type="password" autoComplete="off" required placeholder="Clé ADMIN_SETUP_KEY du serveur" /></label>{adminSetupError && <p className="form-error" role="alert">{adminSetupError}</p>}<button className="outline-button" type="submit">Activer l’administration</button><small>Disponible une seule fois après configuration de la clé côté serveur.</small></form>}</div></ModalShell>}
      {modal === "report" && reportListing && <ModalShell title="Signaler cette annonce" subtitle={`${reportListing.title} · ${reportListing.city}`} onClose={() => setModal("")}><form className="modal-form" onSubmit={submitReport}><label>Motif<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option>Annonce trompeuse</option><option>Prix incorrect</option><option>Logement indisponible</option><option>Contenu inapproprié</option><option>Autre</option></select></label><label>Détails (facultatif)<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength="1000" rows="4" placeholder="Décrivez le problème constaté." /></label><button className="dark-button" type="submit">Envoyer le signalement <ArrowRight size={15} /></button></form></ModalShell>}
      {modal === "roommates" && <ModalShell title="Votre coloc idéale commence ici." subtitle="Dites-nous qui vous êtes. On vous présente des étudiants compatibles avec votre mode de vie." onClose={() => setModal("")}><form className="modal-form" onSubmit={(event) => { event.preventDefault(); setModal(""); showToast("Le profil et les suggestions de colocataires seront activés avec les comptes étudiants."); }}><label>Votre prénom<input required placeholder="Ex. Alex" /></label><label>Votre rythme de vie<select defaultValue=""><option value="" disabled>Choisir une ambiance</option><option>Plutôt calme & studieux(se)</option><option>Convivial(e), toujours partant(e)</option><option>Un bon équilibre des deux</option></select></label><button className="dark-button" type="submit">Découvrir mes matchs <Sparkles size={15} /></button></form></ModalShell>}
      {modal === "filters" && <ModalShell title="Affinez votre recherche" subtitle="Un logement qui coche toutes vos cases." onClose={() => setModal("")}><div className="modal-form"><label>Budget maximum : <b>{formatDH(maxRent)}/mois</b><input type="range" min="1000" max="12000" step="500" value={maxRent} onChange={(event) => setMaxRent(Number(event.target.value))} /></label><label>Type de logement<select value={selectedType} onChange={(event) => setSelectedType(event.target.value)}><option>Tous</option><option>Chambre</option><option>Studio</option><option>Colocation</option></select></label><button className="dark-button" onClick={() => setModal("")}>Voir {filtered.length} logements <ArrowRight size={15} /></button></div></ModalShell>}
      {user?.role !== "admin" && <button className={`chat-launcher ${chatOpen ? "chat-launcher-hidden" : ""}`} onClick={() => {
        if (!user) { setAuthMode("login"); setModal("auth"); }
        else if (user.role === "owner") setActiveTab("Messages");
        else if (listings[0]) openChat(listings[0]);
      }} aria-label="Ouvrir la messagerie"><MessageCircle size={21} /><span>Chat</span></button>}
      {chatOpen && chatListing && <ChatBox listing={chatListing} partnerName={chatPartnerName} user={user} messages={chatMessages} draft={chatDraft} onDraftChange={setChatDraft} onSend={sendChatMessage} onClose={() => setChatOpen(false)} />}
      {toast && <div className="toast"><CheckCircle2 size={17} /> {toast}</div>}
    </div>
  );
}

function ListingCard({ listing, favorite, status, onFavorite, onOpen }) {
  return (
    <article className="listing-card">
      <button className="card-image-button" onClick={() => onOpen(listing)} aria-label={`Voir ${listing.title}`}>
        <img className="listing-image" src={listing.image} alt={listing.title} />
        {listing.tag && <span className="listing-tag"><Sparkles size={12} /> {listing.tag}</span>}
        {status ? <span className={`listing-status status-${status}`}>{status === "pending" ? "En attente" : status === "approved" ? "Publiée" : "Refusée"}</span> : <span className="verified-tag"><CheckCircle2 size={12} /> Vérifié</span>}
      </button>
      <button className={`favorite-button ${favorite ? "is-favorite" : ""}`} onClick={() => onFavorite(listing.id)} aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button>
      <div className="card-content">
        <div className="card-location"><MapPin size={12} /> {listing.neighborhood}, {listing.city}</div>
        <button className="card-title" onClick={() => onOpen(listing)}>{listing.title}</button>
        <div className="card-details"><span>{listing.surface} m²</span><i /> <span>{listing.type}</span><i /> <span>{listing.furnished ? "Meublé" : "Non meublé"}</span></div>
        <div className="card-footer"><div><b>{formatDH(listing.rent)}</b><span> / mois</span></div><span className="card-rating">★ {listing.rating.toFixed(1)}</span></div>
      </div>
    </article>
  );
}

function ListingModal({ listing, onClose, onContact, onReport }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [tourMode, setTourMode] = useState(false);
  const images = listing.images || [listing.image];
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="detail-modal" role="dialog" aria-modal="true" aria-label={listing.title}>
        <button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={19} /></button>
        <div className={`detail-image-wrap ${tourMode ? "tour-active" : ""}`}>
          {tourMode ? <RoomTour /> : <><img src={images[imageIndex]} alt={listing.title} /><button className="image-arrow image-prev" onClick={() => setImageIndex((imageIndex + images.length - 1) % images.length)} aria-label="Photo précédente"><ArrowLeft size={17} /></button><button className="image-arrow image-next" onClick={() => setImageIndex((imageIndex + 1) % images.length)} aria-label="Photo suivante"><ArrowRight size={17} /></button><span className="image-count">{imageIndex + 1} / {images.length}</span></>}
          <button className={`tour-button ${tourMode ? "tour-button-active" : ""}`} onClick={() => setTourMode(!tourMode)}><Compass size={15} /> {tourMode ? "Voir les photos" : "Aperçu 3D"} <span>{tourMode ? "2D" : "360°"}</span></button>
        </div>
        <div className="detail-content">
          <div className="detail-kicker"><MapPin size={13} /> {listing.neighborhood}, {listing.city}<span className="detail-verified"><CheckCircle2 size={13} /> Annonce vérifiée</span></div>
          <h2>{listing.title}</h2>
          <div className="detail-stats"><span><b>{listing.surface} m²</b> surface</span><span><b>{listing.capacity} {listing.capacity > 1 ? "personnes" : "personne"}</b> capacité</span><span><b>{listing.availableFrom}</b> disponible</span></div>
          <div className="detail-price">{formatDH(listing.rent)} <span>/ mois + {formatDH(listing.charges || 0)} de charges</span></div>
          <p className="detail-description">{listing.description}</p>
          <div className="detail-amenities">{listing.amenities.map((item) => <span key={item}><Check size={13} /> {item}</span>)}</div>
          <div className="neighborhood-box"><div className="neighborhood-title"><span><MapPin size={15} /> La vie autour</span><span className="neighborhood-label">À PIED</span></div><div className="nearby-list">{listing.transit.map((item) => <span key={item}><TrainFront size={14} /> {item}</span>)}{listing.nearby.map((item) => <span key={item}><Bike size={14} /> {item}</span>)}{!listing.transit.length && !listing.nearby.length && <span className="map-empty">Les informations de quartier ne sont pas encore renseignées.</span>}</div></div>
          <div className="listing-map">
            <div className="neighborhood-title"><span><MapPin size={15} /> Localisation approximative</span></div>
            {Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude) ? (
              <><iframe title={`Carte de ${listing.neighborhood}, ${listing.city}`} loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${listing.longitude - 0.008}%2C${listing.latitude - 0.008}%2C${listing.longitude + 0.008}%2C${listing.latitude + 0.008}&layer=mapnik&marker=${listing.latitude}%2C${listing.longitude}`} /><a href={`https://www.openstreetmap.org/?mlat=${listing.latitude}&mlon=${listing.longitude}#map=16/${listing.latitude}/${listing.longitude}`} target="_blank" rel="noreferrer">Ouvrir la carte OpenStreetMap</a><small>Emplacement communiqué par le propriétaire.</small></>
            ) : <p className="map-empty">La carte sera affichée lorsque le propriétaire aura communiqué les coordonnées du logement.</p>}
          </div>
          <div className="owner-row"><span className="owner-avatar">{listing.owner.initials}</span><span><b>{listing.owner.name}</b><small>Propriétaire · Répond généralement en 24 h</small></span><span className="owner-rating">★ {listing.rating}</span></div>
          {listing.ownerUserId ? <button className="dark-button contact-button" onClick={onContact}><MessageCircle size={16} /> Contacter {listing.owner.name} <ArrowRight size={16} /></button> : <p className="map-empty">La messagerie sera disponible lorsque cette annonce sera associée à un compte propriétaire.</p>}
          <button className="text-button report-button" onClick={onReport}>Signaler cette annonce</button>
        </div>
      </section>
    </div>
  );
}

function RoomTour() {
  return <Suspense fallback={<div className="tour-loading">Préparation de la visite 3D…</div>}><ApartmentTour /></Suspense>;
}

function ModalShell({ title, subtitle, onClose, children }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="simple-modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={19} /></button><span className="modal-spark"><Sparkles size={19} /></span><h2>{title}</h2><p>{subtitle}</p>{children}</section></div>;
}

function ChatBox({ listing, partnerName, user, messages, draft, onDraftChange, onSend, onClose }) {
  return (
    <section className="chatbox" aria-label="Messagerie avec le propriétaire">
      <header className="chatbox-header">
        <span className="chat-owner-avatar">{listing.owner.initials}</span>
        <span className="chat-owner"><b>{partnerName || "Discussion logement"}</b><small>{listing.neighborhood}, {listing.city}</small></span>
        <button onClick={onClose} aria-label="Fermer le chat"><X size={18} /></button>
      </header>
      <div className="chat-listing-context"><House size={14} /><span>{listing.title}</span><b>{formatDH(listing.rent)}/mois</b></div>
      <div className="chat-messages" aria-live="polite">
        {messages.length === 0 && <div className="chat-welcome"><MessageCircle size={20} /><b>La conversation commence ici.</b><span>Posez une question sur le logement ou proposez une visite.</span></div>}
        {messages.map((message) => <div key={message.id} className={`chat-message ${message.userId === user?.id ? "mine" : ""}`}><span>{message.text}</span><small>{message.senderName || message.sender} · {message.createdAt.slice(11, 16)}</small></div>)}
      </div>
      <form className="chat-compose" onSubmit={onSend}><input value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder="Écrivez votre message…" maxLength={1000} aria-label="Votre message" /><button type="submit" disabled={!draft.trim()} aria-label="Envoyer le message"><Send size={17} /></button></form>
      <p className="chat-local-note">Conversation privée · messages stockés dans la base locale SQLite</p>
    </section>
  );
}

function InboxPanel({ conversations, onOpen }) {
  if (!conversations.length) {
    return <div className="empty-state"><span className="empty-icon"><MessageCircle size={24} /></span><h3>Aucune conversation pour le moment.</h3><p>Une conversation apparaîtra ici après un premier message à un propriétaire ou à propos de votre annonce.</p></div>;
  }
  return <div className="conversation-list">{conversations.map((conversation) => (
    <button className="conversation-card" key={`${conversation.listingId}-${conversation.partnerId || "owner"}`} onClick={() => onOpen(conversation)}>
      <span className="owner-avatar">{(conversation.partnerName || conversation.listingTitle || "?").slice(0, 1).toUpperCase()}</span>
      <span className="conversation-copy"><b>{conversation.partnerName || "Propriétaire"}</b><span>{conversation.listingTitle} · {conversation.city}</span><small>{conversation.lastMessage || "Ouvrir la conversation"}</small></span>
      <ArrowRight size={17} />
    </button>
  ))}</div>;
}

function AdminPanel({ listings, reports, onModerateListing, onDeleteListing, onModerateReport }) {
  return <div className="admin-panel">
    <section className="admin-section">
      <div className="admin-section-heading"><h3>Annonces</h3><span>{listings.length} à examiner</span></div>
      {!listings.length ? <p className="admin-empty">Aucune annonce à modérer.</p> : listings.map((listing) => (
        <article className="admin-item" key={listing.id}>
          <img src={listing.image} alt="" />
          <div className="admin-item-copy"><b>{listing.title}</b><span>{listing.neighborhood}, {listing.city} · {formatDH(listing.rent)}/mois</span><small>Statut : {listing.status === "pending" ? "En attente" : listing.status === "approved" ? "Publiée" : "Refusée"} · {listing.owner.name}</small></div>
          <div className="admin-actions">
            {listing.status !== "approved" && <button className="admin-approve" onClick={() => onModerateListing(listing.id, "approved")}>Approuver</button>}
            {listing.status !== "rejected" && <button className="admin-reject" onClick={() => onModerateListing(listing.id, "rejected")}>{listing.status === "approved" ? "Dépublier" : "Refuser"}</button>}
            <button className="admin-delete" onClick={() => onDeleteListing(listing.id)}>Supprimer</button>
          </div>
        </article>
      ))}
    </section>
    <section className="admin-section">
      <div className="admin-section-heading"><h3>Signalements</h3><span>{reports.length} à traiter</span></div>
      {!reports.length ? <p className="admin-empty">Aucun signalement ouvert.</p> : reports.map((report) => (
        <article className="report-item" key={report.id}>
          <div><b>{report.reason} · {report.listingTitle}</b><span>{report.city} · Signalé par {report.reporter}</span>{report.details && <p>{report.details}</p>}</div>
          <div className="admin-actions"><button className="admin-approve" onClick={() => onModerateReport(report.id, "reviewed")}>Traité</button><button className="admin-reject" onClick={() => onModerateReport(report.id, "dismissed")}>Ignorer</button></div>
        </article>
      ))}
    </section>
  </div>;
}

export default App;
