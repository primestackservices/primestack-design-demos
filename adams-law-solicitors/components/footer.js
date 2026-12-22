(function() {
    const basePath = window.location.pathname.includes('/pages/') ? '../' : './';
    document.write(`
<!-- Footer -->
<footer class="footer">
    <div class="container">
        <div class="footer-grid">
            <div class="footer-brand">
                <a href="${basePath}index.html" class="logo">
            <img src="${basePath}assets/images/logo.svg" alt="Adams Law Logo" class="logo-img">
            <div class="logo-text">
                <span class="brand">Adams Law</span>
                <span class="tagline">Solicitors</span>
            </div>
</a>
                <p>Adams Law Solicitors is a leading UK law firm specialising in immigration and family law. We are committed to providing exceptional legal services with integrity and professionalism.</p>
                <div class="footer-social">
                    <a href="#" title="Facebook"><i class="fab fa-facebook-f"></i></a>
                    <a href="#" title="Twitter"><i class="fab fa-twitter"></i></a>
                    <a href="#" title="LinkedIn"><i class="fab fa-linkedin-in"></i></a>
                    <a href="#" title="Instagram"><i class="fab fa-instagram"></i></a>
                </div>
            </div>

            <div>
                <h4>Quick Links</h4>
                <ul class="footer-links">
                    <li><a href="${basePath}index.html"><i class="fas fa-chevron-right"></i> Home</a></li>
                    <li><a href="${basePath}pages/about.html"><i class="fas fa-chevron-right"></i> About Us</a></li>
                    <li><a href="${basePath}pages/team.html"><i class="fas fa-chevron-right"></i> Our Team</a></li>
                    <li><a href="${basePath}pages/immigration.html"><i class="fas fa-chevron-right"></i> Immigration</a></li>
                    <li><a href="${basePath}pages/family-law.html"><i class="fas fa-chevron-right"></i> Family Law</a></li>
                    <li><a href="${basePath}pages/contact.html"><i class="fas fa-chevron-right"></i> Contact</a></li>
                </ul>
            </div>

            <div>
                <h4>Services</h4>
                <ul class="footer-links">
                    <li><a href="${basePath}pages/immigration.html"><i class="fas fa-chevron-right"></i> Visa Applications</a></li>
                    <li><a href="${basePath}pages/immigration.html"><i class="fas fa-chevron-right"></i> Visa Appeals</a></li>
                    <li><a href="${basePath}pages/family-law.html"><i class="fas fa-chevron-right"></i> Divorce</a></li>
                    <li><a href="${basePath}pages/family-law.html"><i class="fas fa-chevron-right"></i> Child Custody</a></li>
                    <li><a href="${basePath}pages/family-law.html"><i class="fas fa-chevron-right"></i> Mediation</a></li>
                </ul>
            </div>

            <div class="footer-contact">
                <h4>Contact Us</h4>
                <p><i class="fas fa-map-marker-alt"></i> 643a Adams House, Stratford Road, Birmingham, B11 4DY</p>
                <p><i class="fas fa-phone"></i> +44 123 456 7890</p>
                <p><i class="fas fa-envelope"></i> info@adamssolicitors.co.uk</p>
                <p><i class="fas fa-clock"></i> Mon - Fri: 9:00 AM - 6:00 PM</p>
            </div>
        </div>

        <div class="footer-bottom">
            <div class="footer-bottom-info">
                <p>&copy; 2026 Adams Law Solicitors. All rights reserved. | <a href="${basePath}pages/terms.html" class="footer-legal-link">Terms of Service</a> | <a href="${basePath}pages/privacy.html" class="footer-legal-link">Privacy Policy</a></p>
                <p class="footer-regulatory-text">Adams Law Solicitors is the trading name of Adams Law Solicitors LTD, registered in England (Company No. 17002992). Authorised and regulated by the Solicitors Regulation Authority (SRA No. 801560).</p>
            </div>
            <div class="footer-badges">
                <img src="${basePath}assets/images/law-society.svg" alt="The Law Society of England and Wales Logo" class="footer-badge-img">
                <img src="${basePath}assets/images/sra-regulated.svg" alt="Regulated by Solicitors Regulation Authority Badge" class="footer-badge-img">
            </div>
        </div>
    </div>
</footer>

<!-- Floating Actions -->
<div class="floating-actions">
    <!-- WhatsApp Button -->
    <a href="https://wa.me/441234567890?text=Hi%20Adams%20Law%20Solicitors,%20I%20need%20legal%20assistance." target="_blank" class="fab-btn fab-whatsapp" title="Chat on WhatsApp">
        <i class="fab fa-whatsapp"></i>
        <span class="tooltip">Chat with us</span>
    </a>
    <!-- Call Button (Mobile Only) -->
    <a href="tel:+441234567890" class="fab-btn fab-call" title="Call Us Now">
        <i class="fas fa-phone-alt"></i>
    </a>
</div>

    `);
})();