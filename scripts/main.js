document.addEventListener('DOMContentLoaded', () => {
    console.log('App initialized successfully!');
    
    // Simple interaction example
    const ctaButton = document.getElementById('cta-button');
    
    if (ctaButton) {
        ctaButton.addEventListener('click', () => {
            alert('Welcome! Your project is set up and ready to go.');
        });
    }
});
