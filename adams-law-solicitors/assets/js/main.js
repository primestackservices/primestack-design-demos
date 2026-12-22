// ============================================
// ADAMS LAW SOLICITORS - MAIN JAVASCRIPT
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    
        // Theme Toggle
        initThemeToggle();

        // Mobile Menu
        initMobileMenu();

        // Smooth Scroll
        initSmoothScroll();

        // Scroll Animations
        initScrollAnimations();

        // Active Navigation
        initActiveNav();

        // Form Handling
        initForms();

        // Time Slot Selection
        initTimeSlots();

        // Navbar Scroll Effect
        initNavbarScroll();

        // New Custom Dynamic Features
        initEligibilityQuiz();
        initTestimonialFilter();
        initAboutTabs();
        initHistoryTimeline();
        initBookingWizard();
        initAccordions();
    
});
// ============================================
// THEME TOGGLE (Dark/Light Mode)
// ============================================
function initThemeToggle() {
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    const html = document.documentElement;

    // Check saved theme or default to light
    const savedTheme = localStorage.getItem('theme') || 'light';
    html.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    if (themeToggle) {
        themeToggle.addEventListener('click', function() {
            const currentTheme = html.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';

            html.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            updateThemeIcon(newTheme);
        });
    }
}

function updateThemeIcon(theme) {
    const themeIcon = document.getElementById('theme-icon');
    if (themeIcon) {
        themeIcon.textContent = theme === 'light' ? '🌙' : '☀️';
    }
}

// ============================================
// MOBILE MENU
// ============================================
function initMobileMenu() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');

    if (menuBtn && navLinks) {
        menuBtn.addEventListener('click', function() {
            navLinks.classList.toggle('active');
            menuBtn.textContent = navLinks.classList.contains('active') ? '✕' : '☰';
        });

        // Close menu when clicking a regular link, but toggle dropdown for dropdown-toggles
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', (e) => {
                if (link.classList.contains('dropdown-toggle')) {
                    if (window.innerWidth <= 768) {
                        e.preventDefault(); // Stop navigation on mobile
                        const parentLi = link.closest('.dropdown');
                        if (parentLi) {
                            parentLi.classList.toggle('active');
                        }
                    }
                } else {
                    navLinks.classList.remove('active');
                    menuBtn.textContent = '☰';
                }
            });
        });
    }
}

// ============================================
// SMOOTH SCROLL
// ============================================
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href !== '#') {
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            }
        });
    });
}

// ============================================
// SCROLL ANIMATIONS
// ============================================
function initScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.service-card, .feature-item, .step, .testimonial-card, .contact-card').forEach(el => {
        el.style.opacity = '0';
        observer.observe(el);
    });
}

// ============================================
// ACTIVE NAVIGATION
// ============================================
function initActiveNav() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-links a').forEach(link => {
        const href = link.getAttribute('href');
        if (href && href.includes(currentPage)) {
            link.classList.add('active');
        }
    });
}

// ============================================
// FORM HANDLING
// ============================================
function initForms() {
    // Contact Form
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            showNotification('Design preview: this form is not connected yet. No message was sent.', 'success');
            this.reset();
        });
    }

    // Booking Form
    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) {
        bookingForm.addEventListener('submit', function(e) {
            e.preventDefault();
            showNotification('Design preview: booking is not connected yet. Nothing was booked.', 'success');
            this.reset();
            document.querySelectorAll('.time-slot').forEach(slot => slot.classList.remove('selected'));
        });
    }
}

