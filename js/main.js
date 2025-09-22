// PumpFun Sniper Bot - Main JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Initialize all components
    initializeNavigation();
    initializeHero();
    initializeFeatures();
    initializeBotSettings();
    initializeScrollAnimations();
    initializeUpdateBanner();
});

// Navigation functionality
function initializeNavigation() {
    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');

    // Mobile menu toggle
    if (navToggle) {
        navToggle.addEventListener('click', function() {
            navToggle.classList.toggle('active');
            navMenu.classList.toggle('active');
        });
    }

    // Close mobile menu when clicking on links
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            navToggle.classList.remove('active');
            navMenu.classList.remove('active');
        });
    });

    // Smooth scrolling for anchor links
    navLinks.forEach(link => {
        if (link.getAttribute('href').startsWith('#')) {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const targetId = this.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                
                if (targetElement) {
                    const offsetTop = targetElement.offsetTop - 70; // Account for fixed navbar
                    window.scrollTo({
                        top: offsetTop,
                        behavior: 'smooth'
                    });
                }
            });
        }
    });

    // Navbar background on scroll
    window.addEventListener('scroll', function() {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(15, 23, 42, 0.98)';
        } else {
            navbar.style.background = 'rgba(15, 23, 42, 0.95)';
        }
    });
}

// Hero section animations
function initializeHero() {
    const heroTitle = document.querySelector('.hero-title');
    const heroStats = document.querySelectorAll('.stat-number');
    
    // Animate hero title on load
    if (heroTitle) {
        heroTitle.style.opacity = '0';
        heroTitle.style.transform = 'translateY(30px)';
        
        setTimeout(() => {
            heroTitle.style.transition = 'all 1s ease';
            heroTitle.style.opacity = '1';
            heroTitle.style.transform = 'translateY(0)';
        }, 500);
    }

    // Animate stats counters
    heroStats.forEach((stat, index) => {
        const finalValue = stat.textContent;
        stat.textContent = '0';
        
        setTimeout(() => {
            animateCounter(stat, finalValue);
        }, 1000 + (index * 200));
    });

    // Trading interface animations
    const tradingInterface = document.querySelector('.trading-interface');
    if (tradingInterface) {
        setTimeout(() => {
            tradingInterface.style.transform = 'translateY(0)';
            tradingInterface.style.opacity = '1';
        }, 800);
    }
}

// Counter animation function
function animateCounter(element, finalValue) {
    const isPercentage = finalValue.includes('%');
    const isTime = finalValue.includes('ms');
    const isLessThan = finalValue.includes('<');
    
    let numericValue;
    if (isPercentage) {
        numericValue = parseFloat(finalValue.replace('%', ''));
    } else if (isTime) {
        numericValue = parseFloat(finalValue.replace('<', '').replace('ms', ''));
    } else if (finalValue.includes('K+')) {
        numericValue = parseFloat(finalValue.replace('K+', '')) * 1000;
    } else {
        numericValue = parseFloat(finalValue);
    }

    let current = 0;
    const increment = numericValue / 50;
    const timer = setInterval(() => {
        current += increment;
        
        if (current >= numericValue) {
            current = numericValue;
            clearInterval(timer);
        }
        
        let displayValue;
        if (isPercentage) {
            displayValue = current.toFixed(1) + '%';
        } else if (isTime) {
            displayValue = '<' + Math.round(current) + 'ms';
        } else if (finalValue.includes('K+')) {
            displayValue = Math.round(current / 1000) + 'K+';
        } else {
            displayValue = Math.round(current).toString();
        }
        
        element.textContent = displayValue;
    }, 50);
}

// Features section animations
function initializeFeatures() {
    const featureCards = document.querySelectorAll('.feature-card');
    
    // Add intersection observer for feature cards
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }, index * 100);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    featureCards.forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(30px)';
        card.style.transition = 'all 0.6s ease';
        observer.observe(card);
    });
}

