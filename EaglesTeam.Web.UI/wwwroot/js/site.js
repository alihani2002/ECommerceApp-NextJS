// Theme Management
const toggleTheme = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
};

// Language Management (RTL/LTR)
const toggleLanguage = () => {
    const currentLang = document.documentElement.getAttribute('lang') || 'en';
    const newLang = currentLang === 'en' ? 'ar' : 'en';
    const newDir = newLang === 'ar' ? 'rtl' : 'ltr';

    document.documentElement.setAttribute('lang', newLang);
    document.documentElement.setAttribute('dir', newDir);
    localStorage.setItem('lang', newLang);

    updateBootstrap(newDir);
};

const updateBootstrap = (dir) => {
    const themeLink = document.getElementById('bootstrap-theme');
    if (themeLink) {
        if (dir === 'rtl') {
            themeLink.href = '/lib/bootstrap/dist/css/bootstrap.rtl.min.css';
        } else {
            themeLink.href = '/lib/bootstrap/dist/css/bootstrap.min.css';
        }
    }
}

// Initialize Settings
document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const savedLang = localStorage.getItem('lang') || 'en';
    const savedDir = savedLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('lang', savedLang);
    document.documentElement.setAttribute('dir', savedDir);

    updateBootstrap(savedDir);
});
