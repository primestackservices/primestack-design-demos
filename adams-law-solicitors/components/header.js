(function() {
    const basePath = window.location.pathname.includes('/pages/') ? '../' : './';
    document.write(`
<!-- Top Bar -->
<div class="top-bar">
    <div class="container">
        <div>
            <a href="tel:+441234567890"><i class="fas fa-phone"></i> +44 123 456 7890</a>
            <span style="margin: 0 12px; opacity: 0.5;">|</span>
            <a href="mailto:info@adamssolicitors.co.uk"><i class="fas fa-envelope"></i> info@adamssolicitors.co.uk</a>
        </div>
        <div>
            <span><i class="fas fa-clock"></i> Mon - Fri: 9:00 AM - 6:00 PM</span>
        </div>
    </div>
</div>

<!-- Navigation -->
<nav class="navbar">
    <div class="container">
        <a href="${basePath}index.html" class="logo">
            <img src="${basePath}assets/images/logo.svg" alt="Adams Law Logo" class="logo-img">
            <div class="logo-text">
                <span class="brand">Adams Law</span>
                <span class="tagline">Solicitors</span>
            </div>
        </a>

        <ul class="nav-links" id="nav-links">
            <li><a href="${basePath}index.html">Home</a></li>
            <li><a href="${basePath}pages/about.html">About Us</a></li>
            <li><a href="${basePath}pages/team.html">Our Team</a></li>
            <li class="dropdown">
                <a href="${basePath}pages/immigration.html" class="dropdown-toggle">Immigration <i class="fas fa-chevron-down" style="font-size: 0.75rem; margin-left: 4px;"></i></a>
                <ul class="dropdown-menu">
                    <li><a href="${basePath}pages/spouse-visa.html">Spouse & Family Visas</a></li>
                    <li><a href="${basePath}pages/skilled-worker-visa.html">Skilled Worker & Business</a></li>
                    <li><a href="${basePath}pages/ilr-settlement.html">Settlement (ILR)</a></li>
                    <li><a href="${basePath}pages/british-citizenship.html">British Citizenship</a></li>
                    <li><a href="${basePath}pages/immigration-appeals.html">Appeals & Refusals</a></li>
                </ul>
            </li>
            <li class="dropdown">
                <a href="${basePath}pages/family-law.html" class="dropdown-toggle">Family Law <i class="fas fa-chevron-down" style="font-size: 0.75rem; margin-left: 4px;"></i></a>
                <ul class="dropdown-menu">
                    <li><a href="${basePath}pages/divorce.html">Divorce & Separation</a></li>
                    <li><a href="${basePath}pages/financial-settlements.html">Financial Settlements</a></li>
                    <li><a href="${basePath}pages/child-custody.html">Children Arrangements</a></li>
                    <li><a href="${basePath}pages/family-mediation.html">Family Mediation</a></li>
                </ul>
            </li>
            <li><a href="${basePath}pages/contact.html">Contact</a></li>
            <li><a href="${basePath}pages/booking.html" class="nav-cta">Book Consultation</a></li>
        </ul>

        <div style="display: flex; align-items: center; gap: 12px;">
            <button class="theme-toggle" id="theme-toggle" title="Toggle Dark Mode">
                <span id="theme-icon">🌙</span>
            </button>
            <button class="mobile-menu-btn" id="mobile-menu-btn">☰</button>
        </div>
    </div>
</nav>

    `);
})();