// Bot settings functionality
function initializeBotSettings() {
    const form = document.getElementById('botSettingsForm');
    const saveButton = document.getElementById('saveSettings');
    const inputs = form?.querySelectorAll('input, select');
    
    if (!form) return;

    // Update preview when inputs change
    inputs.forEach(input => {
        input.addEventListener('input', updatePreview);
        input.addEventListener('change', updatePreview);
    });

    // Save settings
    if (saveButton) {
        saveButton.addEventListener('click', function() {
            const settings = collectFormData();
            saveSettings(settings);
            showNotification('Settings saved successfully!', 'success');
        });
    }

    // Initialize preview
    updatePreview();
}

function collectFormData() {
    const form = document.getElementById('botSettingsForm');
    const formData = new FormData(form);
    const settings = {};
    
    for (let [key, value] of formData.entries()) {
        settings[key] = value;
    }
    
    // Add checkbox values
    settings.autoSell = document.getElementById('autoSell').checked;
    
    return settings;
}

function updatePreview() {
    const minAmount = document.getElementById('minAmount').value || '0.1';
    const maxAmount = document.getElementById('maxAmount').value || '1.0';
    const slippage = document.getElementById('slippage').value || '5';
    const takeProfit = document.getElementById('takeProfit').value || '50';
    const stopLoss = document.getElementById('stopLoss').value || '30';
    
    // Update preview values
    document.getElementById('previewRange').textContent = `${minAmount} - ${maxAmount} SOL`;
    document.getElementById('previewSlippage').textContent = `${slippage}%`;
    document.getElementById('previewProfit').textContent = `+${takeProfit}%`;
    document.getElementById('previewLoss').textContent = `-${stopLoss}%`;
    
    // Calculate risk level
    const riskLevel = calculateRiskLevel(parseFloat(slippage), parseFloat(stopLoss));
    document.getElementById('previewRisk').textContent = riskLevel;
}

function calculateRiskLevel(slippage, stopLoss) {
    const riskScore = (slippage / 10) + (stopLoss / 50);
    
    if (riskScore < 0.5) return 'Low';
    if (riskScore < 1.0) return 'Moderate';
    if (riskScore < 1.5) return 'High';
    return 'Very High';
}

function saveSettings(settings) {
    // Save to localStorage
    localStorage.setItem('pumpfun_bot_settings', JSON.stringify(settings));
    
    // In a real application, you would send this to your backend
    console.log('Settings saved:', settings);
}

function loadSettings() {
    const saved = localStorage.getItem('pumpfun_bot_settings');
    if (saved) {
        const settings = JSON.parse(saved);
        
        // Populate form with saved values
        Object.keys(settings).forEach(key => {
            const element = document.getElementById(key);
            if (element) {
                if (element.type === 'checkbox') {
                    element.checked = settings[key];
                } else {
                    element.value = settings[key];
                }
            }
        });
        
        updatePreview();
    }
}

// Scroll animations
function initializeScrollAnimations() {
    const animatedElements = document.querySelectorAll('.section-header, .cta-content');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    animatedElements.forEach(element => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(30px)';
        element.style.transition = 'all 0.8s ease';
        observer.observe(element);
    });
}

// Update banner functionality
function initializeUpdateBanner() {
    const banner = document.querySelector('.update-banner');
    const closeButton = document.querySelector('.banner-close');
    
    if (closeButton) {
        closeButton.addEventListener('click', function() {
            banner.style.transform = 'translateY(-100%)';
            setTimeout(() => {
                banner.style.display = 'none';
            }, 300);
        });
    }
}

// Notification system
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${message}</span>
            <button class="notification-close">&times;</button>
        </div>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${type === 'success' ? '#10b981' : '#6366f1'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        z-index: 1001;
        transform: translateX(100%);
        transition: transform 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Close functionality
    const closeBtn = notification.querySelector('.notification-close');
    closeBtn.addEventListener('click', () => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    });
    
    // Auto close after 5 seconds
    setTimeout(() => {
        if (document.body.contains(notification)) {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }
    }, 5000);
}

// Load saved settings on page load
window.addEventListener('load', loadSettings);
