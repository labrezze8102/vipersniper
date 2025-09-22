// Home Snippet and Features Interactive Functionality

document.addEventListener('DOMContentLoaded', function() {
    // Initialize the application
    initializeHomeSnippet();
    initializeFeatures();
    addScrollAnimations();
});

// Home Snippet Functionality
function initializeHomeSnippet() {
    const getStartedBtn = document.querySelector('.btn-primary');
    const learnMoreBtn = document.querySelector('.btn-secondary');
    
    // Get Started button functionality
    if (getStartedBtn) {
        getStartedBtn.addEventListener('click', function() {
            // Smooth scroll to features section
            const featuresSection = document.getElementById('features');
            if (featuresSection) {
                featuresSection.scrollIntoView({ 
                    behavior: 'smooth',
                    block: 'start'
                });
            }
            
            // Add visual feedback
            this.style.transform = 'scale(0.95)';
            setTimeout(() => {
                this.style.transform = '';
            }, 150);
        });
    }
    
    // Learn More button functionality
    if (learnMoreBtn) {
        learnMoreBtn.addEventListener('click', function() {
            // Show more information (could be expanded to show a modal)
            alert('Welcome! This is a demo home snippet with features section. Explore the features below to learn more about our platform.');
            
            // Add visual feedback
            this.style.transform = 'scale(0.95)';
            setTimeout(() => {
                this.style.transform = '';
            }, 150);
        });
    }
    
    // Add typing animation to hero title
    animateHeroTitle();
}

// Features Section Functionality
function initializeFeatures() {
    const featureCards = document.querySelectorAll('.feature-card');
    
    featureCards.forEach((card, index) => {
        // Add click interaction
        card.addEventListener('click', function() {
            const featureName = this.querySelector('h3').textContent;
            const featureDesc = this.querySelector('p').textContent;
            
            // Simple feature details display
            showFeatureDetails(featureName, featureDesc);
        });
        
        // Add hover sound effect simulation
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-8px) scale(1.02)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = '';
        });
        
        // Stagger animation on load
        setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 100);
    });
    
    // Initially hide cards for animation
    featureCards.forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        card.style.transition = 'all 0.6s ease';
    });
}

// Scroll Animations
function addScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-in');
            }
        });
    }, observerOptions);
    
    // Observe sections for scroll animations
    const sections = document.querySelectorAll('section');
    sections.forEach(section => {
        observer.observe(section);
    });
}

// Hero Title Animation
function animateHeroTitle() {
    const heroTitle = document.querySelector('.hero-title');
    if (!heroTitle) return;
    
    const originalText = heroTitle.textContent;
    heroTitle.textContent = '';
    
    let index = 0;
    const typeInterval = setInterval(() => {
        heroTitle.textContent += originalText[index];
        index++;
        
        if (index >= originalText.length) {
            clearInterval(typeInterval);
            // Add cursor blink effect
            heroTitle.style.borderRight = '3px solid white';
            heroTitle.style.animation = 'blink 1s infinite';
            
            // Remove cursor after 3 seconds
            setTimeout(() => {
                heroTitle.style.borderRight = 'none';
                heroTitle.style.animation = 'none';
            }, 3000);
        }
    }, 100);
}

// Feature Details Display
function showFeatureDetails(name, description) {
    // Create a simple modal-like alert with more details
    const details = {
        'Lightning Fast': 'Our platform uses cutting-edge technology including CDN, caching, and optimized code to deliver content at lightning speed.',
        'Secure': 'We implement industry-standard security measures including SSL encryption, secure authentication, and regular security audits.',
        'Beautiful Design': 'Our design team has crafted a user interface that follows modern design principles and accessibility standards.',
        'Mobile Ready': 'Fully responsive design that works seamlessly across all devices and screen sizes.',
        'Easy to Use': 'Intuitive interface designed with user experience in mind, requiring minimal learning curve.',
        'Smart Features': 'AI-powered features that learn from your usage patterns to provide personalized experiences.'
    };
    
    const detailText = details[name] || description;
    alert(`${name}\n\n${detailText}`);
}

// Add CSS for animations
const style = document.createElement('style');
style.textContent = `
    @keyframes blink {
        0%, 50% { border-color: white; }
        51%, 100% { border-color: transparent; }
    }
    
    .animate-in {
        animation: slideInUp 0.8s ease-out;
    }
    
    @keyframes slideInUp {
        from {
            opacity: 0;
            transform: translateY(30px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
`;
document.head.appendChild(style);

// Add some utility functions
const utils = {
    // Smooth scroll to element
    scrollTo: function(elementId) {
        const element = document.getElementById(elementId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    },
    
    // Add loading state to buttons
    addLoadingState: function(button, duration = 2000) {
        const originalText = button.textContent;
        button.textContent = 'Loading...';
        button.disabled = true;
        
        setTimeout(() => {
            button.textContent = originalText;
            button.disabled = false;
        }, duration);
    }
};

// Make utils available globally
window.homeAppUtils = utils;