function showNotification(message, type = 'success') {
    // Remove existing notifications
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span>${type === 'success' ? '✅' : '❌'}</span>
        <span>${message}</span>
    `;

    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${type === 'success' ? '#48bb78' : '#f56565'};
        color: white;
        padding: 16px 24px;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        display: flex;
        align-items: center;
        gap: 12px;
        font-weight: 500;
        z-index: 9999;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

// Add notification animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// ============================================
// TIME SLOT SELECTION
// ============================================
function initTimeSlots() {
    document.querySelectorAll('.time-slot').forEach(slot => {
        slot.addEventListener('click', function() {
            document.querySelectorAll('.time-slot').forEach(s => s.classList.remove('selected'));
            this.classList.add('selected');
        });
    });
}

// ============================================
// NAVBAR SCROLL EFFECT
// ============================================
function initNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        window.addEventListener('scroll', function() {
            if (window.scrollY > 50) {
                navbar.style.boxShadow = '0 4px 20px rgba(0,0,0,0.1)';
            } else {
                navbar.style.boxShadow = 'var(--shadow)';
            }
        });
    }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================
function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
    }
}

// ============================================
// ELIGIBILITY QUIZ (Homepage)
// ============================================
function initEligibilityQuiz() {
    const quizWidget = document.querySelector('.quiz-widget');
    if (!quizWidget) return;

    const steps = quizWidget.querySelectorAll('.quiz-step-pane');
    const progressBar = quizWidget.querySelector('.quiz-progress-bar');
    const options = quizWidget.querySelectorAll('.quiz-option-btn');
    const nextBtn = document.getElementById('quiz-next-btn');
    const prevBtn = document.getElementById('quiz-prev-btn');
    const restartBtn = document.getElementById('quiz-restart-btn');
    const resultsText = document.getElementById('quiz-results-text');
    const resultsTitle = document.getElementById('quiz-results-title');

    let currentStep = 0;
    let answers = {
        category: '',
        urgency: '',
        status: ''
    };

    function updateStep() {
        steps.forEach((step, idx) => {
            if (idx === currentStep) {
                step.classList.add('active');
            } else {
                step.classList.remove('active');
            }
        });

        // Progress bar percentage
        const pct = ((currentStep + 1) / steps.length) * 100;
        if (progressBar) progressBar.style.width = pct + '%';

        // Prev button visibility
        if (prevBtn) {
            prevBtn.style.display = currentStep > 0 && currentStep < steps.length - 1 ? 'block' : 'none';
        }
        // Next button visibility/state
        if (nextBtn) {
            nextBtn.style.display = currentStep < steps.length - 1 ? 'block' : 'none';
            const currentPane = steps[currentStep];
            const hasSelected = currentPane.querySelector('.quiz-option-btn.selected');
            nextBtn.disabled = !hasSelected;
        }
    }

    options.forEach(opt => {
        opt.addEventListener('click', function() {
            const stepPane = this.closest('.quiz-step-pane');
            stepPane.querySelectorAll('.quiz-option-btn').forEach(b => b.classList.remove('selected'));
            this.classList.add('selected');

            const field = this.dataset.field;
            const val = this.dataset.value;
            answers[field] = val;

            if (nextBtn) nextBtn.disabled = false;

            // Auto-advance on option click
            setTimeout(() => {
                if (currentStep < steps.length - 2) {
                    currentStep++;
                    updateStep();
                } else if (currentStep === steps.length - 2) {
                    calculateResults();
                    currentStep++;
                    updateStep();
                }
            }, 300);
        });
    });

    if (nextBtn) {
        nextBtn.addEventListener('click', function() {
            if (currentStep < steps.length - 1) {
                if (currentStep === steps.length - 2) {
                    calculateResults();
                }
                currentStep++;
                updateStep();
            }
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', function() {
            if (currentStep > 0) {
                currentStep--;
                updateStep();
            }
        });
    }

    if (restartBtn) {
        restartBtn.addEventListener('click', function() {
            currentStep = 0;
            answers = { category: '', urgency: '', status: '' };
            options.forEach(opt => opt.classList.remove('selected'));
            updateStep();
        });
    }

    function calculateResults() {
        let title = 'Consultation Recommended';
        let text = '';

        if (answers.category === 'immigration') {
            if (answers.urgency === 'urgent') {
                title = 'Urgent Visa Assistance Recommended';
                text = 'Based on your deadline, we recommend scheduling an urgent consultation immediately. Our registered advisors can assist with rapid submissions, appeals, and same-day fast-track premium visa services.';
            } else {
                title = 'UK Visa Strategy Consultation';
                text = 'You qualify for a standard UK Immigration planning session. We will evaluate your documents, suggest the best path (Spouse, Work, Student, or Business), and provide a full requirements list.';
            }
        } else if (answers.category === 'family') {
            if (answers.urgency === 'urgent') {
                title = 'Urgent Family Legal Protection';
                text = 'For urgent family matters, children disputes, or emergency protection orders, we recommend speaking to our compassionate solicitors directly today. We offer prompt legal intervention.';
            } else {
                title = 'Family Law Consultation & Mediation';
                text = 'For separations, pre-nuptial arrangements, or child custody discussions, we recommend an initial consultation to guide you through mediation and fair settlement options calmly.';
            }
        } else {
            title = 'General Legal Consultation';
            text = 'Let\'s talk about your company law or general query. Our expert legal team will look into your requirements and help set up your business registrations or contract drafts.';
        }

        if (resultsTitle) resultsTitle.textContent = title;
        if (resultsText) resultsText.textContent = text;
    }

    updateStep();
}

// ============================================
// TESTIMONIAL FILTERS
// ============================================
function initTestimonialFilter() {
    const filterPills = document.querySelectorAll('.filter-pill');
    const cards = document.querySelectorAll('.testimonial-card');
    if (filterPills.length === 0) return;

    filterPills.forEach(pill => {
        pill.addEventListener('click', function() {
            filterPills.forEach(p => p.classList.remove('active'));
            this.classList.add('active');

            const filter = this.dataset.filter;

            cards.forEach(card => {
                if (filter === 'all' || card.dataset.category === filter) {
                    card.style.display = 'block';
                    card.style.animation = 'fadeIn 0.4s ease forwards';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });
}

// ============================================
// ABOUT PAGE TABS
// ============================================
function initAboutTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    if (tabBtns.length === 0) return;

    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));

            this.classList.add('active');
            const targetId = this.dataset.target;
            const pane = document.getElementById(targetId);
            if (pane) pane.classList.add('active');
        });
    });
}

// ============================================
// HISTORY TIMELINE (About Page)
// ============================================
function initHistoryTimeline() {
    const nodes = document.querySelectorAll('.timeline-node');
    const progress = document.querySelector('.timeline-progress');
    const detailPanes = document.querySelectorAll('.timeline-detail-pane');
    if (nodes.length === 0) return;

    function setTimelineIndex(idx) {
        nodes.forEach((node, nIdx) => {
            if (nIdx <= idx) {
                node.classList.add('active');
            } else {
                node.classList.remove('active');
            }
        });

        // Set progress width
        const pct = (idx / (nodes.length - 1)) * 100;
        if (progress) progress.style.width = pct + '%';

        // Show detail
        detailPanes.forEach((pane, pIdx) => {
            if (pIdx === idx) {
                pane.classList.add('active');
            } else {
                pane.classList.remove('active');
            }
        });
    }

    nodes.forEach((node, idx) => {
        node.addEventListener('click', () => {
            setTimelineIndex(idx);
        });
    });

    // Default to first node
    setTimelineIndex(0);
}

// ============================================
// ACCORDIONS
// ============================================
function initAccordions() {
    const headers = document.querySelectorAll('.accordion-header');
    headers.forEach(header => {
        header.addEventListener('click', function() {
            const item = this.closest('.accordion-item');
            if (!item) return;
            const content = item.querySelector('.accordion-content');
            if (!content) return;
            const isActive = item.classList.contains('active');

            // Close all items in the same container
            const container = this.closest('.custom-accordion');
            if (container) {
                container.querySelectorAll('.accordion-item').forEach(i => {
                    i.classList.remove('active');
                    const c = i.querySelector('.accordion-content');
                    if (c) c.style.maxHeight = null;
                });
            }

            if (!isActive) {
                item.classList.add('active');
                content.style.maxHeight = content.scrollHeight + 'px';
            } else {
                item.classList.remove('active');
                content.style.maxHeight = null;
            }
        });
    });
}

function initBookingWizard() {
    const wizards = document.querySelectorAll('.booking-wizard');
    if (wizards.length === 0) return;

    wizards.forEach(wizard => {
        setupWizardInstance(wizard);
    });
}

function setupWizardInstance(wizard) {
    const parentContainer = wizard.closest('.booking-card');
    if (!parentContainer) return;

    const panes = wizard.querySelectorAll('.wizard-pane');
    const nodes = parentContainer.querySelectorAll('.wizard-step-node');
    const nextBtn = wizard.querySelector('.wizard-next') || document.getElementById('wizard-next');
    const prevBtn = wizard.querySelector('.wizard-prev') || document.getElementById('wizard-prev');
    const submitBtn = wizard.querySelector('.wizard-submit') || document.getElementById('wizard-submit');
    const dateInput = wizard.querySelector('.book-date') || document.getElementById('book-date');

    const serviceCards = wizard.querySelectorAll('.service-selection-card');
    const solicitorCards = wizard.querySelectorAll('.team-selection-card');
    const timeSlots = wizard.querySelectorAll('.time-slot');

    let currentStep = 0;
    let selectedLaw = 'immigration';
    let selectedService = '';
    let selectedSolicitor = '';
    let selectedDate = '';
    let selectedTime = '';

    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.setAttribute('min', today);
        
        // Block weekend appointments
        dateInput.addEventListener('input', function() {
            const day = new Date(this.value).getUTCDay();
            if ([0, 6].includes(day)) {
                alert('Appointments are only available Monday to Friday. Please choose a weekday.');
                this.value = '';
                selectedDate = '';
                if (nextBtn) nextBtn.disabled = true;
            }
        });
    }

    function updateWizard() {
        panes.forEach((pane, idx) => {
            if (idx === currentStep) {
                pane.classList.add('active');
            } else {
                pane.classList.remove('active');
            }
        });

        nodes.forEach((node, idx) => {
            if (idx < currentStep) {
                node.className = 'wizard-step-node completed';
            } else if (idx === currentStep) {
                node.className = 'wizard-step-node active';
            } else {
                node.className = 'wizard-step-node';
            }
        });

        if (prevBtn) prevBtn.style.visibility = currentStep > 0 ? 'visible' : 'hidden';
        
        if (nextBtn) {
            nextBtn.style.display = currentStep < panes.length - 1 ? 'block' : 'none';
            nextBtn.disabled = !validateStep(currentStep);
        }

        if (submitBtn) {
            submitBtn.style.display = currentStep === panes.length - 1 ? 'block' : 'none';
        }

        if (currentStep === panes.length - 1) {
            generateSummary();
        }
    }

    function validateStep(step) {
        if (step === 0) {
            return selectedService !== '';
        }
        if (step === 1) {
            return selectedSolicitor !== '';
        }
        if (step === 2) {
            if (dateInput) selectedDate = dateInput.value;
            return selectedDate !== '';
        }
        if (step === 3) {
            return selectedTime !== '';
        }
        return true;
    }

    serviceCards.forEach(card => {
        card.addEventListener('click', function() {
            serviceCards.forEach(c => c.classList.remove('selected'));
            this.classList.add('selected');
            selectedService = this.dataset.serviceName;
            selectedLaw = this.dataset.law;

            const hiddenSelect = wizard.querySelector('.book-service');
            if (hiddenSelect) hiddenSelect.value = this.dataset.serviceVal;

            // Dynamically flag recommended solicitors
            solicitorCards.forEach(sCard => {
                const spec = sCard.dataset.solicitorSpecialty;
                if (selectedLaw === 'immigration' && spec === 'immigration') {
                    sCard.classList.add('recommended');
                } else if (selectedLaw === 'family' && spec === 'family') {
                    sCard.classList.add('recommended');
                } else {
                    sCard.classList.remove('recommended');
                }
            });

            if (nextBtn) nextBtn.disabled = false;
        });
    });

    solicitorCards.forEach(card => {
        card.addEventListener('click', function() {
            solicitorCards.forEach(c => c.classList.remove('selected'));
            this.classList.add('selected');
            selectedSolicitor = this.dataset.solicitorName;

            const hiddenInput = wizard.querySelector('.book-solicitor');
            if (hiddenInput) hiddenInput.value = this.dataset.solicitorVal;

            if (nextBtn) nextBtn.disabled = false;
        });
    });

    if (dateInput) {
        dateInput.addEventListener('change', function() {
            selectedDate = this.value;
            if (nextBtn) nextBtn.disabled = !selectedDate;
        });
    }

    timeSlots.forEach(slot => {
        slot.addEventListener('click', function() {
            timeSlots.forEach(s => s.classList.remove('selected'));
            this.classList.add('selected');
            selectedTime = this.textContent.trim();
            
            const hiddenTime = wizard.querySelector('.book-time');
            if (hiddenTime) hiddenTime.value = selectedTime;
            
            if (nextBtn) nextBtn.disabled = false;
        });
    });

    if (nextBtn) {
        nextBtn.addEventListener('click', function() {
            if (currentStep < panes.length - 1 && validateStep(currentStep)) {
                currentStep++;
                updateWizard();
            }
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', function() {
            if (currentStep > 0) {
                currentStep--;
                updateWizard();
            }
        });
    }

    function generateSummary() {
        const summaryCard = wizard.querySelector('.wizard-summary-card') || document.getElementById('wizard-summary-card');
        if (!summaryCard) return;

        let formattedDate = selectedDate;
        try {
            const dateObj = new Date(selectedDate);
            formattedDate = dateObj.toLocaleDateString('en-GB', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            });
        } catch(e) {}

        summaryCard.innerHTML = `
            <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 12px; padding: 15px; text-align: left; font-size: 0.85rem; line-height: 1.5; color: var(--text-secondary);">
                <p style="margin-bottom: 6px;"><strong style="color: var(--text);">Legal Department:</strong> ${selectedLaw.toUpperCase()}</p>
                <p style="margin-bottom: 6px;"><strong style="color: var(--text);">Consultation Topic:</strong> ${selectedService}</p>
                <p style="margin-bottom: 6px;"><strong style="color: var(--text);">Assigned Solicitor:</strong> ${selectedSolicitor}</p>
                <p style="margin-bottom: 6px;"><strong style="color: var(--text);">Date:</strong> ${formattedDate}</p>
                <p style="margin-bottom: 6px;"><strong style="color: var(--text);">Time Slot:</strong> ${selectedTime}</p>
                <p style="margin-bottom: 0; color: var(--primary); font-weight: 700;"><i class="fas fa-check-circle"></i> 30-Minute Free Consultation Included</p>
            </div>
        `;
    }

    // Submit handler
    wizard.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const modal = document.getElementById('booking-success-modal');
        if (modal) {
            // Populate labels
            const summaryService = document.getElementById('summary-lbl-service');
            const summarySolicitor = document.getElementById('summary-lbl-solicitor');
            const summaryDateTime = document.getElementById('summary-lbl-datetime');

            if (summaryService) summaryService.textContent = selectedService;
            if (summarySolicitor) summarySolicitor.textContent = selectedSolicitor;
            
            let formattedDate = selectedDate;
            try {
                const dateObj = new Date(selectedDate);
                formattedDate = dateObj.toLocaleDateString('en-GB', {
                    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
                });
            } catch(err) {}
            if (summaryDateTime) summaryDateTime.textContent = `${formattedDate} at ${selectedTime}`;
            
            // Activate success modal overlay
            modal.classList.add('active');
            
            const closeBtn = document.getElementById('btn-success-modal-close');
            if (closeBtn) {
                closeBtn.onclick = function() {
                    modal.classList.remove('active');
                    // Reset wizard to start
                    currentStep = 0;
                    selectedService = '';
                    selectedSolicitor = '';
                    selectedDate = '';
                    selectedTime = '';
                    wizard.reset();
                    
                    serviceCards.forEach(c => c.classList.remove('selected'));
                    solicitorCards.forEach(c => c.classList.remove('selected'));
                    timeSlots.forEach(s => s.classList.remove('selected'));
                    
                    const hiddenService = wizard.querySelector('.book-service');
                    if (hiddenService) hiddenService.value = '';
                    const hiddenSolicitor = wizard.querySelector('.book-solicitor');
                    if (hiddenSolicitor) hiddenSolicitor.value = '';
                    const hiddenTime = wizard.querySelector('.book-time');
                    if (hiddenTime) hiddenTime.value = '';

                    updateWizard();
                };
            }
        } else {
            alert(`Booking Confirmed!\nService: ${selectedService}\nSolicitor: ${selectedSolicitor}\nDate: ${selectedDate} at ${selectedTime}`);
            wizard.reset();
            currentStep = 0;
            updateWizard();
        }
    });

    updateWizard();
}
